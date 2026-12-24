import React, { useState } from 'react';
import { PlayerAvatarPicker } from './PlayerAvatarPicker';
import { DEFAULT_PLAYER_AVATAR_ID } from '../shared/playerAvatars';
import { SCREEN_IMAGES } from '../data/screens';
import { soundEngine } from '../engine/soundEngine';
import type { UserProfile } from '../types/multiplayer';
import { t } from '../shared/content/i18n';
import { ConductRules } from './moderation/ConductRules';

export type AuthMode = 'login' | 'register';

interface AuthScreenProps {
  initialMode: AuthMode;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onBack: () => void;
}

export function AuthScreen({ initialMode, onAuthenticated, onBack }: AuthScreenProps) {
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [playerAvatarId, setPlayerAvatarId] = useState(DEFAULT_PLAYER_AVATAR_ID);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setPassword('');
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    soundEngine.unlock();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(isRegister ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, ...(isRegister ? { displayName: displayName.trim(), playerAvatarId, rulesAccepted } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data?.error === 'string' ? data.error : 'La demande a échoué. Réessaie.');
        return;
      }
      if (typeof data?.token !== 'string' || !data.user) {
        setError('Réponse inattendue du serveur. Réessaie.');
        return;
      }
      soundEngine.menuSelect();
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Impossible de joindre le serveur. Réessaie.');
    } finally {
      setLoading(false);
    }
  }

  const field = 'w-full bg-[#080c15] border border-slate-600 rounded px-3 py-2.5 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400';

  return (
    <main
      className="min-h-screen bg-[#090d17] bg-cover bg-center text-slate-100 flex items-center justify-center p-4 relative"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.title})` }}
    >
      <div className="absolute inset-0 bg-[#090d17]/80 pointer-events-none" />
      <section className={`relative w-full min-w-0 ${isRegister ? 'max-w-2xl' : 'max-w-sm'} bg-[#101626] border border-slate-700 shadow-2xl rounded-lg p-5 sm:p-7`} aria-labelledby="account-title">
        <p className="font-arcade text-[10px] text-amber-400 mb-3">KERNEL KOMBAT II</p>
        <h1 id="account-title" className="text-xl font-semibold mb-5">
          {isRegister ? 'Créer un compte' : 'Connexion'}
        </h1>
        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
          <div>
            <label htmlFor="account-username" className="block text-sm font-semibold mb-1">Identifiant</label>
            <input id="account-username" name="username" type="text" required minLength={3} maxLength={18}
              value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" autoCapitalize="none" spellCheck={false} aria-describedby={isRegister ? 'account-id-help' : undefined}
              className={field} />
            {isRegister && <p id="account-id-help" className="mt-1 text-xs text-slate-300">3 à 18 lettres sans accent, chiffres, tirets ou underscores.</p>}
          </div>
          <div>
            <label htmlFor="account-password" className="block text-sm font-semibold mb-1">Mot de passe</label>
            <input id="account-password" name="password" type="password" required minLength={isRegister ? 8 : undefined} maxLength={64}
              value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={isRegister ? 'new-password' : 'current-password'} aria-describedby={isRegister ? 'account-password-help' : undefined}
              className={field} />
            {isRegister && <p id="account-password-help" className="mt-1 text-xs text-slate-300">Au moins 8 caractères.</p>}
          </div>

          {isRegister && <>
            <div>
              <label htmlFor="account-display-name" className="block text-sm font-semibold mb-1">Nom du personnage (facultatif)</label>
              <input id="account-display-name" name="displayName" type="text" maxLength={28} value={displayName}
                onChange={(e) => setDisplayName(e.target.value)} className={field} />
            </div>
            <PlayerAvatarPicker value={playerAvatarId} onChange={setPlayerAvatarId} />
            <section aria-labelledby="account-rules-title" className="rounded border border-slate-600 bg-[#080c15] p-3">
              <h2 id="account-rules-title" className="mb-2 text-sm font-semibold">{t('conduct.title')}</h2>
              <ConductRules />
              <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
                <input name="rulesAccepted" type="checkbox" required checked={rulesAccepted}
                  onChange={(e) => setRulesAccepted(e.target.checked)} className="h-4 w-4 accent-amber-400" />
                {t('conduct.accept')}
              </label>
            </section>
          </>}

          {error && <p role="alert" className="bg-red-950/70 border border-red-500/60 px-3 py-2 text-sm text-red-200">{error}</p>}

          <button type="submit" disabled={loading} className="w-full rounded py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-semibold">
            {loading ? 'Un instant…' : isRegister ? 'Créer mon compte' : 'Se connecter'}
          </button>
        </form>
        <div className="mt-5 grid gap-3 text-center text-sm">
          <button type="button" disabled={loading} onClick={switchMode} className="text-sky-300 underline underline-offset-4 disabled:opacity-60">
            {isRegister ? 'J’ai déjà un compte' : 'Créer un compte'}
          </button>
          <button type="button" disabled={loading} onClick={onBack} className="text-slate-300 underline underline-offset-4 disabled:opacity-60">
            Retour à l’accueil
          </button>
        </div>
      </section>
    </main>
  );
}
