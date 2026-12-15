import React, { useState } from 'react';
import { Save, X } from 'lucide-react';
import { FIGHTERS } from '../data/fightersAndStages';
import { getCampFromPack, isTurboPack, makeShellPack, SHELL_PACK_META } from '../shared/combat/commands/multiOsCommands';
import { FighterId, ShellPack } from '../types/game';
import { CHAT_COLORS, UserProfile } from '../types/multiplayer';
import { FighterPortrait } from './FighterPortrait';

interface CharacterSheetModalProps {
  open: boolean;
  token: string;
  user: UserProfile;
  onUpdated: (user: UserProfile) => void;
  onClose: () => void;
}

export function CharacterSheetModal({
  open,
  token,
  user,
  onUpdated,
  onClose,
}: CharacterSheetModalProps) {
  const [avatarId, setAvatarId] = useState<FighterId>(user.avatarId);
  const [title, setTitle] = useState(user.title);
  const [bio, setBio] = useState(user.bio);
  const [color, setColor] = useState(user.color);
  const [preferredShell, setPreferredShell] = useState<ShellPack>(user.preferredShell);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ avatarId, title, bio, color, preferredShell }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Erreur de sauvegarde');
      } else {
        onUpdated(data.user);
        onClose();
      }
    } catch {
      setError('Erreur réseau.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Fiche de personnage"
    >
      <div className="w-full max-w-2xl bg-[#101626] border-2 border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#0b101e] border-b border-slate-800">
          <div className="font-arcade text-xs text-amber-400">FICHE DE PERSONNAGE</div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Header summary & persistent stats */}
          <div className="flex flex-wrap items-center gap-4 bg-[#080c15] border border-slate-800 p-3.5">
            <div className="border-2 border-amber-400 p-0.5 bg-slate-950">
              <FighterPortrait fighterId={avatarId} size={76} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-arcade text-sm" style={{ color }}>
                {user.username}
              </div>
              <div className="text-xs font-terminal text-slate-400 mt-1">
                {title} · {SHELL_PACK_META[preferredShell].shortLabel}
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs font-terminal">
                <span className="text-emerald-400">{user.wins} Victoires</span>
                <span className="text-red-400">{user.losses} Défaites</span>
                <span className="text-sky-300">{user.commandsRun} Commandes</span>
              </div>
            </div>
          </div>

          {/* 12 Avatar Picker — 2 Camps (Linux vs Windows) */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">Camp & Avatar (2 Camps)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(['linux', 'windows'] as const).map((camp) => {
                const campFighters = FIGHTERS.filter((f) => f.faction === camp);
                const isCampActive = getCampFromPack(preferredShell) === camp;
                return (
                  <div
                    key={camp}
                    className={`p-2.5 border bg-[#080c15] ${
                      isCampActive
                        ? camp === 'linux'
                          ? 'border-emerald-400'
                          : 'border-sky-400'
                        : 'border-slate-800'
                    }`}
                  >
                    <div
                      className={`font-arcade text-[9px] mb-2 ${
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
                            setAvatarId(f.id);
                            setPreferredShell(makeShellPack(f.faction, isTurboPack(preferredShell)));
                          }}
                          className={`p-1 border-2 bg-[#080c15] text-center transition-transform hover:-translate-y-0.5 ${
                            avatarId === f.id ? 'border-amber-400' : 'border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <FighterPortrait fighterId={f.id} size={56} className="w-full h-auto aspect-square" />
                          <div className="font-arcade text-[7px] text-slate-200 mt-1 truncate">{f.name}</div>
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
              <label className="block text-xs font-semibold text-slate-300 mb-1">Titre</label>
              <input
                type="text"
                maxLength={28}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-xs font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Mode Turbo (+ Pack Cisco IOS)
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
            <label className="block text-xs font-semibold text-slate-300 mb-1">Devise / Bio</label>
            <input
              type="text"
              maxLength={100}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Votre phrase de victoire..."
              className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-xs font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300 mb-1.5">Couleur du chat</div>
            <div className="flex flex-wrap gap-2">
              {CHAT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 border-2 ${color === c ? 'border-white scale-110' : 'border-slate-900 opacity-75'}`}
                />
              ))}
            </div>
          </div>

          {error && <div className="text-xs text-red-400 font-terminal">{error}</div>}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-arcade text-[10px]"
            >
              <Save className="w-4 h-4" />
              {saving ? 'SAUVEGARDE...' : 'ENREGISTRER'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
