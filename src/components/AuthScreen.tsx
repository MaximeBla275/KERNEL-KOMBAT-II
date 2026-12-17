import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, LogIn, UserPlus } from 'lucide-react';
import { SCREEN_IMAGES } from '../data/screens';
import { soundEngine } from '../engine/soundEngine';
import { UserProfile } from '../types/multiplayer';
import { PlayerAvatarPortrait } from './PlayerAvatarPicker';
import { DEFAULT_PLAYER_AVATAR_ID, DISPLAY_NAME_MAX, PLAYER_AVATARS, getPlayerAvatar } from '../shared/playerAvatars';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [playerAvatarId, setPlayerAvatarId] = useState<string>(DEFAULT_PLAYER_AVATAR_ID);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.unlock();
    setError(null);
    setLoading(true);
    try {
      const endpoint = tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        tab === 'login'
          ? { username, password }
          : { username, password, displayName, playerAvatarId };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erreur de connexion');
        setLoading(false);
        return;
      }
      soundEngine.menuSelect();
      onAuthenticated(data.token, data.user);
    } catch {
      setError('Impossible de joindre le serveur multijoueur.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[#090d17] bg-cover bg-center text-slate-100 flex items-center justify-center p-4 relative"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.title})` }}
    >
      <div className="absolute inset-0 bg-[#090d17]/70 pointer-events-none" />
      <div className="relative w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-[#101626] border-2 border-slate-700 shadow-2xl overflow-hidden">
        {/* LEFT: VISUAL HEADER & PREVIEW */}
        <div className="lg:col-span-5 bg-[#0b101e] border-b lg:border-b-0 lg:border-r border-slate-800 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="font-arcade text-sm sm:text-base text-amber-400 leading-relaxed">
              KERNEL KOMBAT II
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Salon multijoueur en temps réel : marche dans le monde, discute dans le chat, asseyez-vous à deux à une table du salon pour lancer un duel.
            </p>
          </div>

          <div className="bg-[#080c15] border border-slate-800 p-4 flex flex-col items-center gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Avatar précédent"
                onClick={() => {
                  const i = PLAYER_AVATARS.findIndex((a) => a.id === playerAvatarId);
                  setPlayerAvatarId(PLAYER_AVATARS[(i - 1 + PLAYER_AVATARS.length) % PLAYER_AVATARS.length].id);
                }}
                className="shrink-0 w-9 h-9 flex items-center justify-center bg-[#0a0f1d] border-2 border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="border-2 border-amber-400 bg-slate-950 p-1">
                <PlayerAvatarPortrait avatarId={playerAvatarId} size={108} className="w-[108px] h-[108px]" />
              </div>
              <button
                type="button"
                aria-label="Avatar suivant"
                onClick={() => {
                  const i = PLAYER_AVATARS.findIndex((a) => a.id === playerAvatarId);
                  setPlayerAvatarId(PLAYER_AVATARS[(i + 1) % PLAYER_AVATARS.length].id);
                }}
                className="shrink-0 w-9 h-9 flex items-center justify-center bg-[#0a0f1d] border-2 border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            <div className="font-terminal text-[10px] text-slate-500">
              Avatar de salon : {getPlayerAvatar(playerAvatarId).name} ({PLAYER_AVATARS.findIndex((a) => a.id === playerAvatarId) + 1}/{PLAYER_AVATARS.length}) — flèches pour changer
            </div>
            <div className="text-center">
              <div className="font-arcade text-xs text-amber-300">
                {displayName.trim() || username.trim() || 'SYSADMIN'}
              </div>
              <div className="text-[10px] font-terminal text-slate-500">@{username.trim() || 'login'}</div>
            </div>
          </div>

          <div className="text-[11px] font-terminal text-slate-500">
            Serveur WebSocket · salon du monde · duels à 2 en ligne
          </div>
        </div>

        {/* RIGHT: LOGIN / CREATE CHARACTER SHEET */}
        <div className="lg:col-span-7 p-6">
          <div className="flex gap-2 mb-5">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-semibold border transition-colors ${
                tab === 'register'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#0b101e] text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Créer un compte
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-semibold border transition-colors ${
                tab === 'login'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#0b101e] text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              <LogIn className="w-4 h-4" />
              Connexion
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nom d'utilisateur
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={18}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ex: root_enzo"
                  autoComplete="username"
                  className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-sm font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={64}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-sm font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {tab === 'register' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Nom du personnage (affiché dans le salon)
                    </label>
                    <input
                      type="text"
                      maxLength={DISPLAY_NAME_MAX}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={username.trim() || 'ex: Nino le hacker'}
                      className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-sm font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                    <div className="text-[10px] font-terminal text-slate-500 mt-1">
                      Libre (accents, espaces OK) · le login reste « {username.trim() || '…'} »
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Avatar de salon
                    </label>
                    <div className="bg-[#080c15] border border-slate-700 px-3 py-2 text-xs font-terminal text-slate-300">
                      {getPlayerAvatar(playerAvatarId).name} — se change avec les flèches ◀ ▶ à côté du portrait
                    </div>
                    <div className="text-[10px] font-terminal text-slate-500 mt-1">
                      Avatar de salon uniquement (jamais un combattant d'arène).
                    </div>
                  </div>
                </div>

              </>
            )}

            {error && (
              <div className="bg-red-950/70 border border-red-500/60 px-3 py-2 text-xs text-red-200 font-terminal">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-arcade text-xs transition-colors cursor-pointer"
            >
              {loading
                ? 'CONNEXION...'
                : tab === 'login'
                  ? 'ENTRER DANS LE SALON'
                  : 'CREER ET REJOINDRE LE SALON'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
