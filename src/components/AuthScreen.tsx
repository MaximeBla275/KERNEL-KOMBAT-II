import React, { useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { FIGHTERS } from '../data/fightersAndStages';
import { SCREEN_IMAGES } from '../data/screens';
import { getCampFromPack, isTurboPack, makeShellPack, SHELL_PACK_META } from '../shared/combat/commands/multiOsCommands';
import { soundEngine } from '../engine/soundEngine';
import { FighterId, ShellPack } from '../types/game';
import { CHAT_COLORS, UserProfile } from '../types/multiplayer';
import { FighterPortrait } from './FighterPortrait';

interface AuthScreenProps {
  onAuthenticated: (token: string, user: UserProfile) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [tab, setTab] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [avatarId, setAvatarId] = useState<FighterId>('linus');
  const [title, setTitle] = useState('Archimage Root');
  const [color, setColor] = useState(CHAT_COLORS[0]);
  const [preferredShell, setPreferredShell] = useState<ShellPack>('linux_turbo');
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
          : { username, password, avatarId, title, color, preferredShell };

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
              Salon RPG multijoueur en temps réel : discutez avec bulles au-dessus de la tête, asseyez-vous aux 2 PC au centre pour combattre, ou regardez les duels en spectateur.
            </p>
          </div>

          <div className="bg-[#080c15] border border-slate-800 p-4 flex flex-col items-center gap-3">
            <div className="border-2 border-amber-400 bg-slate-950 p-1">
              <FighterPortrait fighterId={avatarId} size={108} />
            </div>
            <div className="text-center">
              <div className="font-arcade text-xs" style={{ color }}>
                {username.trim() || 'SYSADMIN'}
              </div>
              <div className="text-[11px] font-terminal text-slate-400 mt-1">
                {title || 'Combattant'} · {SHELL_PACK_META[preferredShell].shortLabel}
              </div>
            </div>
          </div>

          <div className="text-[11px] font-terminal text-slate-500">
            Serveur WebSocket Coolify · Linux / Windows / Cisco IOS / Turbo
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
              Créer ma fiche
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
                  minLength={4}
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
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Choisir mon Camp & Avatar (2 Camps)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(['linux', 'windows'] as const).map((camp) => {
                      const campFighters = FIGHTERS.filter((f) => f.faction === camp);
                      const isCampActive = getCampFromPack(preferredShell) === camp;
                      return (
                        <div
                          key={camp}
                          className={`p-2 border bg-[#080c15] ${
                            isCampActive
                              ? camp === 'linux'
                                ? 'border-emerald-400'
                                : 'border-sky-400'
                              : 'border-slate-800'
                          }`}
                        >
                          <div
                            className={`font-arcade text-[9px] mb-1.5 ${
                              camp === 'linux' ? 'text-emerald-400' : 'text-sky-400'
                            }`}
                          >
                            {camp === 'linux' ? 'CAMP LINUX' : 'CAMP WINDOWS'}
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {campFighters.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  soundEngine.unlock();
                                  soundEngine.menuMove();
                                  setAvatarId(f.id);
                                  setPreferredShell(makeShellPack(f.faction, isTurboPack(preferredShell)));
                                }}
                                title={f.fullName}
                                className={`p-0.5 border-2 bg-[#080c15] transition-transform hover:scale-105 ${
                                  avatarId === f.id ? 'border-amber-400' : 'border-slate-800 hover:border-slate-600'
                                }`}
                              >
                                <FighterPortrait fighterId={f.id} size={48} className="w-full h-auto aspect-square" />
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Titre sur la fiche
                    </label>
                    <input
                      type="text"
                      maxLength={28}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Archimage Root"
                      className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-xs font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Pack Turbo (Cisco IOS en plus)
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setPreferredShell(
                          makeShellPack(getCampFromPack(preferredShell), !isTurboPack(preferredShell))
                        )
                      }
                      className={`w-full px-3 py-2 text-xs font-terminal border text-left transition-colors ${
                        isTurboPack(preferredShell)
                          ? 'bg-amber-400/15 border-amber-400 text-amber-300 font-bold'
                          : 'bg-[#080c15] border-slate-700 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      {isTurboPack(preferredShell)
                        ? `TURBO ACTIF : ${SHELL_PACK_META[preferredShell].shortLabel}`
                        : `CLASSIQUE : ${SHELL_PACK_META[preferredShell].shortLabel} (+Cisco OFF)`}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Couleur de chat & pseudo
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CHAT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 border-2 transition-transform ${
                          color === c ? 'border-white scale-110' : 'border-slate-900 opacity-75 hover:opacity-100'
                        }`}
                        aria-label={`Couleur ${c}`}
                      />
                    ))}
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
