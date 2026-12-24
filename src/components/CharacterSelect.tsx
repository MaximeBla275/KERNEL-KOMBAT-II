import { useState } from 'react';
import { ChevronLeft, ChevronRight, SlidersHorizontal, Swords, Zap } from 'lucide-react';
import { FIGHTERS, getFighterById, STAGES } from '../data/fightersAndStages';
import { SCREEN_IMAGES } from '../data/screens';
import { SHELL_PACK_META } from '../shared/combat/commands/multiOsCommands';
import { soundEngine } from '../engine/soundEngine';
import { FighterId, GameMode, GameSettings, ShellPack, StageId } from '../types/game';
import { t } from '../shared/content/i18n';
import { AnimatedFighterShowcase, FighterPortrait, StagePreview } from './FighterPortrait';

interface CharacterSelectProps {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  mode: GameMode;
  settings: GameSettings;
  onSelectP1: (id: FighterId) => void;
  onSelectP2: (id: FighterId) => void;
  onSelectStage: (id: StageId) => void;
  onSelectMode: (mode: GameMode) => void;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenSettings: () => void;
  onStartMatch: () => void;
  /** Ouvre le parcours du mode Arcade, distinct du combat libre. */
  onOpenArcade: () => void;
  hasArcadeRun: boolean;
}

const PACKS: ShellPack[] = ['linux', 'linux_turbo', 'windows', 'windows_turbo'];

