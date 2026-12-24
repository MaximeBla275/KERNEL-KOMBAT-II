// KERNEL KOMBAT II — Arène de combat (orchestrateur).
// Toute la logique de combat est dans src/shared/combat/rules.ts (via useBattleLoop),
// identique au serveur. Ce composant ne gère que les entrées clavier et le routage.
import React from 'react';
import { getFighterById } from '../data/fightersAndStages';
import { previewCommand } from '../shared/combat/commandParser';
import { soundEngine } from '../engine/soundEngine';
import type { FighterId, GameMode, GameSettings, StageId } from '../types/game';
import { useBattleLoop } from './battle/useBattleLoop';
import { BattleHud } from './battle/BattleHud';
import { t } from '../shared/content/i18n';
import type { ArcadeBattleOptions, ArcadeBattleSummary } from './battle/arcadeOptions';
import { arcadeRackLabels } from './battle/rackLabels';

export interface MatchSummaryData {
  winner: 'p1' | 'p2' | 'draw';
  p1Id: FighterId;
  p2Id: FighterId;
  isBonusRack: boolean;
  rackDestroyed: boolean;
  rackTimeSec: number | null;
  p1Rounds: number;
  p2Rounds: number;
  p1Score: number;
  p1Damage: number;
  p1Commands: number;
  highestHit: number;
  /** Relevé du combat, présent seulement dans le parcours du mode Arcade. */
  arcade?: ArcadeBattleSummary;
}

interface BattleArenaProps {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  mode: GameMode;
  settings: GameSettings;
  /** Pseudo du profil local (démo solo) affiché à la place du nom du perso. */
  p1Name?: string;
  /** Nom de la créature en Expédition, distinct du modèle de combat réutilisé. */
  p2Name?: string;
  opponentSkin?: string;
  onOpenSettings: () => void;
  onExitToSelect: () => void;
  expedition?: { initialHp: number; onHealth: (hp: number) => void };
  /** Parcours du mode Arcade ; l'objet doit rester le même pendant tout le combat. */
  arcade?: ArcadeBattleOptions;
  onMatchEnd: (summary: MatchSummaryData) => void;
}

