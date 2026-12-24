import { SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import { SHELL_PACK_META } from '../shared/combat/commands/multiOsCommands';
import { DEFAULT_LOCAL_KEYMAP, parseKeymapInput, saveLocalKeymap, serializeKeymap } from '../shared/controls/localKeymap';
import { DifficultyLevel, GameSettings, ShellPack } from '../types/game';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  /** Partie Arcade en cours : les règles du combat sont fixées, cette phrase les remplace. */
  combatLockedNote?: string;
}

const SHELL_PACKS: ShellPack[] = ['linux', 'linux_turbo', 'windows', 'windows_turbo'];

export function SettingsModal({ open, settings, onChange, onClose, combatLockedNote }: SettingsModalProps) {
  if (!open) return null;

  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const applyGlobalPack = (pack: ShellPack) => {
    onChange({
      ...settings,
      shellPack: pack,
      p1Shell: pack,
      p2Shell: pack,
      gameSpeed: pack === 'linux_turbo' || pack === 'windows_turbo' ? 1.25 : settings.gameSpeed,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Réglages du combat"
    >
      <div className="w-full max-w-2xl bg-[#111728] border border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1220]">
          <div className="flex items-center gap-3">
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            <h2 className="font-arcade text-xs sm:text-sm text-amber-300">
              RÉGLAGES DU COMBAT
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white transition-colors"
            aria-label="Fermer les réglages"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-6 max-h-[78vh] overflow-y-auto">
          {combatLockedNote ? (
            <p className="text-xs text-slate-300">{combatLockedNote}</p>
          ) : (<>
          {/* Global Shell Pack */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-2">
              Mode de commandes global (Linux, Windows, Cisco IOS ou Turbo Combiné)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {SHELL_PACKS.map((pack) => {
                const meta = SHELL_PACK_META[pack];
                const active = settings.p1Shell === pack && settings.p2Shell === pack;
                return (
                  <button
                    key={pack}
                    type="button"
                    onClick={() => applyGlobalPack(pack)}
                    className={`px-3 py-2.5 text-xs font-semibold border transition-colors text-left ${
                      active
                        ? 'bg-slate-800 border-amber-400 text-amber-300'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-terminal font-bold">{meta.shortLabel}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {pack === 'linux_turbo' || pack === 'windows_turbo'
                        ? '+Cisco IOS (Bonus +25%)'
                        : meta.prompt}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Independent P1 & P2 Shells */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                Terminal Joueur 1 (1P)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {SHELL_PACKS.map((pack) => (
                  <button
                    key={`p1-${pack}`}
                    type="button"
                    onClick={() => update({ p1Shell: pack })}
                    className={`px-2.5 py-2 text-xs font-terminal border transition-colors whitespace-nowrap ${
                      settings.p1Shell === pack
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {SHELL_PACK_META[pack].shortLabel}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-sky-300 mb-1.5">
                Terminal Adversaire (2P / CPU)
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {SHELL_PACKS.map((pack) => (
                  <button
                    key={`p2-${pack}`}
                    type="button"
                    onClick={() => update({ p2Shell: pack })}
                    className={`px-2.5 py-2 text-xs font-terminal border transition-colors whitespace-nowrap ${
                      settings.p2Shell === pack
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {SHELL_PACK_META[pack].shortLabel}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Combat Rules Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">Vitesse du jeu</div>
              <div className="flex gap-1.5">
                {([1, 1.25, 1.5] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => update({ gameSpeed: spd })}
                    className={`flex-1 py-2 text-xs font-terminal border ${
                      settings.gameSpeed === spd
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-400'
                    }`}
                  >
                    {spd === 1 ? '1.0x Normal' : spd === 1.25 ? '1.25x Rapide' : '1.5x Turbo'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">
                Limite d'enchaînement (Overheat)
              </div>
              <div className="flex gap-1.5">
                {([2, 3, 99] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => update({ maxChain: ch })}
                    className={`flex-1 py-2 text-xs font-terminal border ${
                      settings.maxChain === ch
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-400'
                    }`}
                  >
                    {ch === 2 ? '2 (Strict)' : ch === 3 ? '3 coups' : 'Illimité'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">Points de vie (PV)</div>
              <div className="flex gap-1.5">
                {([100, 140, 200] as const).map((hp) => (
                  <button
                    key={hp}
                    type="button"
                    onClick={() => update({ baseHp: hp })}
                    className={`flex-1 py-2 text-xs font-terminal border ${
                      settings.baseHp === hp
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-400'
                    }`}
                  >
                    {hp} HP
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-1.5">Chrono de manche</div>
              <div className="flex gap-1.5">
                {([60, 99, 0] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => update({ roundTimeSec: sec })}
                    className={`flex-1 py-2 text-xs font-terminal border ${
                      settings.roundTimeSec === sec
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-[#0b0f1b] border-slate-800 text-slate-400'
                    }`}
                  >
                    {sec === 0 ? 'Infini' : `${sec}s`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <div className="text-xs font-semibold text-slate-300 mb-1.5">Niveau de l'IA CPU</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['intern', 'Stagiaire'],
                  ['sysadmin', 'Sysadmin'],
                  ['guru', 'Kernel Guru'],
                ] as [DifficultyLevel, string][]
              ).map(([lvl, lbl]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => update({ difficulty: lvl })}
                  className={`py-2 text-xs font-semibold border ${
                    settings.difficulty === lvl
                      ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                      : 'bg-[#0b0f1b] border-slate-800 text-slate-400'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          </>)}

          {/* Audio & Visual Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Musique Arcade 16-bit</span>
                <button
                  type="button"
                  onClick={() => update({ musicEnabled: !settings.musicEnabled })}
                  className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200"
                >
                  {settings.musicEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  {settings.musicEnabled ? 'Activée' : 'Coupée'}
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => update({ musicVolume: parseFloat(e.target.value) })}
                className="w-full accent-amber-400"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">Version des pistes MP3</span>
                <select
                  value={settings.musicVariant ?? 'alternate'}
                  onChange={(e) => update({ musicVariant: e.target.value as 'a' | 'b' | 'alternate' })}
                  className="bg-[#0b0f1b] border border-slate-700 text-xs text-slate-200 px-2 py-1"
                >
                  <option value="alternate">A ↔ B (alternée)</option>
                  <option value="a">Version A</option>
                  <option value="b">Version B</option>
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Effets Sonores (SFX)</span>
                <button
                  type="button"
                  onClick={() => update({ sfxEnabled: !settings.sfxEnabled })}
                  className="flex items-center gap-1.5 text-sky-300 hover:text-sky-200"
                >
                  {settings.sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  {settings.sfxEnabled ? 'Activés' : 'Coupés'}
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update({ sfxVolume: parseFloat(e.target.value) })}
                className="w-full accent-sky-400"
              />
            </div>
          </div>

          {/* Lot A — groupes de touches du duel local 2P (versus) */}
          <div className="pt-2 border-t border-slate-800">
            <div className="text-xs font-semibold text-slate-300 mb-1.5">
              Duel local 2P — touches en direct (versus)
            </div>
            <p className="text-[11px] text-slate-500 mb-2">
              Deux groupes simultanés, reconfigurables (codes séparés par des virgules). Défaut : J1 = lettres,
              J2 = flèches + pavé numérique. Le navigateur ne distingue pas deux claviers USB pressant la même
              touche : gardez les groupes disjoints. J2 ne saisit jamais dans le terminal (flèches/pavé = frappes).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ['p1', 'J1 (lettres par défaut)'],
                  ['p2', 'J2 (flèches + pavé par défaut)'],
                ] as [key: 'p1' | 'p2', label: string][]
              ).map(([slot, label]) => (
                <div key={slot}>
                  <label className="block text-[11px] text-slate-400 mb-1">{label}</label>
                  <input
                    type="text"
                    defaultValue={serializeKeymap(settings.localKeymap?.[slot] ?? DEFAULT_LOCAL_KEYMAP[slot])}
                    key={serializeKeymap(settings.localKeymap?.[slot] ?? DEFAULT_LOCAL_KEYMAP[slot])}
                    onBlur={(e) => {
                      const parsed = parseKeymapInput(e.target.value);
                      const other = slot === 'p1' ? 'p2' : 'p1';
                      const otherList = settings.localKeymap?.[other] ?? DEFAULT_LOCAL_KEYMAP[other];
                      const clean = parsed.filter((c) => !otherList.includes(c));
                      const next = { p1: [...(settings.localKeymap?.p1 ?? DEFAULT_LOCAL_KEYMAP.p1)], p2: [...(settings.localKeymap?.p2 ?? DEFAULT_LOCAL_KEYMAP.p2)] };
                      next[slot] = clean.length > 0 ? clean : [...DEFAULT_LOCAL_KEYMAP[slot]];
                      update({ localKeymap: next });
                      saveLocalKeymap(next, window.localStorage);
                    }}
                    className="w-full bg-[#080c15] border border-slate-700 px-3 py-2 text-xs font-terminal text-slate-100 focus:outline-none focus:border-amber-400"
                    placeholder="KeyA, KeyB, …"
                    aria-label={`Touches ${label}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.crtScanlines}
                onChange={(e) => update({ crtScanlines: e.target.checked })}
                className="accent-amber-400"
              />
              Filtre écran CRT Scanlines
            </label>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-arcade text-[11px] transition-colors"
            >
              APPLIQUER
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
