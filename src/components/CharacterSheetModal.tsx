import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Save, X } from 'lucide-react';
import { FIGHTERS, getFighterById } from '../data/fightersAndStages';
import { AnimatedFighterShowcase } from './FighterPortrait';
import type { FighterId } from '../types/game';
import { getCampFromPack, isTurboPack, makeShellPack, SHELL_PACK_META } from '../shared/combat/commands/multiOsCommands';
import { ShellPack } from '../types/game';
import { CHAT_COLORS, UserProfile } from '../types/multiplayer';
import { PlayerAvatarPicker, PlayerAvatarPortrait } from './PlayerAvatarPicker';
import { DEFAULT_PLAYER_AVATAR_ID, DISPLAY_NAME_MAX, normalizeDisplayName } from '../shared/playerAvatars';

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
  const [displayName, setDisplayName] = useState(user.displayName ?? user.username);
  const [playerAvatarId, setPlayerAvatarId] = useState<string>(user.playerAvatarId ?? DEFAULT_PLAYER_AVATAR_ID);
  const [fighterId, setFighterId] = useState<FighterId>(user.avatarId);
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
        body: JSON.stringify({
          avatarId: fighterId, // combattant d'arène, changeable ici via les flèches
          displayName,
          playerAvatarId,
          title,
          bio,
          color,
          preferredShell,
        }),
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
              <PlayerAvatarPortrait avatarId={playerAvatarId} size={76} className="w-[76px] h-[76px]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-arcade text-sm" style={{ color }}>
                {normalizeDisplayName(displayName, user.username)}
              </div>
              <div className="text-[10px] font-terminal text-slate-500">@{user.username}</div>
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

          {/* Combattant d'arène : une grande photo + flèches pour changer (pas de portrait en double) */}
          <div className="bg-[#080c15] border border-slate-800 p-3.5">
            <div className="text-xs font-semibold text-slate-300 mb-2">Combattant d'arène</div>
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              <button
                type="button"
                aria-label="Combattant précédent"
                onClick={() => {
                  const i = FIGHTERS.findIndex((f) => f.id === fighterId);
                  setFighterId(FIGHTERS[(i - 1 + FIGHTERS.length) % FIGHTERS.length].id);
                }}
                className="shrink-0 w-10 h-10 flex items-center justify-center bg-[#0a0f1d] border-2 border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="bg-slate-950 border-2 border-amber-400/70 px-4 py-3 flex flex-col items-center">
                <AnimatedFighterShowcase fighterId={fighterId} size={170} />
                <div className="mt-2 font-arcade text-[10px] text-slate-100 text-center">
                  {getFighterById(fighterId).name}
                  {getFighterById(fighterId).isBoss && <span className="ml-2 bg-red-600 text-white text-[8px] px-1.5 py-0.5">BOSS</span>}
                </div>
                <div className="font-terminal text-[10px] text-slate-500 mt-0.5">
                  {FIGHTERS.findIndex((f) => f.id === fighterId) + 1} / {FIGHTERS.length}
                </div>
              </div>
              <button
                type="button"
                aria-label="Combattant suivant"
                onClick={() => {
                  const i = FIGHTERS.findIndex((f) => f.id === fighterId);
                  setFighterId(FIGHTERS[(i + 1) % FIGHTERS.length].id);
                }}
                className="shrink-0 w-10 h-10 flex items-center justify-center bg-[#0a0f1d] border-2 border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Nom du personnage + avatar de salon */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Nom du personnage (salon & chat)
              </label>
              <input
                type="text"
                maxLength={DISPLAY_NAME_MAX}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={user.username}
                className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-xs font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
              />
              <div className="text-[10px] font-terminal text-slate-500 mt-1">
                Affiché dans le salon et le chat · le login « {user.username} » ne change pas.
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">Avatar de salon</div>
              <PlayerAvatarPicker value={playerAvatarId} onChange={setPlayerAvatarId} />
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
