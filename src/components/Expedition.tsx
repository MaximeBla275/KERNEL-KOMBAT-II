import { useEffect, useRef, useState } from 'react';
import { adventureSaveSchema, DEFAULT_ADVENTURE_SAVE, loadAdventureSave, type AdventureSave } from '../shared/adventure';
import { t } from '../shared/content/i18n';
import type { UserProfile } from '../types/multiplayer';
import { AdventureScreen } from './AdventureScreen';

type Snapshot = { revision: number; save: AdventureSave | null };
const url = '/api/account/expedition';

export function Expedition({ token, user, onExit, onSessionLost }: {
  token: string; user: UserProfile; onExit: () => void;
  /** Session révoquée ou expirée : plus aucune sauvegarde possible, il faut se reconnecter. */
  onSessionLost: () => void;
}) {
  const [expired, setExpired] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState(false);
  const [legacy, setLegacy] = useState<AdventureSave | null>(null);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve(true));
  const blocked = useRef(false);

  useEffect(() => {
    const abort = new AbortController();
    setMessage('');
    setConflict(false);
    blocked.current = false;
    fetch(url, { signal: abort.signal, cache: 'no-store', headers: { Authorization: 'Bearer ' + token } })
      .then(async r => {
        if (r.status === 401) {
          if (!abort.signal.aborted) setExpired(true);
          return;
        }
        if (!r.ok) throw Error();
        const data = await r.json() as Snapshot;
        if (abort.signal.aborted) return;
        revision.current = data.revision;
        if (!data.save) {
          const old = adventureSaveSchema.safeParse(loadAdventureSave(window.localStorage));
          if (old.success && JSON.stringify(old.data) !== JSON.stringify(DEFAULT_ADVENTURE_SAVE)) {
            setLegacy(old.data);
          }
        }
        setSnapshot(data);
      }).catch(() => { if (!abort.signal.aborted) setMessage('Impossible de lire la sauvegarde. Aucune partie n’a été écrasée.'); });
    return () => abort.abort();
  }, [token, retry]);

  function save(next: AdventureSave) {
    queue.current = queue.current.catch(() => false).then(async () => {
      if (blocked.current) return false;
      try {
        const r = await fetch(url, {
          method: 'PUT', keepalive: true, signal: AbortSignal.timeout(6000),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ revision: revision.current, save: next }),
        });
        if (r.status === 409) {
          blocked.current = true;
          setConflict(true);
          setMessage('Cette partie a changé dans un autre onglet. Recharge la sauvegarde du compte avant de continuer.');
          return false;
        }
        if (r.status === 401) {
          blocked.current = true;
          setExpired(true);
          return false;
        }
        if (!r.ok) throw Error();
        revision.current = (await r.json() as Snapshot).revision;
        setMessage('');
        return true;
      } catch {
        setMessage('La partie n’a pas pu être sauvegardée. Tu peux réessayer.');
        return false;
      }
    });
    return queue.current;
  }

  if (expired) {
    return <section className="mx-auto max-w-lg space-y-4 p-6 text-slate-100">
      <h1>Expédition</h1>
      <p role="alert">{t('account.session_expired')}</p>
      <button type="button" autoFocus className="rounded bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950" onClick={onSessionLost}>{t('account.sign_in_again')}</button>
    </section>;
  }

  return <>
    {snapshot && !legacy
      ? <AdventureScreen initialSave={snapshot.save ?? DEFAULT_ADVENTURE_SAVE} player={user} onSave={save} onExit={onExit}
          status={message} onReload={conflict ? () => { setSnapshot(null); setLegacy(null); setRetry(n => n + 1); } : undefined} />
      : <section className="mx-auto max-w-lg space-y-4 p-6 text-slate-100">
          <h1>Expédition</h1>
          <p role="status">{message || (legacy ? 'Sauvegarde locale trouvée.' : 'Lecture de la sauvegarde…')}</p>
          {message && <button type="button" onClick={() => setRetry(n => n + 1)}>Réessayer</button>}
          <button type="button" onClick={onExit}>Retour au Root Café</button>
        </section>}
    {snapshot && !snapshot.save && legacy && <section className="fixed inset-x-2 bottom-2 z-40 mx-auto max-w-xl rounded border border-amber-400 bg-slate-950 p-3 text-sm text-slate-100">
      <p>Une ancienne partie est présente dans ce navigateur. Importe-la seulement si c’est bien la tienne.</p>
      <button className="mr-3 underline" type="button" onClick={async () => {
        if (await save(legacy)) { setSnapshot({ revision: revision.current, save: legacy }); setLegacy(null); }
      }}>Importer mon ancienne partie</button>
      <button className="underline" type="button" onClick={() => setLegacy(null)}>Commencer sans importer</button>
    </section>}
  </>;
}
