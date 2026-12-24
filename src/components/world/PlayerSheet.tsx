import { TrainingScreen } from '../TrainingScreen';
import { TRAINING_SYSTEMS, normalizeTrainingSystems } from '../../shared/trainingAffinities';
import React, { useEffect, useRef, useState } from 'react';
import { AccountPanel } from './AccountPanel';
import { PlayerAvatarPicker } from '../PlayerAvatarPicker';
import { DEFAULT_PLAYER_AVATAR_ID, DISPLAY_NAME_MAX } from '../../shared/playerAvatars';
import type { RecentTableMatch, UserProfile } from '../../types/multiplayer';

export function PlayerSheet({ token, user, onClose, onUpdated, onToken, onDeleted }: {
  token: string;
  user: UserProfile;
  onClose: () => void;
  onUpdated?: (profile: UserProfile) => void;
  onToken?: (token: string, previous: string) => void;
  onDeleted?: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [profile, setProfile] = useState(user);
  const [displayName, setDisplayName] = useState(user.displayName ?? user.username);
  const [avatar, setAvatar] = useState(user.playerAvatarId ?? DEFAULT_PLAYER_AVATAR_ID);
  const [affinities, setAffinities] = useState(() => normalizeTrainingSystems(user.trainingSystems));
  const [codesLeft, setCodesLeft] = useState<number | null>(null);
  const [locked, setLocked] = useState(false);
  const filled = useRef(false);
  const [showTraining, setShowTraining] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const [matches, setMatches] = useState<RecentTableMatch[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Profil indisponible');
        const data = await response.json() as { user?: UserProfile; recentTableMatches?: RecentTableMatch[]; recoveryCodesLeft?: number };
        if (data.user?.id !== user.id) throw new Error('Profil invalide');
        if (controller.signal.aborted) return;
        setProfile(data.user);
        // Un nouveau jeton relance cette lecture : ne pas effacer ce que le joueur est en train de modifier.
        if (!filled.current) {
          filled.current = true;
          setDisplayName(data.user.displayName ?? data.user.username);
          setAvatar(data.user.playerAvatarId ?? DEFAULT_PLAYER_AVATAR_ID);
          setAffinities(normalizeTrainingSystems(data.user.trainingSystems));
        }
        setMatches(Array.isArray(data.recentTableMatches) ? data.recentTableMatches : []);
        setCodesLeft(typeof data.recoveryCodesLeft === 'number' ? data.recoveryCodesLeft : null);
        setState('ready');
      } catch {
        if (!controller.signal.aborted) setState('unavailable');
      }
    }
    void refresh();
    return () => controller.abort();
  }, [token, user.id]);

  async function saveIdentity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || state === 'loading') return;
    setSaving(true);
    setSaveError('');
    setSaved(false);
    try {
      const response = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: displayName.trim(), playerAvatarId: avatar, trainingSystems: affinities }),
      });
      const data = await response.json() as { user?: UserProfile; error?: string };
      if (!response.ok || data.user?.id !== user.id) throw new Error(data.error ?? 'Profil non enregistré.');
      setProfile(data.user);
      setDisplayName(data.user.displayName ?? data.user.username);
      setAvatar(data.user.playerAvatarId ?? DEFAULT_PLAYER_AVATAR_ID);
      setAffinities(normalizeTrainingSystems(data.user.trainingSystems));
      onUpdated?.(data.user);
      setSaved(true);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Profil non enregistré.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label={showTraining ? "Atelier de commandes" : undefined}
      aria-labelledby={showTraining ? undefined : "player-sheet-title"}
      onClose={() => { if (locked) dialogRef.current?.showModal(); }}
      onCancel={(event) => { event.preventDefault(); if (locked) return; if (showTraining) setShowTraining(false); else onClose(); }}
      className={`m-auto w-[calc(100%-2rem)] max-h-[90vh] overflow-y-auto rounded-lg border border-slate-600 bg-slate-950 p-5 text-slate-100 backdrop:bg-black/75 ${showTraining ? "max-w-6xl" : "max-w-2xl"}`}
    >
      {showTraining ? <TrainingScreen embedded token={token} affinities={affinities} onClose={() => setShowTraining(false)} /> : <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="player-sheet-title" className="text-xl font-semibold">Ma fiche</h2>
          <p className="mt-1 break-all text-amber-300">{profile.displayName ?? profile.username}</p>
          {profile.title && <p className="text-sm text-slate-300">{profile.title}</p>}
        </div>
        <button type="button" disabled={locked} onClick={onClose} className="rounded border border-slate-500 px-3 py-1 text-sm disabled:opacity-50">
          Fermer
        </button>
      </div>
      <form className="mt-4" onSubmit={saveIdentity}>
        <fieldset disabled={saving || state === 'loading'} className="min-w-0 space-y-3">
          <div>
            <label htmlFor="player-display-name" className="block text-sm font-semibold">Nom du personnage</label>
            <input id="player-display-name" type="text" maxLength={DISPLAY_NAME_MAX} value={displayName}
              onChange={(event) => { setDisplayName(event.target.value); setSaved(false); }}
              className="mt-1 w-full rounded border border-slate-600 bg-slate-900 px-3 py-2 text-sm" />
            <p className="mt-1 text-xs text-slate-400">Ton identifiant de connexion ne change pas.</p>
          </div>
          <div aria-label="Avatar du salon" role="group">
            <p className="mb-1 text-sm font-semibold">Avatar du salon</p>
            <PlayerAvatarPicker value={avatar} onChange={(id) => { setAvatar(id); setSaved(false); }} />
          </div>
          <div role="group" aria-labelledby="training-preferences">
            <p id="training-preferences" className="text-sm font-semibold">Affinités système</p>
            <p className="my-1 text-xs text-slate-400">Plusieurs choix possibles. Elles filtrent les exercices, pas les commandes en duel.</p>
            <div className="flex flex-wrap gap-2">
              {TRAINING_SYSTEMS.map(({ id, label }) => (
                <label key={id} className="flex items-center gap-2 rounded border border-slate-700 px-2 py-1 text-sm">
                  <input type="checkbox" checked={affinities.includes(id)} onChange={(e) => {
                    const checked = e.currentTarget.checked;
                    setAffinities(current => checked ? [...current, id] : current.filter(value => value !== id));
                    setSaved(false);
                  }} />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <button type="submit" className="rounded bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 disabled:opacity-50">
            {saving ? 'Enregistrement…' : 'Enregistrer mon personnage'}
          </button>
        </fieldset>
        {saveError && <p className="mt-2 text-sm text-red-300" role="alert">{saveError}</p>}
        {saved && <p className="mt-2 text-sm text-emerald-300" role="status">Personnage enregistré.</p>}
      </form>
      <button type="button" disabled={locked || saving || state === 'loading'} className="mt-3 rounded border border-violet-400/60 px-3 py-2 text-sm text-violet-200 disabled:opacity-50" onClick={() => setShowTraining(true)}>
        Ouvrir l’atelier de commandes
      </button>
      {profile.bio && <p className="mt-4 whitespace-pre-wrap break-words text-sm text-slate-300">{profile.bio}</p>}
      <h3 className="mt-5 text-sm font-semibold">Performances en ligne</h3>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
        {([
          ['Victoires', profile.wins],
          ['Défaites', profile.losses],
          ['Commandes réussies', profile.commandsRun],
        ] as const).map(([label, value]) => (
          <div className="rounded border border-slate-700 px-1 py-2" key={label}>
            <dt className="text-xs text-slate-300">{label}</dt>
            <dd className="text-xl font-semibold tabular-nums">{value ?? 0}</dd>
          </div>
        ))}
      </dl>
      {state === 'ready' && (
        <section className="mt-5" aria-labelledby="latest-matches-heading">
          <h3 id="latest-matches-heading" className="text-sm font-semibold">Derniers duels à une table</h3>
          {matches.length === 0
            ? <p className="mt-2 text-sm text-slate-400">Aucun duel enregistré dans le salon.</p>
            : <ul className="mt-2 max-h-44 overflow-y-auto divide-y divide-slate-800">
              {matches.map((match) => (
                <li key={match.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 break-words">{match.opponent}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {match.outcome === 'win' ? 'Victoire' : match.outcome === 'loss' ? 'Défaite' : 'Nul'} · {match.roundsFor}–{match.roundsAgainst}
                    {match.reason === 'FORFEIT' ? ' (forfait)' : match.reason === 'DISCONNECT' ? ' (déconnexion)' : ''}
                  </span>
                </li>
              ))}
            </ul>}
        </section>
      )}
      {state === 'loading' && <p role="status" className="mt-3 text-xs text-slate-400">Actualisation des scores…</p>}
      {state === 'unavailable' && <p role="status" className="mt-3 text-xs text-amber-300">Actualisation impossible : dernières valeurs connues.</p>}
      {onToken && onDeleted && <AccountPanel token={token} username={user.username} codesLeft={codesLeft}
        onCodesLeft={setCodesLeft} onLock={setLocked} onToken={onToken} onDeleted={onDeleted} />}
      </>}
    </dialog>
  );
}