export function CharacterSelect({
  p1Id,
  p2Id,
  stageId,
  mode,
  settings,
  onSelectP1,
  onSelectP2,
  onSelectStage,
  onSelectMode,
  onUpdateSettings,
  onOpenSettings,
  onStartMatch,
  onOpenArcade,
  hasArcadeRun,
}: CharacterSelectProps) {
  const [pickingSlot, setPickingSlot] = useState<'p1' | 'p2'>('p1');
  const p1 = getFighterById(p1Id);
  const p2 = getFighterById(p2Id);

  const handlePortraitClick = (id: FighterId) => {
    soundEngine.unlock();
    soundEngine.menuMove();
    if (mode === 'bonus_rack' || pickingSlot === 'p1') {
      onSelectP1(id);
    } else {
      onSelectP2(id);
    }
  };

  // grande photo + flèches : on fait défiler le roster sans afficher la grille de portraits
  const current = mode === 'bonus_rack' || pickingSlot === 'p1' ? p1 : p2;
  const currentIdx = Math.max(0, FIGHTERS.findIndex((f) => f.id === current.id));
  const step = (dir: 1 | -1) => {
    const next = FIGHTERS[(currentIdx + dir + FIGHTERS.length) % FIGHTERS.length];
    handlePortraitClick(next.id);
  };

  const handleGlobalShell = (pack: ShellPack) => {
    soundEngine.unlock();
    soundEngine.menuSelect();
    onUpdateSettings({
      ...settings,
      shellPack: pack,
      p1Shell: pack,
      p2Shell: pack,
      gameSpeed: pack === 'linux_turbo' || pack === 'windows_turbo' ? 1.25 : 1,
    });
  };

  const handleModeChange = (nextMode: GameMode) => {
    soundEngine.unlock();
    soundEngine.menuSelect();
    onSelectMode(nextMode);
    if (nextMode === 'bonus_rack') {
      onSelectStage('windows_rack');
    } else if (stageId === 'windows_rack') {
      onSelectStage('redmond_cathedral');
    }
  };

  const renderStatBar = (label: string, val: number, color: string) => (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-12 text-slate-400 font-terminal">{label}</span>
      <div className="flex-1 h-2 bg-slate-900 border border-slate-800 overflow-hidden">
        <div className="h-full transition-all" style={{ width: `${val * 10}%`, backgroundColor: color }} />
      </div>
      <span className="w-5 text-right font-terminal text-slate-300">{val}</span>
    </div>
  );

  return (
    <div className="w-full max-w-[1360px] mx-auto px-4 py-4 space-y-5">
      {/* ARCADE SELECT HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/90 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenArcade}
            className="px-3.5 py-2 text-xs font-semibold border border-emerald-400 bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/25 transition-colors whitespace-nowrap"
          >
            {t(hasArcadeRun ? 'arcade.menu.resume' : 'arcade.menu.open')}
          </button>
          {(['arcade', 'versus', 'bonus_rack'] as GameMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleModeChange(m)}
              className={`px-3.5 py-2 text-xs font-semibold border transition-colors whitespace-nowrap ${
                mode === m
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#121829] text-slate-300 border-slate-800 hover:border-slate-600'
              }`}
            >
              {m === 'arcade'
                ? t('arcade.menu.free')
                : m === 'versus'
                  ? '2P Local Versus'
                  : 'Bonus : Rack Windows'}
            </button>
          ))}
        </div>

        <div className="text-center">
          <h1 className="font-arcade text-base sm:text-xl text-amber-400 tracking-wide">
            SELECT YOUR FIGHTER
          </h1>
          <div className="text-xs text-slate-400 mt-1">
            12 combattants · Commandes officielles vérifiées · Combat dynamique en direct
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            onOpenSettings();
          }}
          className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#121829] border border-slate-700 hover:border-amber-400 text-slate-200 transition-colors whitespace-nowrap"
        >
          <SlidersHorizontal className="w-4 h-4 text-amber-400" />
          Réglages
        </button>
      </div>

      {/* SHELL PACK SELECTOR BAR (LINUX / WINDOWS / CISCO IOS / TURBO COMBINÉ) */}
      <div className="bg-[#101626] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
          <Zap className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Pack de commandes :</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {PACKS.map((pack) => {
            const meta = SHELL_PACK_META[pack];
            const isActive = settings.p1Shell === pack && settings.p2Shell === pack;
            return (
              <button
                key={pack}
                type="button"
                onClick={() => handleGlobalShell(pack)}
                className={`px-3 py-1.5 text-xs font-terminal font-bold border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-800 border-amber-400 text-amber-300'
                    : 'bg-[#0b0f1b] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                {meta.shortLabel}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.menuSelect();
              onUpdateSettings({
                ...settings,
                shellPack: 'linux',
                p1Shell: 'linux',
                p2Shell: 'windows',
              });
            }}
            className={`px-3 py-1.5 text-xs font-terminal font-bold border transition-colors whitespace-nowrap ${
              settings.p1Shell === 'linux' && settings.p2Shell === 'windows'
                ? 'bg-slate-800 border-sky-400 text-sky-300'
                : 'bg-[#0b0f1b] border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            1P LINUX vs 2P WIN
          </button>
        </div>
      </div>

      {/* MAIN 3-COLUMN SF2 SELECT LAYOUT (MATCHING REFERENCE SCREENSHOT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT: 1P SHOWCASE */}
        <div
          className={`lg:col-span-3 bg-[#101626] border p-4 flex flex-col justify-between transition-colors ${
            pickingSlot === 'p1' ? 'border-amber-400/80' : 'border-slate-800'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <button
                type="button"
                onClick={() => setPickingSlot('p1')}
                className="bg-red-700 px-3 py-1 font-arcade text-[10px] text-white"
              >
                1P: PLAYER 1
              </button>
              <span className="font-terminal text-[11px] text-amber-300">
                {SHELL_PACK_META[settings.p1Shell].shortLabel}
              </span>
            </div>

            <div className="bg-[#090d16] border border-slate-800 px-2.5 py-1.5 font-terminal text-[11px] text-emerald-400 mb-3 truncate">
              {SHELL_PACK_META[settings.p1Shell].prompt} {p1.selectCmd}
            </div>

            <div className="font-arcade text-xs text-amber-300">{p1.fullName}</div>
            <div className="text-[11px] font-terminal text-slate-400 mt-1">
              STYLE: {p1.style} · SPÉCIAL: {p1.specialName}
            </div>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">{p1.passiveDesc}</p>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 space-y-1.5">
            {renderStatBar('ATK', p1.stats.attack, p1.accentColor)}
            {renderStatBar('DEF', p1.stats.defense, '#38bdf8')}
            {renderStatBar('SPD', p1.stats.speed, '#4ade80')}
            {renderStatBar('SPE', p1.stats.special, '#c084fc')}
          </div>
        </div>

        {/* CENTER: GRANDE PHOTO DU COMBATTANT + FLÈCHES POUR CHANGER (pas de grille, pas de portrait en double) */}
        <div className="lg:col-span-6 bg-[#101626] border border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex justify-center mb-2">
            <img src={SCREEN_IMAGES.logoRetro} alt="KERNEL KOMBAT II" className="h-12 w-auto" style={{ imageRendering: 'pixelated' }} />
          </div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-slate-400">
              Flèches pour changer de combattant :{' '}
              <strong className={pickingSlot === 'p1' ? 'text-amber-300' : 'text-sky-300'}>
                {mode === 'bonus_rack' || pickingSlot === 'p1' ? 'JOUEUR 1 (1P)' : 'ADVERSAIRE (2P)'}
              </strong>
            </span>
            {mode !== 'bonus_rack' && (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPickingSlot('p1')}
                  className={`px-2.5 py-1 text-[11px] font-terminal border ${
                    pickingSlot === 'p1'
                      ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  Choisir 1P
                </button>
                <button
                  type="button"
                  onClick={() => setPickingSlot('p2')}
                  className={`px-2.5 py-1 text-[11px] font-terminal border ${
                    pickingSlot === 'p2'
                      ? 'bg-sky-400 text-slate-950 border-sky-300 font-bold'
                      : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}
                >
                  Choisir 2P
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Combattant précédent"
              className="shrink-0 w-11 h-11 flex items-center justify-center bg-[#0a0f1d] border-2 border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="relative bg-[#090d16] border-2 border-amber-400/70 px-4 py-3 flex flex-col items-center">
              <AnimatedFighterShowcase fighterId={current.id} flipX={pickingSlot === 'p2' && mode !== 'bonus_rack'} size={190} />
              <div className="mt-2 font-arcade text-[10px] text-slate-100 text-center">
                {current.name}
                {current.isBoss && <span className="ml-2 bg-red-600 text-white text-[8px] px-1.5 py-0.5">BOSS</span>}
              </div>
              <div className="font-terminal text-[10px] text-slate-500 mt-0.5">
                {currentIdx + 1} / {FIGHTERS.length}
              </div>
            </div>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Combattant suivant"
              className="shrink-0 w-11 h-11 flex items-center justify-center bg-[#0a0f1d] border-2 border-slate-700 hover:border-amber-400 text-slate-200 hover:text-amber-300 transition-colors cursor-pointer"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* RIGHT: 2P / BOSS / BONUS RACK SHOWCASE */}
        <div
          className={`lg:col-span-3 bg-[#101626] border p-4 flex flex-col justify-between transition-colors ${
            pickingSlot === 'p2' && mode !== 'bonus_rack' ? 'border-sky-400/80' : 'border-slate-800'
          }`}
        >
          {mode === 'bonus_rack' ? (
            <div>
              <div className="bg-blue-700 px-3 py-1 font-arcade text-[10px] text-white inline-block mb-3">
                CIBLE BONUS
              </div>
              <div className="flex justify-center py-4 bg-[#090d16] border border-slate-800 mb-3">
                <FighterPortrait fighterId="windows_rack" size={120} isBsod />
              </div>
              <div className="font-arcade text-xs text-sky-300">RACK WINDOWS 42U</div>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                Clin d'œil au stage voiture de Street Fighter II : réduisez le rack Windows Server à 0 PV en 45 secondes ! Fissures, fumée, BSOD clignotant et explosion de disques !
              </p>
            </div>
          ) : (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => setPickingSlot('p2')}
                    className="bg-blue-700 px-3 py-1 font-arcade text-[10px] text-white"
                  >
                    {mode === 'versus' ? '2P: PLAYER 2' : '2P: CPU'}
                  </button>
                  <span className="font-terminal text-[11px] text-sky-300">
                    {SHELL_PACK_META[settings.p2Shell].shortLabel}
                  </span>
                </div>

                <div className="bg-[#090d16] border border-slate-800 px-2.5 py-1.5 font-terminal text-[11px] text-sky-400 mb-3 truncate">
                  {SHELL_PACK_META[settings.p2Shell].prompt} {p2.selectCmd}
                </div>

                <div className="font-arcade text-xs text-sky-300">{p2.fullName}</div>
                <div className="text-[11px] font-terminal text-slate-400 mt-1">
                  STYLE: {p2.style} · SPÉCIAL: {p2.specialName}
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">{p2.passiveDesc}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800 space-y-1.5">
                {renderStatBar('ATK', p2.stats.attack, p2.accentColor)}
                {renderStatBar('DEF', p2.stats.defense, '#38bdf8')}
                {renderStatBar('SPD', p2.stats.speed, '#4ade80')}
                {renderStatBar('SPE', p2.stats.special, '#c084fc')}
              </div>
            </>
          )}
        </div>
      </div>

      {/* STAGE SELECTOR & PRIMARY START CTA */}
      <div className="bg-[#101626] border border-slate-800 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-arcade text-xs text-slate-200">
            CHOIX DE L'ARÈNE (PARALLAX MULTI-PLANS & FOULE ANIMÉE)
          </div>
          <span className="text-xs text-slate-400">
            Vitesse {settings.gameSpeed}x · Overheat {settings.maxChain === 99 ? 'Off' : `${settings.maxChain} coups`} · {settings.baseHp} HP
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {STAGES.map((st) => {
            const active = stageId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.menuMove();
                  onSelectStage(st.id);
                  if (st.isBonus) onSelectMode('bonus_rack');
                  else if (mode === 'bonus_rack') onSelectMode('arcade');
                }}
                className={`text-left border-2 p-2 bg-[#0a0f1d] transition-colors ${
                  active ? 'border-amber-400' : 'border-slate-800 hover:border-slate-600'
                }`}
              >
                <StagePreview stageId={st.id} className="mb-2 border border-slate-800" />
                <div className="font-arcade text-[9px] text-amber-300 truncate">{st.name}</div>
                <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{st.description}</div>
              </button>
            );
          })}
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.menuSelect();
              onStartMatch();
            }}
            className="flex items-center gap-3 px-8 py-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-arcade text-xs sm:text-sm tracking-wide transition-transform active:scale-95 cursor-pointer"
          >
            <Swords className="w-5 h-5" />
            LANCER LE COMBAT
          </button>
        </div>
      </div>
    </div>
  );
}
