import React, { useState } from 'react';
import { PlayerAvatarPicker } from './PlayerAvatarPicker';
import { DEFAULT_PLAYER_AVATAR_ID } from '../shared/playerAvatars';
import { SCREEN_IMAGES } from '../data/screens';
import { soundEngine } from '../engine/soundEngine';
import type { UserProfile } from '../types/multiplayer';
import { t } from '../shared/content/i18n';
import { RecoveryCodes } from './RecoveryCodes';
import { ConductRules } from './moderation/ConductRules';

export type AuthMode = 'login' | 'register' | 'recover';

/** Compte prêt, mais une information doit être lue avant d'entrer dans le jeu. */
interface PendingEntry { token: string; user: UserProfile; codes: string[] | null }

const ENDPOINTS: Record<AuthMode, string> = {
  login: '/api/auth/login', register: '/api/auth/register', recover: '/api/auth/recover',
};

interface AuthScreenProps {
  initialMode: AuthMode;
  onAuthenticated: (token: string, user: UserProfile) => void;
  onBack: () => void;
}

export function AuthScreen({ initialMode, onAuthenticated, onBack }: AuthScreenProps) {
  const [mode, setMode] = useState(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<PendingEntry | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [playerAvatarId, setPlayerAvatarId] = useState(DEFAULT_PLAYER_AVATAR_ID);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === 'register';
  const isRecover = mode === 'recover';

  function switchMode(next: AuthMode) {
    setMode(next);
    setPassword('');
    setCode('');
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    soundEngine.unlock();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(ENDPOINTS[mode], {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(isRecover
          ? { username: username.trim(), code, newPassword: password }
          : { username: username.trim(), password, ...(isRegister ? { displayName: displayName.trim(), playerAvatarId, rulesAccepted } : {}) }),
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
      const codes = Array.isArray(data.recoveryCodes) ? data.recoveryCodes as string[] : null;
      if (codes || data.restored) setPending({ token: data.token, user: data.user, codes });
      else onAuthenticated(data.token, data.user);
    } catch {
      setError('Impossible de joindre le serveur. Réessaie.');
    } finally {
      setLoading(false);
    }
  }

  const field = 'w-full bg-[#080c15] border border-slate-600 rounded px-3 py-2.5 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400';

  const enter = () => { if (pending) onAuthenticated(pending.token, pending.user); };

  return (
    <main
      className="min-h-screen bg-[#090d17] bg-cover bg-center text-slate-100 flex items-center justify-center p-4 relative"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.title})` }}
    >
      <div className="absolute inset-0 bg-[#090d17]/80 pointer-events-none" />
      <section className={`relative w-full min-w-0 ${isRegister ? 'max-w-2xl' : 'max-w-sm'} bg-[#101626] border border-slate-700 shadow-2xl rounded-lg p-5 sm:p-7`} aria-labelledby="account-title">
        <p className="font-arcade text-[10px] text-amber-400 mb-3">KERNEL KOMBAT II</p>
        <h1 id="account-title" className="text-xl font-semibold mb-5">
          {pending ? t(pending.codes ? 'account.codes_title' : 'account.restored_title') : isRegister ? 'Créer un compte' : isRecover ? t('account.recover_title') : 'Connexion'}
        </h1>
        {pending ? (pending.codes
          ? <RecoveryCodes codes={pending.codes} username={pending.user.username} onDone={enter} />
          : <div className="space-y-4">
            <p role="status" className="text-sm text-slate-200">{t('account.restored_help')}</p>
            <button type="button" autoFocus onClick={enter} className="w-full rounded py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold">{t('account.continue')}</button>
          </div>
        ) : <>
        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
          <div>
            <label htmlFor="account-username" className="block text-sm font-semibold mb-1">Identifiant</label>
            <input id="account-username" name="username" type="text" required minLength={3} maxLength={18}
              value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" autoCapitalize="none" spellCheck={false} aria-describedby={isRegister ? 'account-id-help' : undefined}
              className={field} />
            {isRegister && <p id="account-id-help" className="mt-1 text-xs text-slate-300">3 à 18 lettres sans accent, chiffres, tirets ou underscores.</p>}
          </div>
          {isRecover && <div>
            <label htmlFor="account-recovery-code" className="block text-sm font-semibold mb-1">{t('account.recover_code')}</label>
            <input id="account-recovery-code" name="code" type="text" required maxLength={40} placeholder="KK-XXXX-XXXX"
              value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false}
              aria-describedby="account-code-help" className={`${field} font-mono`} />
            <p id="account-code-help" className="mt-1 text-xs text-slate-300">{t('account.recover_help')}</p>
          </div>}
          <div>
            <label htmlFor="account-password" className="block text-sm font-semibold mb-1">{isRecover ? t('account.new_password') : 'Mot de passe'}</label>
            <input id="account-password" name="password" type="password" required minLength={mode === 'login' ? undefined : 8} maxLength={64}
              value={password} onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-describedby={mode === 'login' ? undefined : 'account-password-help'}
              className={field} />
            {mode !== 'login' && <p id="account-password-help" className="mt-1 text-xs text-slate-300">Au moins 8 caractères.</p>}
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
            {loading ? 'Un instant…' : isRegister ? 'Créer mon compte' : isRecover ? t('account.recover_submit') : 'Se connecter'}
          </button>
        </form>
        <div className="mt-5 grid gap-3 text-center text-sm">
          {mode === 'login' && <button type="button" disabled={loading} onClick={() => switchMode('recover')} className="text-sky-300 underline underline-offset-4 disabled:opacity-60">
            {t('account.forgot')}
          </button>}
          <button type="button" disabled={loading} onClick={() => switchMode(mode === 'login' ? 'register' : 'login')} className="text-sky-300 underline underline-offset-4 disabled:opacity-60">
            {mode === 'login' ? 'Créer un compte' : isRegister ? 'J’ai déjà un compte' : 'Se connecter'}
          </button>
          <button type="button" disabled={loading} onClick={onBack} className="text-slate-300 underline underline-offset-4 disabled:opacity-60">
            Retour à l’accueil
          </button>
        </div>
        </>}
      </section>
    </main>
  );
}
