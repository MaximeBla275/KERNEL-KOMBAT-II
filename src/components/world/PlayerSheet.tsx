import React, { useEffect, useRef, useState } from 'react';
import type { UserProfile } from '../../types/multiplayer';

export function PlayerSheet({ token, user, onClose }: {
  token: string;
  user: UserProfile;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [profile, setProfile] = useState(user);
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
        const data = await response.json() as { user?: UserProfile };
        if (data.user?.id !== user.id) throw new Error('Profil invalide');
        if (controller.signal.aborted) return;
        setProfile(data.user);
        setState('ready');
      } catch {
        if (!controller.signal.aborted) setState('unavailable');
      }
    }
    void refresh();
    return () => controller.abort();
  }, [token, user.id]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="player-sheet-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg border border-slate-600 bg-slate-950 p-5 text-slate-100 backdrop:bg-black/75"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="player-sheet-title" className="text-xl font-semibold">Ma fiche</h2>
          <p className="mt-1 break-all text-amber-300">{profile.username}</p>
          {profile.title && <p className="text-sm text-slate-300">{profile.title}</p>}
        </div>
        <button type="button" onClick={onClose} className="rounded border border-slate-500 px-3 py-1 text-sm">
          Fermer
        </button>
      </div>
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
      {state === 'loading' && <p role="status" className="mt-3 text-xs text-slate-400">Actualisation des scores…</p>}
      {state === 'unavailable' && <p role="status" className="mt-3 text-xs text-amber-300">Actualisation impossible : dernières valeurs connues.</p>}
    </dialog>
  );
}
