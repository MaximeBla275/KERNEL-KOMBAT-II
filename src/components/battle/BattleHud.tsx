// HUD de l'arène : barre du haut, barres de vie, chrono, terminaux, canvas 16-bit.
import React from 'react';
import { Pause, Play, RotateCcw, Shield, SlidersHorizontal, Users } from 'lucide-react';
import { SHELL_PACK_META } from '../../shared/combat/commands/multiOsCommands';
import { CANVAS_H, CANVAS_W } from '../../engine/pixelArtRenderer';
import type { FighterId, FighterProfile, GameMode, GameSettings, ParsedCommandResult, StageProfile } from '../../types/game';
import { FighterPortrait } from '../FighterPortrait';
import { HealthBar } from './HealthBar';
import { HudSuperBar, HudDigits, HudAnnonce } from './HudSprites';
import type { BattleSim } from './sim';
import { TokenStrip } from './BattleTerminals';
import type { HudSnapshot } from './sim';
import { FREE_RACK_LABELS, type RackLabels } from './rackLabels';

export interface BattleHudProps {
  p1Id: FighterId;
  p2Id: FighterId;
  /** Pseudo du profil local (démo solo), prioritaire sur le nom du perso. */
  p1Name?: string;
  p2Name?: string;
  p1Profile: FighterProfile;
  p2Profile: FighterProfile;
  stageProfile: StageProfile;
  mode: GameMode;
  settings: GameSettings;
  isBonusRack: boolean;
  hud: HudSnapshot;
  paused: boolean;
  setPaused: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenSettings: () => void;
  onExitToSelect: () => void;
  exitLabel?: string;
  /** Mention FINAL BOSS ; par défaut, celle du perso adverse. */
  finalBoss?: boolean;
  rackLabels?: RackLabels;
  /** Rack Linux : le portrait Windows est masqué. */
  linuxRack?: boolean;
  callTagAssist: (side: 'p1' | 'p2') => void;
  p1AssistReady: boolean;
  p1Partner: FighterProfile;
  p1HpPct: number;
  p1TrailPct: number;
  p2HpPct: number;
  p2TrailPct: number;
  p1OverheatLeft: number;
  p2OverheatLeft: number;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  simRef?: React.RefObject<BattleSim | null>;
  p1InputRef: React.RefObject<HTMLInputElement | null>;
  p2InputRef: React.RefObject<HTMLInputElement | null>;
  p1Input: string;
  p2Input: string;
  p1Error: string | null;
  p2Error: string | null;
  p1Preview: ParsedCommandResult | null;
  p2Preview: ParsedCommandResult | null;
  handleP1Change: (val: string) => void;
  handleP1Submit: (e: React.FormEvent) => void;
  handleP1KeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  handleP2Change: (val: string) => void;
  handleP2Submit: (e: React.FormEvent) => void;
}