export function BattleArena({
  p1Id,
  p2Id,
  stageId,
  mode,
  settings,
  p1Name,
  p2Name,
  opponentSkin,
  onOpenSettings,
  onExitToSelect,
  onMatchEnd,
  expedition,
  arcade,
}: BattleArenaProps) {
  const loop = useBattleLoop({ p1Id, p2Id, stageId, mode, settings, onMatchEnd, expedition, opponentSkin, arcade });
  const {
    simRef, hud, paused, setPaused,
    p1InputRef, p2InputRef,
    p1Input, setP1Input, p2Input, setP2Input,
    p1History, setP1History, p1HistIdx, setP1HistIdx,
    p1Error, setP1Error, p2Error, setP2Error,
    p1TypeStartRef, p1UsedGrimoireRef, p2TypeStartRef,
    executeCommand, applyTypingFor, callTagAssist,
  } = loop;

  const handleP1Change = (val: string) => {
    soundEngine.unlock();
    if (!p1TypeStartRef.current && val.length > 0) {
      p1TypeStartRef.current = Date.now();
      p1UsedGrimoireRef.current = false;
    }
    if (val.length === 0) p1TypeStartRef.current = null;
    setP1Input(val);
    setP1Error(null);
    soundEngine.keyClick();

    const sim = simRef.current;
    const prev = previewCommand(val, p1Id, settings.p1Shell);
    sim.p1.isTyping = val.trim().length > 0;
    sim.p1.typingCharge = prev?.valid ? Math.min(1, prev.totalTokens / 70) : Math.min(0.4, val.length / 25);
    if (prev?.valid) sim.p1.typingDomain = prev.domain;
    applyTypingFor('p1', val);
  };

  const handleP1Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!p1Input.trim()) return;
    const duration = p1TypeStartRef.current ? Date.now() - p1TypeStartRef.current : undefined;
    const cmd = p1Input;
    setP1History((prev) => [cmd, ...prev.filter((c) => c !== cmd)].slice(0, 30));
    setP1HistIdx(-1);
    setP1Input('');
    p1TypeStartRef.current = null;
    executeCommand('p1', cmd, p1UsedGrimoireRef.current, duration);
    p1UsedGrimoireRef.current = false;
  };

  const handleP1KeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && p1History.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(p1History.length - 1, p1HistIdx + 1);
      setP1HistIdx(nextIdx);
      setP1Input(p1History[nextIdx]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const nextIdx = p1HistIdx - 1;
      setP1HistIdx(nextIdx);
      setP1Input(nextIdx < 0 ? '' : p1History[nextIdx]);
    }
  };

  const handleP2Change = (val: string) => {
    if (mode !== 'versus') return;
    if (!p2TypeStartRef.current && val.length > 0) p2TypeStartRef.current = Date.now();
    if (val.length === 0) p2TypeStartRef.current = null;
    setP2Input(val);
    setP2Error(null);
    soundEngine.keyClick();

    const sim = simRef.current;
    const prev = previewCommand(val, p2Id, settings.p2Shell);
    sim.p2.isTyping = val.trim().length > 0;
    sim.p2.typingCharge = prev?.valid ? Math.min(1, prev.totalTokens / 70) : 0.2;
    if (prev?.valid) sim.p2.typingDomain = prev.domain;
    applyTypingFor('p2', val);
  };

  const handleP2Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode !== 'versus' || !p2Input.trim()) return;
    const duration = p2TypeStartRef.current ? Date.now() - p2TypeStartRef.current : undefined;
    const cmd = p2Input;
    setP2Input('');
    p2TypeStartRef.current = null;
    executeCommand('p2', cmd, false, duration);
  };

  // Métriques HUD dérivées
  const p1OverheatLeft = Math.max(0, hud.p1.overheatUntil - hud.nowMs);
  const p2OverheatLeft = Math.max(0, hud.p2.overheatUntil - hud.nowMs);
  const p1AssistReady = hud.p1.assistCooldownUntil <= hud.nowMs;
  const p1Partner = getFighterById(hud.p1.assistId);
  const p1HpPct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p1TrailPct = Math.max(p1HpPct, Math.min(100, (hud.p1.displayHp / hud.p1.maxHp) * 100));
  const isBonusRack = mode === 'bonus_rack';
  const p2HpPct = isBonusRack
    ? Math.max(0, Math.min(100, (hud.rackHp / hud.rackMaxHp) * 100))
    : Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));
  const p2TrailPct = isBonusRack
    ? p2HpPct
    : Math.max(p2HpPct, Math.min(100, (hud.p2.displayHp / hud.p2.maxHp) * 100));

  return (
    <BattleHud
      p1Id={p1Id}
      p2Id={p2Id}
      p1Name={p1Name}
      p2Name={p2Name}
      p1Profile={loop.p1Profile}
      p2Profile={loop.p2Profile}
      stageProfile={loop.stageProfile}
      mode={mode}
      settings={settings}
      isBonusRack={isBonusRack}
      hud={hud}
      paused={paused}
      setPaused={setPaused}
      onOpenSettings={onOpenSettings}
      onExitToSelect={onExitToSelect}
      exitLabel={expedition ? 'Fuir le combat' : arcade ? t('arcade.fight.quit') : undefined}
      finalBoss={arcade?.kind === 'fight' ? arcade.finalBoss : undefined}
      rackLabels={arcade?.kind === 'rack' ? arcadeRackLabels(arcade.theme, arcade.seconds) : undefined}
      linuxRack={arcade?.kind === 'rack' && arcade.theme === 'linux'}
      callTagAssist={callTagAssist}
      p1AssistReady={p1AssistReady}
      p1Partner={p1Partner}
      p1HpPct={p1HpPct}
      p1TrailPct={p1TrailPct}
      p2HpPct={p2HpPct}
      p2TrailPct={p2TrailPct}
      p1OverheatLeft={p1OverheatLeft}
      p2OverheatLeft={p2OverheatLeft}
      canvasRef={loop.canvasRef}
      simRef={loop.simRef}
      p1InputRef={p1InputRef}
      p2InputRef={p2InputRef}
      p1Input={p1Input}
      p2Input={p2Input}
      p1Error={p1Error}
      p2Error={p2Error}
      p1Preview={loop.p1Preview}
      p2Preview={loop.p2Preview}
      handleP1Change={handleP1Change}
      handleP1Submit={handleP1Submit}
      handleP1KeyDown={handleP1KeyDown}
      handleP2Change={handleP2Change}
      handleP2Submit={handleP2Submit}
    />
  );
}
