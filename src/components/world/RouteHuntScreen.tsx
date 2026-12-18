import { useEffect, useRef, useState } from 'react';
import { TableBattleScreenV2 } from './TableBattleScreenV2';
import type { V2Battle, V2Event } from './tableBattleV2';
import { rpgHp, RPG_MAX_HP, type FoodInventory } from '../../shared/world/food';
import type { UserProfile } from '../../types/multiplayer';
import { masterFor, type GradeProgress } from '../../shared/world/grades';
import { hudButton } from './WorldHud';

interface HuntView {
  battle: V2Battle;
  event: V2Event | null;
  seq: number;
  outcome: 'won' | 'lost' | 'unpaid' | null;
  reward: number;
  inventory?: FoodInventory;
  progress?: GradeProgress;
}
export function RouteHuntScreen({ point, token, user, audioEnabled, onToggleAudio, onClose, onFood }: {
  point: string; token: string; user: UserProfile; audioEnabled: boolean; onToggleAudio: () => void;
  onClose: () => void; onFood: (food: FoodInventory) => void;
}) {
  const [view, setView] = useState<HuntView>();
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const latest = useRef<HuntView | undefined>(undefined);
  const queued = useRef<string | null>(null);
  const pending = useRef(false);

  const request = (body: object, signal?: AbortSignal, keepalive = false) => fetch('/api/hunt', {
    method: 'POST', signal, keepalive,
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  async function step() {
    const stop = controller.current;
    if (!stop || stop.signal.aborted || pending.current || latest.current?.outcome) return;
    pending.current = true;
    const battle = latest.current?.battle.battleId;
    const text = queued.current;
    queued.current = null;
    try {
      const r = await request(!battle ? { kind: 'start', point } : text ? { kind: 'exec', battle, text } : { kind: 'poll', battle }, stop.signal);
      const data = await r.json();
      if (stop.signal.aborted) return;
      if (!r.ok) {
        setError(data.error || 'Combat indisponible.');
        stop.abort();
        return;
      }
      const next = data as HuntView;
      latest.current = next;
      setView(next);
      if (next.inventory) onFood(next.inventory);
    } catch {
      if (!stop.signal.aborted) {
        setError('Connexion interrompue. Reviens à la route pour réessayer.');
        stop.abort();
      }
    } finally { pending.current = false; }
  }

  useEffect(() => {
    const c = new AbortController();
    controller.current = c;
    void step();
    const timer = window.setInterval(() => { void step(); }, 320);
    return () => { c.abort(); window.clearInterval(timer); };
    // Le composant est remonté pour chaque rencontre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point, token]);

  function close() {
    controller.current?.abort();
    const battle = latest.current?.battle.battleId;
    if (battle) void request({ kind: 'leave', battle }, undefined, true).catch(() => {});
    onClose();
  }

  if (!view || view.outcome || error) {
    const won = view?.outcome === 'won' && !error;
    const finished = Boolean(view?.outcome || error);
    const master = masterFor(point);
    return <div className="fixed inset-0 z-30 grid place-items-center bg-slate-950/85 p-4">
      <section role="dialog" aria-modal="true" aria-label="Combat de route" className={'w-full max-w-sm rounded-lg border p-5 text-slate-100 shadow-2xl ' + (won ? 'border-amber-400 bg-[#25251a]' : 'border-emerald-500 bg-[#10231d]')}>
        <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">{view?.battle.p2.name ?? 'Combat de route'}</div>
        <h2 className="mt-2 font-mono text-2xl font-bold text-slate-100">{error ? 'Combat interrompu' : won ? (master ? 'Grade obtenu !' : 'Victoire !') : view?.outcome === 'unpaid' ? 'Gain non sauvegardé' : view?.outcome === 'lost' ? 'Défaite' : 'Rencontre'}</h2>
        <p role="status" className="my-4 text-sm text-slate-200">{error || (won ? (master ? 'K.O. confirmé : ' + master.grade + (view?.progress?.completed === 5 ? '. Grade ultime atteint !' : '. Le prochain maître est débloqué.') : 'K.O. confirmé. Tes crédits sont disponibles au Root Café.')
          : view?.outcome === 'unpaid' ? 'La sauvegarde du résultat a échoué.'
          : view?.outcome === 'lost' ? 'Pas de K.O. victorieux : aucun crédit gagné. Tu peux te soigner depuis ton inventaire.' : 'Le monstre se prépare…')}</p>
        {view?.inventory && <dl className="mb-5 grid grid-cols-2 gap-2">
          <div className="rounded border border-amber-700/70 bg-black/20 p-3"><dt className="text-xs text-slate-300">Gain</dt><dd className="mt-1 font-mono text-xl font-bold text-amber-300">+{view.reward}</dd></div>
          <div className="rounded border border-slate-600 bg-black/20 p-3"><dt className="text-xs text-slate-300">Portefeuille</dt><dd className="mt-1 font-mono text-xl font-bold">{view.inventory.credits}</dd></div>
        </dl>}
        {view?.inventory && <p className="mb-4 text-sm text-emerald-300">Vie RPG : {rpgHp(view.inventory)} / {RPG_MAX_HP} PV</p>}
        <button type="button" className={hudButton + ' w-full justify-center'} onClick={close}>{finished ? 'Retour au monde' : 'Annuler la rencontre'}</button>
      </section>
    </div>;
  }

  return <TableBattleScreenV2 me={user} battle={view.battle} lastEvent={view.event} eventSeq={view.seq} serverOffsetMs={0}
    audioEnabled={audioEnabled} onToggleAudio={onToggleAudio} onLeave={close} onTyping={() => {}}
    onExecute={text => { if (!queued.current) { queued.current = text; void step(); } }} />;
}