export function BattleHud(props: BattleHudProps) {
  const {
    p1Id, p2Id, p1Name, p2Name, p1Profile, p2Profile, stageProfile, mode, settings, isBonusRack, hud, paused,
    setPaused, onOpenSettings, onExitToSelect, exitLabel, callTagAssist, p1AssistReady, p1Partner,
    p1HpPct, p1TrailPct, p2HpPct, p2TrailPct, p1OverheatLeft, p2OverheatLeft, canvasRef, simRef,
    p1InputRef, p2InputRef, p1Input, p2Input, p1Error, p2Error, p1Preview, p2Preview,
    handleP1Change, handleP1Submit, handleP1KeyDown, handleP2Change, handleP2Submit,
    finalBoss = Boolean(p2Profile.isBoss), rackLabels: rack = FREE_RACK_LABELS, linuxRack = false,
  } = props;

  // Lot HUD 16/12 : annonces image (annonces_*) suivant le banner du sim
  const [banner, setBanner] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!simRef) return;
    const iv = window.setInterval(() => {
      const b = simRef.current?.bannerText ?? null;
      setBanner((prev) => (prev === b ? prev : b));
    }, 120);
    return () => window.clearInterval(iv);
  }, [simRef]);

  const p1DisplayName = p1Name ?? p1Profile.name;
  const p2DisplayName = p2Name ?? p2Profile.name;
  const strip = (preview: ParsedCommandResult | null, err: string | null) => (
    <TokenStrip preview={preview} err={err} />
  );
  return (

    <div className="w-full max-w-[1360px] mx-auto px-3 sm:px-4 py-3 space-y-3">
      {/* TOP UTILITY BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs border-b border-slate-800/80 pb-2">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExitToSelect}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#121829] border border-slate-700 hover:border-amber-400 text-slate-200 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {exitLabel ?? 'Personnages'}
          </button>
          <span className="font-arcade text-[10px] text-amber-300 hidden sm:inline">
            STAGE: {isBonusRack && props.rackLabels ? rack.name : stageProfile.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => callTagAssist('p1')}
            disabled={!p1AssistReady}
            className={`flex items-center gap-1.5 px-3 py-1.5 font-terminal text-xs border transition-colors ${
              p1AssistReady
                ? 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-500/30'
                : 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {p1AssistReady
              ? `F1 Assist: ${p1Partner.name}`
              : `Assist ${Math.ceil((hud.p1.assistCooldownUntil - hud.nowMs) / 1000)}s`}
          </button>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#121829] border border-slate-700 hover:border-slate-500 text-slate-200"
          >
            {paused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
            {paused ? 'Reprendre' : 'Pause'}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#121829] border border-slate-700 hover:border-amber-400 text-slate-200"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            Réglages
          </button>
        </div>
      </div>

      {/* STREET FIGHTER II DYNAMIC HEALTH HUD + TERMINALS DIRECTLY BENEATH EACH HEALTH BAR */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 sm:gap-3 items-start bg-[#0f1526] border border-slate-800 p-3">
        {/* PLAYER 1 HUD */}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="hidden sm:block border-2 border-amber-400 bg-slate-950 shrink-0">
              <FighterPortrait fighterId={p1Id} size={52} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-arcade text-[11px] text-amber-300 truncate">{p1DisplayName}</span>
                  <span className="hidden md:inline font-terminal text-[11px] text-slate-400">
                    {hud.p1.score.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[0, 1].map((r) => (
                    <span
                      key={r}
                      className={`hidden md:inline-block w-3 h-3 border ${
                        hud.p1.roundsWon > r ? 'bg-amber-400 border-amber-200' : 'bg-slate-900 border-slate-600'
                      }`}
                    />
                  ))}
                  <span className="font-terminal text-xs font-bold text-slate-200 ml-1">
                    {hud.p1.hp}/{hud.p1.maxHp}
                  </span>
                </div>
              </div>

              {/* HEALTH BAR P1 */}
              <div
                className={`relative transition-transform ${
                  hud.p1HitFlash ? 'scale-[1.01]' : hud.p1HealFlash ? 'brightness-125' : ''
                }`}
              >
                <HealthBar hp={hud.p1.hp} maxHp={hud.p1.maxHp} pct={p1HpPct} trailPct={p1TrailPct} side="left" hit={hud.p1HitFlash} />
                {hud.p1.shieldCharges > 0 && (
                  <div className="absolute inset-0 border-2 border-purple-400/80 bg-purple-400/15 pointer-events-none" />
                )}
              </div>

              {/* Super Gauge + Chain Overheat Status */}
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-1.5 text-[10px] font-terminal">
                <div className="flex items-center gap-1.5 flex-1">
                  <span className={hud.p1.superMeter >= 100 ? 'text-amber-300 font-bold' : 'text-sky-400'}>
                    SUPER {hud.p1.superMeter}%
                  </span>
                  <div className="flex-1 h-[14px] max-w-[110px]">
                    <HudSuperBar pct={hud.p1.superMeter} width={220} height={40} />
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {hud.p1.shieldCharges > 0 && (
                    <span className="text-purple-300 flex items-center gap-1">
                      <Shield className="w-3 h-3" /> -30% ({hud.p1.shieldCharges})
                    </span>
                  )}
                  <span
                    className={
                      p1OverheatLeft > 0
                        ? 'text-red-400 font-bold'
                        : hud.p1.chainCount > 0
                          ? 'text-amber-300'
                          : 'text-slate-400'
                    }
                  >
                    {settings.maxChain === 99
                      ? 'CHAIN: ∞'
                      : p1OverheatLeft > 0
                        ? `OVERHEAT ${(p1OverheatLeft / 1000).toFixed(1)}s`
                        : `CHAIN: ${hud.p1.chainCount}/${settings.maxChain}`}
                  </span>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* CENTER: SF2 GOLDEN TIMER & ROUND */}
        <div className="flex w-12 flex-col items-center justify-center gap-1 py-1 text-center sm:w-24">
          <div className="leading-none tabular-nums flex w-full items-center justify-center min-h-[32px] sm:min-h-[44px]">
            {settings.roundTimeSec === 0 && !isBonusRack ? (
              <span className="font-arcade text-2xl sm:text-3xl text-amber-400">∞</span>
            ) : (
              <HudDigits value={String(Math.min(99, hud.timer)).padStart(2, '0')} red={hud.timer < 10 && settings.roundTimeSec !== 0} height={44} />
            )}
          </div>
          <div className="font-arcade text-[10px] text-slate-300">
            {isBonusRack ? rack.timer : `ROUND ${hud.round}`}
          </div>
          <div className="text-[10px] font-terminal text-slate-400 text-center">
            {SHELL_PACK_META[settings.p1Shell].shortLabel} · {settings.gameSpeed}x
          </div>
        </div>

        {/* PLAYER 2 / CPU / WINDOWS RACK HUD */}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-row-reverse">
            <div className={`hidden ${linuxRack ? '' : 'sm:block'} border-2 border-sky-400 bg-slate-950 shrink-0`}>
              <FighterPortrait
                fighterId={isBonusRack ? 'windows_rack' : p2Id}
                size={52}
                flipX={!isBonusRack}
                isBsod={isBonusRack && hud.rackHp <= hud.rackMaxHp * 0.55}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-terminal text-xs font-bold text-slate-200 mr-1">
                    {isBonusRack ? `${hud.rackHp}/${hud.rackMaxHp}` : `${hud.p2.hp}/${hud.p2.maxHp}`}
                  </span>
                  {!isBonusRack &&
                    [0, 1].map((r) => (
                      <span
                        key={r}
                        className={`hidden md:inline-block w-3 h-3 border ${
                          hud.p2.roundsWon > r ? 'bg-sky-400 border-sky-200' : 'bg-slate-900 border-slate-600'
                        }`}
                      />
                    ))}
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  {finalBoss && !isBonusRack && (
                    <span className="font-arcade text-[8px] text-red-400">FINAL BOSS</span>
                  )}
                  <span className="font-arcade text-[11px] text-sky-300 truncate">
                    {isBonusRack ? rack.name : p2DisplayName}
                  </span>
                </div>
              </div>

              {/* HEALTH BAR P2 */}
              <div className={`relative transition-transform ${hud.p2HitFlash ? 'scale-[1.01]' : hud.p2HealFlash ? 'brightness-125' : ''}`}>
                <HealthBar hp={isBonusRack ? hud.rackHp : hud.p2.hp} maxHp={isBonusRack ? hud.rackMaxHp : hud.p2.maxHp}
                  pct={p2HpPct} trailPct={p2TrailPct} side="right" hit={hud.p2HitFlash} rack={isBonusRack} />
                {!isBonusRack && hud.p2.shieldCharges > 0 && (
                  <div className="absolute inset-0 border-2 border-purple-400/80 bg-purple-400/15 pointer-events-none" />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mt-1.5 text-[10px] font-terminal">
                <span
                  className={
                    p2OverheatLeft > 0
                      ? 'text-red-400 font-bold'
                      : hud.p2.chainCount > 0
                        ? 'text-sky-300'
                        : 'text-slate-400'
                  }
                >
                  {isBonusRack
                    ? hud.rackHp <= hud.rackMaxHp * 0.55
                      ? rack.stateBroken
                      : rack.stateOk
                    : settings.maxChain === 99
                      ? 'CHAIN: ∞'
                      : p2OverheatLeft > 0
                        ? `OVERHEAT ${(p2OverheatLeft / 1000).toFixed(1)}s`
                        : `CHAIN: ${hud.p2.chainCount}/${settings.maxChain}`}
                </span>
                {!isBonusRack && (
                  <span className="text-sky-400">
                    SUPER {hud.p2.superMeter}%
                  </span>
                )}
              </div>
            </div>
          </div>

        </div>

        <div className="col-span-3 grid min-w-0 gap-2 md:grid-cols-2">
          {/* P1 TERMINAL DIRECTLY BENEATH HEALTH BAR */}
          <form
            onSubmit={handleP1Submit}
            className="min-w-0 bg-[#080c15] border p-2"
            style={{ borderColor: `${p1Profile.accentColor}99` }}
          >
            <div
              className="flex items-center gap-1.5 mb-1.5 pb-1 border-b"
              style={{ borderColor: `${p1Profile.accentColor}33` }}
            >
              <span className="inline-block w-2 h-2 shrink-0" style={{ backgroundColor: p1Profile.accentColor }} />
              <span className="font-arcade text-[9px] tracking-wider" style={{ color: p1Profile.accentColor }}>
                {p1DisplayName} · TERMINAL 1P
              </span>
            </div>
            {p1OverheatLeft > 0 && (
              <div className="mb-1.5">
                <div className="h-1.5 w-full bg-red-950 overflow-hidden">
                  <div
                    className="h-full bg-red-500 transition-all duration-75"
                    style={{ width: `${(p1OverheatLeft / Math.max(1, hud.p1.overheatDuration)) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className="font-terminal text-xs font-bold shrink-0" style={{ color: p1Profile.accentColor }}>
                {p1DisplayName}
              </span>
              <span
                className="font-terminal text-xs font-bold shrink-0"
                style={{ color: SHELL_PACK_META[settings.p1Shell].color }}
              >
                {SHELL_PACK_META[settings.p1Shell].prompt}
              </span>
              <input
                ref={p1InputRef}
                type="text"
                value={p1Input}
                onChange={(e) => handleP1Change(e.target.value)}
                onKeyDown={handleP1KeyDown}
                disabled={paused || p1OverheatLeft > 0}
                placeholder={
                  p1OverheatLeft > 0
                    ? 'Surchauffe CPU... refroidissement...'
                    : settings.p1Shell === 'windows' || settings.p1Shell === 'windows_turbo'
                      ? 'ex: taskkill /F /IM explorer.exe'
                      : 'ex: grep -rn "ERR" /var/log | awk \'{print $1}\''
                }
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 bg-transparent text-xs sm:text-sm font-terminal text-slate-100 placeholder:text-slate-600 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={paused || p1OverheatLeft > 0 || !p1Input.trim()}
                className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-arcade text-[9px] shrink-0 transition-colors"
              >
                EXEC
              </button>
            </div>
            {strip(p1Preview, p1Error)}
          </form>
          {/* P2 / CPU / RACK TERMINAL DIRECTLY BENEATH HEALTH BAR */}
          <form
            onSubmit={handleP2Submit}
            className="min-w-0 bg-[#080c15] border p-2"
            style={{ borderColor: isBonusRack ? '#60a5fa99' : `${p2Profile.accentColor}99` }}
          >
            <div
              className="flex items-center gap-1.5 mb-1.5 pb-1 border-b"
              style={{ borderColor: isBonusRack ? '#60a5fa33' : `${p2Profile.accentColor}33` }}
            >
              <span
                className="inline-block w-2 h-2 shrink-0"
                style={{ backgroundColor: isBonusRack ? '#60a5fa' : p2Profile.accentColor }}
              />
              <span
                className="font-arcade text-[9px] tracking-wider"
                style={{ color: isBonusRack ? '#60a5fa' : p2Profile.accentColor }}
              >
                {isBonusRack ? rack.terminal : `${p2DisplayName} · ${mode === 'versus' ? 'TERMINAL 2P' : 'TERMINAL CPU'}`}
              </span>
            </div>
            {p2OverheatLeft > 0 && !isBonusRack && (
              <div className="mb-1.5">
                <div className="h-1.5 w-full bg-red-950 overflow-hidden">
                  <div
                    className="h-full bg-red-500 transition-all duration-75"
                    style={{ width: `${(p2OverheatLeft / Math.max(1, hud.p2.overheatDuration)) * 100}%` }}
                  />
                </div>
              </div>
            )}
            <div className="flex items-center gap-2">
              {/* Nom long (Linus « Kernel Panic ») : coupé sur téléphone pour laisser la place à la commande. */}
              <span
                className="font-terminal text-xs font-bold shrink-0 max-w-[5.5rem] truncate sm:max-w-none"
                style={{ color: isBonusRack ? '#60a5fa' : p2Profile.accentColor }}
              >
                {isBonusRack ? rack.host : p2DisplayName}
              </span>
              <span
                className="font-terminal text-xs font-bold shrink-0"
                style={{ color: isBonusRack ? '#60a5fa' : SHELL_PACK_META[settings.p2Shell].color }}
              >
                {isBonusRack ? rack.prompt : SHELL_PACK_META[settings.p2Shell].prompt}
              </span>
              {isBonusRack ? (
                <div className="flex-1 text-xs font-terminal text-sky-300 truncate">
                  {hud.rackHp <= 0
                    ? rack.logDown
                    : hud.rackHp <= hud.rackMaxHp * 0.55
                      ? rack.logBroken
                      : rack.logOk}
                </div>
              ) : mode === 'versus' ? (
                <>
                  <input
                    ref={p2InputRef}
                    type="text"
                    value={p2Input}
                    onChange={(e) => handleP2Change(e.target.value)}
                    disabled={paused || p2OverheatLeft > 0}
                    placeholder="Tab pour jouer 2P..."
                    autoComplete="off"
                    spellCheck={false}
                    className="min-w-0 flex-1 bg-transparent text-xs sm:text-sm font-terminal text-slate-100 placeholder:text-slate-600 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={paused || p2OverheatLeft > 0 || !p2Input.trim()}
                    className="px-2.5 py-1 bg-sky-400 hover:bg-sky-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-arcade text-[9px] shrink-0"
                  >
                    EXEC
                  </button>
                </>
              ) : (
                <div className="flex-1 text-xs sm:text-sm font-terminal text-sky-300 truncate">
                  {p2Input ? (
                    <>
                      {p2Input}
                      <span className="inline-block w-2 h-3.5 bg-sky-400 ml-0.5 align-middle animate-pulse" />
                    </>
                  ) : (
                    <span className="text-slate-500">
                      {p2OverheatLeft > 0 ? 'CPU en refroidissement...' : 'IA en préparation...'}
                    </span>
                  )}
                </div>
              )}
            </div>
            {mode === 'versus' ? (
              strip(p2Preview, p2Error)
            ) : (
              <div className="mt-1.5 text-[11px] font-terminal text-slate-500 truncate">
                {isBonusRack
                  ? 'Enchaînez vos commandes officielles pour briser le châssis !'
                  : `IA ${settings.difficulty.toUpperCase()} (${SHELL_PACK_META[settings.p2Shell].shortLabel}) — frappe en direct`}
              </div>
            )}
          </form>
        </div>
      </div>

      {/* MAIN 16-BIT PIXEL ART BATTLE CANVAS WITH MULTI-LAYER PARALLAX & CROWD */}
      <div className="relative bg-black border-2 border-slate-700 overflow-hidden shadow-2xl">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          className="pixel-canvas block w-full h-auto aspect-[2/1]"
        />
        {banner && (() => {
          let sheet: 'annonces_round' | 'annonces_combat' | 'annonces_match' | null = null;
          let tag = '';
          const m = /^ROUND (\d+)/.exec(banner);
          if (m) {
            sheet = 'annonces_round';
            tag = Number(m[1]) >= 3 ? 'final' : `round${Math.min(2, Number(m[1]))}`;
          } else if (banner === 'FIGHT!') {
            sheet = 'annonces_round';
            tag = 'fight';
          } else if (/K\.?\s?O/i.test(banner)) {
            sheet = 'annonces_combat';
            tag = 'ko';
          } else if (/TIME/i.test(banner)) {
            sheet = 'annonces_combat';
            tag = 'time_over';
          } else if (/DETRUIT|RACK DOWN|VICTOIRE|GAGN/i.test(banner)) {
            sheet = 'annonces_match';
            tag = 'you_win';
          }
          if (!sheet) return null;
          return (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
              <HudAnnonce sheet={sheet} tag={tag} width={Math.round(CANVAS_W * 0.9)} height={Math.round(CANVAS_H * 0.9)} />
            </div>
          );
        })()}
        {settings.crtScanlines && (
          <div className="crt-scanlines absolute inset-0 pointer-events-none" />
        )}
        {paused && (
          <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-4">
            <div className="font-arcade text-xl text-amber-400">PAUSE</div>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-6 py-3 bg-amber-400 text-slate-950 font-arcade text-xs"
            >
              REPRENDRE
            </button>
          </div>
        )}
      </div>
    </div>

  );
}
