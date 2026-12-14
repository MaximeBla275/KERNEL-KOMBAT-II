import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Pause, Play, RotateCcw, Search, Shield, SlidersHorizontal, Sparkles, Terminal, Users } from 'lucide-react';
import { getDefaultAssistFor, getFighterById, getStageById } from '../data/fightersAndStages';
import { DOMAIN_META } from '../data/linuxCommands';
import {
  ALL_COMMANDS,
  getCpuCommandPool,
  MULTI_OS_FEATURED_COMBOS,
  OS_BADGE_META,
  SHELL_PACK_META,
} from '../data/multiOsCommands';
import { getOfficialSource, parseCommand, previewCommand } from '../engine/commandParser';
import { CANVAS_H, CANVAS_W, getDomainColor, GROUND_Y, renderBattleScene } from '../engine/pixelArtRenderer';
import { soundEngine } from '../engine/soundEngine';
import {
  AssistSpriteVfx,
  CombatLogItem,
  CommandDomain,
  CommandOS,
  CommandToken,
  FighterCombatState,
  FighterId,
  FloatingTextVfx,
  GameMode,
  GameSettings,
  ParsedCommandResult,
  ParticleVfx,
  ProjectileVfx,
  ShellPack,
  StageId,
} from '../types/game';
import { FighterPortrait } from './FighterPortrait';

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
}

interface BattleArenaProps {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  mode: GameMode;
  settings: GameSettings;
  onOpenSettings: () => void;
  onExitToSelect: () => void;
  onMatchEnd: (summary: MatchSummaryData) => void;
}

const TOKEN_STYLE: Record<CommandToken['type'], string> = {
  bin: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/60',
  priv: 'text-amber-300 border-amber-500/50 bg-amber-950/60',
  flag: 'text-sky-300 border-sky-500/50 bg-sky-950/60',
  pipe: 'text-fuchsia-300 border-fuchsia-500/60 bg-fuchsia-950/60',
  target: 'text-cyan-300 border-cyan-500/50 bg-cyan-950/60',
  expr: 'text-yellow-200 border-yellow-500/50 bg-yellow-950/60',
  redir: 'text-orange-300 border-orange-500/50 bg-orange-950/60',
  arg: 'text-slate-300 border-slate-700 bg-slate-900/70',
  unknown: 'text-red-300 border-red-500/60 bg-red-950/60',
};

function createInitialFighterState(
  fighterId: FighterId,
  side: 'p1' | 'p2',
  baseHp: number,
  roundsWon = 0,
  score = 0
): FighterCombatState {
  const profile = getFighterById(fighterId);
  const hpBonus = fighterId === 'debian' ? 1.1 : fighterId === 'explorer' ? 1.15 : fighterId === 'gates' ? 1.12 : 1.0;
  const maxHp = Math.round(baseHp * hpBonus);
  return {
    fighterId,
    assistId: getDefaultAssistFor(fighterId),
    hp: maxHp,
    maxHp,
    displayHp: maxHp,
    superMeter: 0,
    assistCooldownUntil: 0,
    chainCount: 0,
    overheatUntil: 0,
    overheatDuration: 2800,
    shieldCharges: 0,
    pose: 'idle',
    poseUntil: 0,
    x: side === 'p1' ? 124 : 356,
    baseX: side === 'p1' ? 124 : 356,
    facing: side === 'p1' ? 1 : -1,
    isTyping: false,
    typingCharge: 0,
    typingDomain: profile.affinity,
    comboHits: 0,
    comboResetAt: 0,
    lastCommands: [],
    lastCommandOs: null,
    roundsWon,
    score,
    totalDamageDealt: 0,
    commandsExecuted: 0,
    maxStarsLanded: 0,
  };
}

export function BattleArena({
  p1Id,
  p2Id,
  stageId,
  mode,
  settings,
  onOpenSettings,
  onExitToSelect,
  onMatchEnd,
}: BattleArenaProps) {
  const isBonusRack = mode === 'bonus_rack';
  const p1Profile = getFighterById(p1Id);
  const p2Profile = getFighterById(p2Id);
  const stageProfile = getStageById(stageId);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const p1InputRef = useRef<HTMLInputElement | null>(null);
  const p2InputRef = useRef<HTMLInputElement | null>(null);

  // Terminal inputs & typing metrics
  const [p1Input, setP1Input] = useState('');
  const [p2Input, setP2Input] = useState('');
  const [p1History, setP1History] = useState<string[]>([]);
  const [p1HistIdx, setP1HistIdx] = useState(-1);
  const [p1Error, setP1Error] = useState<string | null>(null);
  const [p2Error, setP2Error] = useState<string | null>(null);
  const p1TypeStartRef = useRef<number | null>(null);
  const p1UsedGrimoireRef = useRef(false);
  const p1LastValidTokCountRef = useRef(0);
  const p2TypeStartRef = useRef<number | null>(null);
  const p2LastValidTokCountRef = useRef(0);

  // Pause & UI states
  const [paused, setPaused] = useState(false);
  const [grimoireOpen, setGrimoireOpen] = useState(true);
  const [grimoireSearch, setGrimoireSearch] = useState('');
  const [grimoireDomain, setGrimoireDomain] = useState<'all' | CommandDomain>('all');
  const [grimoireOs, setGrimoireOs] = useState<'all' | CommandOS>('all');
  const [combatLog, setCombatLog] = useState<CombatLogItem[]>([]);

  // HUD snapshot state synced at ~25Hz for crisp dynamic bars without starving 60fps canvas
  const [hud, setHud] = useState(() => ({
    round: 1,
    timer: isBonusRack ? 45 : settings.roundTimeSec === 0 ? 99 : settings.roundTimeSec,
    p1: createInitialFighterState(p1Id, 'p1', settings.baseHp),
    p2: createInitialFighterState(p2Id, 'p2', settings.baseHp),
    rackHp: 240,
    rackMaxHp: 240,
    nowMs: Date.now(),
    p1HitFlash: false,
    p2HitFlash: false,
    p1HealFlash: false,
    p2HealFlash: false,
  }));

  // Mutable 60fps simulation state in ref
  const simRef = useRef({
    round: 1,
    phase: 'INTRO' as 'INTRO' | 'FIGHT' | 'ROUND_END' | 'MATCH_DONE',
    phaseTimer: 1.5,
    roundTimeLeft: isBonusRack ? 45 : settings.roundTimeSec === 0 ? 9999 : settings.roundTimeSec,
    rackStartTime: 0,
    p1: createInitialFighterState(p1Id, 'p1', settings.baseHp),
    p2: createInitialFighterState(p2Id, 'p2', settings.baseHp),
    rackHp: 240,
    rackMaxHp: 240,
    rackHitFlash: 0,
    rackShake: 0,
    rackBsodTriggered: false,
    projectiles: [] as ProjectileVfx[],
    particles: [] as ParticleVfx[],
    floatingTexts: [] as FloatingTextVfx[],
    assists: [] as AssistSpriteVfx[],
    nextId: 1,
    time: 0,
    camX: 0,
    hitstop: 0,
    screenShake: 0,
    superFlashTimer: 0,
    superFlashOwner: null as 'p1' | 'p2' | null,
    superFlashLabel: '',
    crowdCheerTimer: 0,
    bannerText: (isBonusRack ? 'BONUS STAGE!' : 'ROUND 1') as string | null,
    bannerSubtext: (isBonusRack
      ? 'DETRUISEZ LE RACK WINDOWS EN 45S!'
      : 'PREPAREZ VOS TERMINAUX...') as string | null,
    highestHit: 0,
    totalP1Damage: 0,
    totalP1Commands: 0,
    p1HitFlashUntil: 0,
    p2HitFlashUntil: 0,
    p1HealFlashUntil: 0,
    p2HealFlashUntil: 0,
    // CPU typing AI state
    cpuTargetCmd: '',
    cpuTypedLen: 0,
    cpuNextCharAt: 0,
    cpuCooldownUntil: 0,
  });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // Live previews for P1 & P2 terminals
  const p1Preview = useMemo(
    () => previewCommand(p1Input, p1Id, settings.p1Shell),
    [p1Input, p1Id, settings.p1Shell]
  );
  const p2Preview = useMemo(
    () => (mode === 'versus' ? previewCommand(p2Input, p2Id, settings.p2Shell) : null),
    [p2Input, p2Id, settings.p2Shell, mode]
  );

  // Start proper arcade battle music
  useEffect(() => {
    soundEngine.unlock();
    if (p2Id === 'gates' && !isBonusRack) {
      soundEngine.setMusicTrack('boss');
    } else if (
      settings.p1Shell === 'linux_turbo' ||
      settings.p1Shell === 'windows_turbo' ||
      settings.gameSpeed >= 1.25
    ) {
      soundEngine.setMusicTrack('turbo_battle');
    } else {
      soundEngine.setMusicTrack('battle');
    }
    soundEngine.roundStart();
    // Auto-focus P1 terminal so player can type immediately!
    const t = window.setTimeout(() => p1InputRef.current?.focus(), 120);
    return () => window.clearTimeout(t);
  }, [p2Id, isBonusRack, settings.p1Shell, settings.gameSpeed]);

  const pushLog = useCallback((item: Omit<CombatLogItem, 'id'>) => {
    setCombatLog((prev) => [{ ...item, id: Date.now() + Math.random() }, ...prev].slice(0, 14));
  }, []);

  const spawnHitParticles = useCallback(
    (x: number, y: number, color: string, count: number, isHeavy: boolean) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (isHeavy ? 85 : 48) + Math.random() * 110;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 24,
          size: isHeavy ? 3 + Math.random() * 3 : 2 + Math.random() * 2,
          color: i % 3 === 0 ? '#ffffff' : color,
          life: 0.28 + Math.random() * 0.25,
          maxLife: 0.55,
          gravity: 160,
          shape: i % 5 === 0 ? 'slash' : 'pixel',
        });
      }
      if (isHeavy) {
        sim.particles.push({
          x,
          y,
          vx: 0,
          vy: 0,
          size: 16,
          color,
          life: 0.22,
          maxLife: 0.22,
          shape: 'ring',
        });
      }
    },
    []
  );

  const spawnFloatingText = useCallback(
    (x: number, y: number, text: string, color: string, scale = 1, subtext?: string) => {
      const sim = simRef.current;
      sim.floatingTexts.push({
        id: sim.nextId++,
        x,
        y,
        text,
        subtext,
        color,
        age: 0,
        maxAge: 1.15,
        scale,
      });
    },
    []
  );

  const applyDamageToTarget = useCallback(
    (
      attackerSide: 'p1' | 'p2',
      rawDamage: number,
      domain: CommandDomain,
      stars: 1 | 2 | 3 | 4,
      moveName: string,
      isLiveJab = false
    ) => {
      const sim = simRef.current;
      if (sim.phase !== 'FIGHT') return;
      const now = Date.now();
      const attacker = attackerSide === 'p1' ? sim.p1 : sim.p2;
      const color = getDomainColor(domain);

      // Update live hit combo counter!
      if (attacker.comboResetAt > now) {
        attacker.comboHits += 1;
      } else {
        attacker.comboHits = 1;
      }
      attacker.comboResetAt = now + 3800;

      if (isBonusRack && attackerSide === 'p1') {
        const dmg = Math.max(1, rawDamage);
        sim.rackHp = Math.max(0, sim.rackHp - dmg);
        sim.rackHitFlash = 0.16;
        sim.rackShake = isLiveJab ? 0.45 : stars >= 3 ? 1.5 : 0.85;
        sim.screenShake = Math.max(sim.screenShake, isLiveJab ? 0.2 : stars >= 3 ? 1.1 : 0.5);
        sim.p1.score += dmg * 120;
        sim.totalP1Damage += dmg;
        if (dmg > sim.highestHit) sim.highestHit = dmg;
        if (!isLiveJab) {
          sim.hitstop = stars >= 3 ? 0.08 : 0.03;
          sim.crowdCheerTimer = Math.max(sim.crowdCheerTimer, stars >= 3 ? 2.2 : 1.0);
        }

        spawnHitParticles(348, GROUND_Y - 52, color, isLiveJab ? 6 : 14 + stars * 4, stars >= 3);
        spawnFloatingText(
          350,
          GROUND_Y - (isLiveJab ? 78 : 96),
          `-${dmg}`,
          isLiveJab ? '#e2e8f0' : '#facc15',
          isLiveJab ? 0.8 : stars >= 3 ? 1.25 : 1.0,
          isLiveJab ? undefined : moveName
        );
        soundEngine.hitImpact(isLiveJab ? 1 : stars);

        // BSOD threshold trigger!
        if (!sim.rackBsodTriggered && sim.rackHp <= sim.rackMaxHp * 0.55 && sim.rackHp > 0) {
          sim.rackBsodTriggered = true;
          soundEngine.bsodCrash();
          spawnFloatingText(350, GROUND_Y - 122, 'BSOD :(', '#60a5fa', 1.2, 'CRITICAL_PROCESS_DIED');
          pushLog({
            actor: 'system',
            command: 'WIN-SRV 42U',
            moveName: 'BSOD CRASH!',
            domain: 'network',
            damage: 0,
            note: 'Écran bleu critique déclenché !',
          });
        }

        // Rack destroyed!
        if (sim.rackHp <= 0) {
          soundEngine.koBoom();
          soundEngine.victoryFanfare();
          sim.screenShake = 2.0;
          sim.crowdCheerTimer = 4.0;
          // Flying HDDs, green RAM sticks & blue BSOD shards!
          for (let d = 0; d < 36; d++) {
            const ang = -Math.PI * Math.random();
            const spd = 70 + Math.random() * 170;
            sim.particles.push({
              x: 348 + (Math.random() - 0.5) * 44,
              y: GROUND_Y - 50 + (Math.random() - 0.5) * 50,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 60,
              size: 4 + Math.random() * 5,
              color: d % 4 === 0 ? '#15803d' : d % 3 === 0 ? '#2563eb' : d % 2 === 0 ? '#facc15' : '#475569',
              life: 1.3 + Math.random() * 0.8,
              maxLife: 2.1,
              gravity: 240,
              shape: 'debris',
            });
          }
          sim.p1.pose = 'victory';
          sim.phase = 'MATCH_DONE';
          sim.bannerText = 'RACK DETRUIT!';
          const elapsed = Math.max(1, Math.round((45 - sim.roundTimeLeft) * 10) / 10);
          sim.bannerSubtext = `BSOD TOTAL EN ${elapsed}s!`;
          window.setTimeout(() => {
            onMatchEnd({
              winner: 'p1',
              p1Id,
              p2Id,
              isBonusRack: true,
              rackDestroyed: true,
              rackTimeSec: elapsed,
              p1Rounds: 1,
              p2Rounds: 0,
              p1Score: sim.p1.score + Math.round(sim.roundTimeLeft * 500),
              p1Damage: sim.totalP1Damage,
              p1Commands: sim.totalP1Commands,
              highestHit: sim.highestHit,
            });
          }, 2200);
        }
        return;
      }

      const defender = attackerSide === 'p1' ? sim.p2 : sim.p1;
      const defProfile = getFighterById(defender.fighterId);

      // Defense stat mitigation + Monitoring Shield (-30%)
      const defFactor = 1.08 - defProfile.stats.defense * 0.015;
      let shielded = false;
      let dmg = Math.max(1, Math.round(rawDamage * defFactor));
      if (defender.shieldCharges > 0 && !isLiveJab) {
        dmg = Math.max(1, Math.round(dmg * 0.7));
        defender.shieldCharges -= 1;
        shielded = true;
      }

      defender.hp = Math.max(0, defender.hp - dmg);
      defender.pose = 'hit';
      defender.poseUntil = now + (isLiveJab ? 170 : 380);
      // Knockback slightly on big hits
      defender.x = Math.max(60, Math.min(420, defender.x + (attackerSide === 'p1' ? 1 : -1) * (isLiveJab ? 3 : 10)));

      // COUNTER-RESET RULE: Taking a full command hit resets defender's chain & clears CPU Overheat!
      if (!isLiveJab && (defender.chainCount > 0 || defender.overheatUntil > now)) {
        defender.chainCount = 0;
        defender.overheatUntil = 0;
      }

      if (attackerSide === 'p1') {
        sim.p2HitFlashUntil = now + 200;
        sim.p1.score += dmg * 100 + (attacker.comboHits > 1 ? attacker.comboHits * 50 : 0);
        sim.totalP1Damage += dmg;
        if (dmg > sim.highestHit) sim.highestHit = dmg;
      } else {
        sim.p1HitFlashUntil = now + 200;
        sim.p2.score += dmg * 100;
      }

      // Build Super gauge
      attacker.superMeter = Math.min(100, attacker.superMeter + (isLiveJab ? 2 : 12 + stars * 5));
      defender.superMeter = Math.min(100, defender.superMeter + (isLiveJab ? 1 : 8));

      if (!isLiveJab) {
        sim.hitstop = stars >= 3 ? 0.085 : 0.03;
        sim.screenShake = Math.max(sim.screenShake, stars >= 4 ? 1.4 : stars >= 3 ? 0.9 : 0.45);
        sim.crowdCheerTimer = Math.max(sim.crowdCheerTimer, stars >= 3 ? 2.4 : 0.9);
      } else {
        sim.screenShake = Math.max(sim.screenShake, 0.18);
      }

      spawnHitParticles(defender.x, GROUND_Y - 46, color, isLiveJab ? 5 : 12 + stars * 5, stars >= 3);
      spawnFloatingText(
        defender.x,
        GROUND_Y - (isLiveJab ? 78 : 96),
        `-${dmg}${shielded ? ' BLOCK' : ''}`,
        shielded ? '#c084fc' : isLiveJab ? '#e2e8f0' : stars >= 4 ? '#facc15' : color,
        isLiveJab ? 0.75 : stars >= 4 ? 1.25 : 1.0,
        isLiveJab ? undefined : moveName
      );
      soundEngine.hitImpact(isLiveJab ? 1 : stars);

      // Check K.O.!
      if (defender.hp <= 0) {
        defender.pose = 'ko';
        attacker.pose = 'victory';
        attacker.roundsWon += 1;
        soundEngine.koBoom();
        sim.hitstop = 0.25;
        sim.screenShake = 1.9;
        sim.crowdCheerTimer = 4.0;
        sim.phase = 'ROUND_END';
        sim.phaseTimer = 2.4;
        const isPerfect = attacker.hp >= attacker.maxHp;
        sim.bannerText = isPerfect ? 'PERFECT K.O.!' : 'K.O.!';
        sim.bannerSubtext = `${getFighterById(attacker.fighterId).name} REMPORTE LA MANCHE ${sim.round}!`;
      }
    },
    [isBonusRack, onMatchEnd, p1Id, p2Id, pushLog, spawnFloatingText, spawnHitParticles]
  );

  // Trigger a live micro-jab / clash while the player is actively typing tokens!
  const triggerLiveTypingClash = useCallback(
    (side: 'p1' | 'p2', domain: CommandDomain, os: CommandOS) => {
      const sim = simRef.current;
      if (sim.phase !== 'FIGHT') return;
      const now = Date.now();
      const actor = side === 'p1' ? sim.p1 : sim.p2;
      if (actor.overheatUntil > now) return;

      const targetX = isBonusRack && side === 'p1' ? 344 : side === 'p1' ? sim.p2.x : sim.p1.x;
      // Surge fighter dynamically closer toward center!
      const idealX = side === 'p1' ? Math.min(208, actor.x + 14) : Math.max(272, actor.x - 14);
      actor.x = idealX;
      actor.pose = 'jab';
      actor.poseUntil = now + 180;

      const color = getDomainColor(domain);
      sim.projectiles.push({
        id: sim.nextId++,
        owner: side,
        domain,
        os,
        x: actor.x + actor.facing * 24,
        y: GROUND_Y - 46 + (Math.random() - 0.5) * 14,
        targetX,
        speed: 440 * settingsRef.current.gameSpeed,
        stars: 1,
        isSuper: false,
        age: 0,
        color,
        label: 'LIVE_JAB',
        style: 'jab_spark',
      });
      soundEngine.liveTokenJab();
    },
    [isBonusRack]
  );

  // Execute a full validated command on Enter!
  const executeCommand = useCallback(
    (side: 'p1' | 'p2', rawText: string, usedGrimoire: boolean, typingDurationMs?: number) => {
      const sim = simRef.current;
      if (sim.phase !== 'FIGHT') return;
      const now = Date.now();
      const actor = side === 'p1' ? sim.p1 : sim.p2;
      const shellPack: ShellPack = side === 'p1' ? settingsRef.current.p1Shell : settingsRef.current.p2Shell;

      // Check CPU Overheat lock
      if (actor.overheatUntil > now) {
        soundEngine.overheatAlarm();
        if (side === 'p1') setP1Error('CPU EN SURCHAUFFE ! Attendez le refroidissement ou une riposte.');
        return;
      }

      const parsed: ParsedCommandResult = parseCommand(rawText, {
        fighterId: actor.fighterId,
        shellPack,
        typingDurationMs,
        usedGrimoire,
        recentCommands: actor.lastCommands,
        lastCommandOs: actor.lastCommandOs,
        superFull: actor.superMeter >= 100,
      });

      if (!parsed.valid) {
        soundEngine.syntaxError();
        actor.pose = 'whiff';
        actor.poseUntil = now + 380;
        actor.isTyping = false;
        actor.typingCharge = 0;
        spawnFloatingText(actor.x, GROUND_Y - 88, 'SYNTAX ERR!', '#f87171', 0.9, parsed.primaryCmd);
        if (side === 'p1') setP1Error(parsed.errorReason ?? 'Commande inconnue');
        else setP2Error(parsed.errorReason ?? 'Commande inconnue');
        pushLog({
          actor: side,
          command: rawText,
          moveName: 'SYNTAX ERROR',
          domain: 'error',
          damage: 0,
          note: parsed.errorReason,
        });
        return;
      }

      if (side === 'p1') {
        setP1Error(null);
        sim.totalP1Commands += 1;
      } else {
        setP2Error(null);
      }

      actor.isTyping = false;
      actor.typingCharge = 0;
      actor.commandsExecuted += 1;
      actor.lastCommands = [...actor.lastCommands.slice(-4), rawText.trim().toLowerCase().replace(/\s+/g, ' ')];
      actor.lastCommandOs = parsed.os;
      if (parsed.stars > actor.maxStarsLanded) actor.maxStarsLanded = parsed.stars;

      // Consume Super meter if Super Overdrive fired
      if (actor.superMeter >= 100 && parsed.stars >= 3) {
        actor.superMeter = 0;
      }

      // Apply strict Chain Overheat rule (respecting settings.maxChain)
      const maxChain = settingsRef.current.maxChain;
      if (maxChain < 99) {
        actor.chainCount += 1;
        if (actor.chainCount >= maxChain) {
          const baseCool = actor.fighterId === 'arch' ? 2100 : 2800;
          const coolMs = Math.round(baseCool / settingsRef.current.gameSpeed);
          actor.overheatDuration = coolMs;
          actor.overheatUntil = now + coolMs;
          soundEngine.overheatAlarm();
          spawnFloatingText(actor.x, GROUND_Y - 106, 'OVERHEAT!', '#fca5a5', 0.85, `${(coolMs / 1000).toFixed(1)}s`);
        }
      }

      // Monitoring Shield + Heal
      if (parsed.grantsShield) {
        actor.shieldCharges = Math.min(3, actor.shieldCharges + 2);
        actor.hp = Math.min(actor.maxHp, actor.hp + parsed.heal);
        if (side === 'p1') sim.p1HealFlashUntil = now + 350;
        else sim.p2HealFlashUntil = now + 350;
        spawnFloatingText(actor.x, GROUND_Y - 94, `+${parsed.heal} HP`, '#4ade80', 1.0, 'BOUCLIER -30%');
      }

      // Fighter pose & lunge forward
      actor.pose =
        parsed.domain === 'monitoring'
          ? 'shield'
          : parsed.domain === 'network'
            ? 'attack_network'
            : parsed.domain === 'system'
              ? 'attack_system'
              : 'attack_text';
      actor.poseUntil = now + 480;
      actor.x = side === 'p1' ? Math.min(218, actor.x + 22) : Math.max(262, actor.x - 22);

      // Super Combo Flash SF2!
      if (parsed.isSuperCombo) {
        sim.superFlashTimer = 0.52;
        sim.superFlashOwner = side;
        sim.superFlashLabel = parsed.moveName;
        sim.hitstop = 0.1;
      }

      // Dramatic Move Callout over attacker (like "SUDO FIRE FIST!" / "BSOD POWER!" in screenshots!)
      spawnFloatingText(
        actor.x + actor.facing * 24,
        GROUND_Y - 112,
        parsed.moveName,
        parsed.crossOsBonus ? '#facc15' : getDomainColor(parsed.domain),
        parsed.isSuperCombo ? 1.1 : 0.9,
        `${parsed.totalTokens} TOK · ${'★'.repeat(parsed.stars)}`
      );

      soundEngine.attackLaunch(parsed.domain, parsed.stars, parsed.isSuperCombo);

      // Determine projectile visual style (Floppy disk for Gates/Windows, Cisco Packet for Cisco, etc.)
      let projStyle: ProjectileVfx['style'] = 'hadoken';
      if (parsed.os === 'cisco') projStyle = 'cisco_packet';
      else if (actor.fighterId === 'gates' || (parsed.os === 'windows' && parsed.domain === 'network')) {
        projStyle = 'floppy';
      } else if (parsed.domain === 'system') projStyle = 'fire';
      else if (parsed.domain === 'text') projStyle = 'blades';
      else if (parsed.domain === 'monitoring') projStyle = 'shield_pulse';

      const targetX = isBonusRack && side === 'p1' ? 344 : side === 'p1' ? sim.p2.x : sim.p1.x;

      sim.projectiles.push({
        id: sim.nextId++,
        owner: side,
        domain: parsed.domain,
        os: parsed.os,
        x: actor.x + actor.facing * 28,
        y: GROUND_Y - 48,
        targetX,
        speed: (parsed.isSuperCombo ? 330 : 295) * settingsRef.current.gameSpeed,
        stars: parsed.stars,
        isSuper: parsed.isSuperCombo,
        age: 0,
        color: getDomainColor(parsed.domain),
        label: JSON.stringify({ dmg: parsed.damage, move: parsed.moveName }),
        style: projStyle,
      });

      pushLog({
        actor: side,
        command: rawText,
        moveName: parsed.moveName,
        os: parsed.os,
        domain: parsed.domain,
        damage: parsed.damage,
        heal: parsed.heal,
        stars: parsed.stars,
        note: `${parsed.totalTokens} TOK${parsed.crossOsBonus ? ' · TURBO CROSS-OS!' : ''}`,
      });
    },
    [isBonusRack, pushLog, spawnFloatingText]
  );

  // Trigger Tag Striker Assist (just like "ASSIST: LINUS!" in screenshot 3!)
  const callTagAssist = useCallback(
    (side: 'p1' | 'p2') => {
      const sim = simRef.current;
      if (sim.phase !== 'FIGHT') return;
      const now = Date.now();
      const actor = side === 'p1' ? sim.p1 : sim.p2;
      if (actor.assistCooldownUntil > now) return;

      actor.assistCooldownUntil = now + Math.round(10000 / settingsRef.current.gameSpeed);
      const partner = getFighterById(actor.assistId);
      soundEngine.assistCall();

      sim.assists.push({
        owner: side,
        fighterId: actor.assistId,
        x: side === 'p1' ? Math.max(54, actor.x - 42) : Math.min(426, actor.x + 42),
        facing: actor.facing,
        life: 1.15,
        maxLife: 1.15,
        label: `ASSIST: ${partner.name}!`,
      });

      const targetX = isBonusRack && side === 'p1' ? 344 : side === 'p1' ? sim.p2.x : sim.p1.x;
      sim.projectiles.push({
        id: sim.nextId++,
        owner: side,
        domain: partner.affinity,
        os: partner.defaultShell,
        x: (side === 'p1' ? actor.x - 10 : actor.x + 10),
        y: GROUND_Y - 46,
        targetX,
        speed: 350 * settingsRef.current.gameSpeed,
        stars: 2,
        isSuper: false,
        age: 0,
        color: partner.accentColor,
        label: JSON.stringify({ dmg: 14, move: `ASSIST ${partner.name}` }),
        style: partner.faction === 'windows' ? 'floppy' : 'hadoken',
      });

      pushLog({
        actor: side,
        command: `tag --assist ${partner.id}`,
        moveName: `ASSIST: ${partner.name}!`,
        os: partner.defaultShell,
        domain: partner.affinity,
        damage: 14,
        stars: 2,
        note: 'Frappe Striker Tag Partner',
      });
    },
    [isBonusRack, pushLog]
  );

  // Keyboard shortcut: F1 triggers P1 Tag Assist, Tab toggles P1/P2 in 2P mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        callTagAssist('p1');
      } else if (e.key === 'Tab' && mode === 'versus') {
        e.preventDefault();
        if (document.activeElement === p1InputRef.current) p2InputRef.current?.focus();
        else p1InputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [callTagAssist, mode]);

  // MAIN 60FPS GAME & RENDER LOOP
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = 0;

    const resetForNextRound = (nextRound: number) => {
      const sim = simRef.current;
      sim.round = nextRound;
      sim.p1 = createInitialFighterState(p1Id, 'p1', settingsRef.current.baseHp, sim.p1.roundsWon, sim.p1.score);
      sim.p2 = createInitialFighterState(p2Id, 'p2', settingsRef.current.baseHp, sim.p2.roundsWon, sim.p2.score);
      sim.projectiles = [];
      sim.assists = [];
      sim.roundTimeLeft = settingsRef.current.roundTimeSec === 0 ? 9999 : settingsRef.current.roundTimeSec;
      sim.phase = 'INTRO';
      sim.phaseTimer = 1.4;
      sim.bannerText = `ROUND ${nextRound}`;
      sim.bannerSubtext = 'PRET... FIGHT!';
      sim.cpuTargetCmd = '';
      sim.cpuTypedLen = 0;
      setP1Input('');
      setP2Input('');
      soundEngine.roundStart();
    };

    const tick = (nowPerf: number) => {
      rafId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, (nowPerf - lastTime) / 1000);
      lastTime = nowPerf;
      if (pausedRef.current) return;

      const sim = simRef.current;
      const nowMs = Date.now();
      const dt = rawDt * settingsRef.current.gameSpeed;

      // Hitstop freeze frame for authentic SF2 impact weight!
      if (sim.hitstop > 0) {
        sim.hitstop = Math.max(0, sim.hitstop - rawDt);
      } else {
        sim.time += dt;

        // Phase state machine
        if (sim.phase === 'INTRO') {
          sim.phaseTimer -= rawDt;
          if (sim.phaseTimer <= 0.45 && sim.bannerText !== 'FIGHT!') {
            sim.bannerText = 'FIGHT!';
            sim.bannerSubtext = 'TAPEZ VOS COMMANDES POUR ATTAQUER EN DIRECT!';
          }
          if (sim.phaseTimer <= 0) {
            sim.phase = 'FIGHT';
            sim.bannerText = null;
            sim.bannerSubtext = null;
            sim.rackStartTime = nowMs;
            sim.cpuCooldownUntil = nowMs + 1600;
          }
        } else if (sim.phase === 'FIGHT') {
          // Countdown Timer
          if (isBonusRack || settingsRef.current.roundTimeSec > 0) {
            sim.roundTimeLeft = Math.max(0, sim.roundTimeLeft - rawDt);
            if (sim.roundTimeLeft <= 0) {
              if (isBonusRack) {
                sim.phase = 'MATCH_DONE';
                sim.bannerText = 'TIME OVER!';
                sim.bannerSubtext = 'LE RACK WINDOWS A SURVECU...';
                window.setTimeout(() => {
                  onMatchEnd({
                    winner: 'p2',
                    p1Id,
                    p2Id,
                    isBonusRack: true,
                    rackDestroyed: false,
                    rackTimeSec: null,
                    p1Rounds: 0,
                    p2Rounds: 1,
                    p1Score: sim.p1.score,
                    p1Damage: sim.totalP1Damage,
                    p1Commands: sim.totalP1Commands,
                    highestHit: sim.highestHit,
                  });
                }, 1800);
              } else {
                // Time over winner by HP %
                const p1Pct = sim.p1.hp / sim.p1.maxHp;
                const p2Pct = sim.p2.hp / sim.p2.maxHp;
                if (p1Pct >= p2Pct) sim.p1.roundsWon += 1;
                else sim.p2.roundsWon += 1;
                sim.phase = 'ROUND_END';
                sim.phaseTimer = 2.2;
                sim.bannerText = 'TIME OVER!';
                sim.bannerSubtext = p1Pct >= p2Pct ? `${p1Profile.name} GAGNE AU TEMPS!` : `${p2Profile.name} GAGNE AU TEMPS!`;
              }
            }
          }

          // CPU AI Real-Time Live Typing & Dynamic Combat (in 1P Arcade mode)
          if (mode === 'arcade' && !isBonusRack && sim.p2.overheatUntil <= nowMs) {
            if (!sim.cpuTargetCmd && nowMs >= sim.cpuCooldownUntil) {
              const pool = getCpuCommandPool(settingsRef.current.p2Shell, settingsRef.current.difficulty);
              sim.cpuTargetCmd = pool[Math.floor(Math.random() * pool.length)];
              sim.cpuTypedLen = 0;
              sim.cpuNextCharAt = nowMs + 180;
              sim.p2.isTyping = true;
              sim.p2.typingCharge = 0.1;
            } else if (sim.cpuTargetCmd && nowMs >= sim.cpuNextCharAt) {
              const charDelay =
                settingsRef.current.difficulty === 'intern'
                  ? 185
                  : settingsRef.current.difficulty === 'sysadmin'
                    ? 125
                    : 85;
              sim.cpuTypedLen += 1;
              const typedSlice = sim.cpuTargetCmd.slice(0, sim.cpuTypedLen);
              setP2Input(typedSlice);
              sim.p2.typingCharge = Math.min(1, sim.cpuTypedLen / Math.max(8, sim.cpuTargetCmd.length));
              sim.cpuNextCharAt = nowMs + Math.round(charDelay / settingsRef.current.gameSpeed);

              // CPU also fires a live token jab when finishing words/pipes while typing!
              const lastCh = typedSlice[typedSlice.length - 1];
              if ((lastCh === ' ' || lastCh === '|') && typedSlice.trim().length > 3) {
                const prev = previewCommand(typedSlice, p2Id, settingsRef.current.p2Shell);
                if (prev?.valid) {
                  sim.p2.typingDomain = prev.domain;
                  triggerLiveTypingClash('p2', prev.domain, prev.os);
                }
              }

              if (sim.cpuTypedLen >= sim.cpuTargetCmd.length) {
                const cmdToRun = sim.cpuTargetCmd;
                sim.cpuTargetCmd = '';
                sim.cpuTypedLen = 0;
                setP2Input('');
                executeCommand('p2', cmdToRun, false, cmdToRun.length * charDelay);
                const pauseMs =
                  settingsRef.current.difficulty === 'intern'
                    ? 2400
                    : settingsRef.current.difficulty === 'sysadmin'
                      ? 1500
                      : 950;
                sim.cpuCooldownUntil = nowMs + Math.round(pauseMs / settingsRef.current.gameSpeed);
              }
            }
          }
        } else if (sim.phase === 'ROUND_END') {
          sim.phaseTimer -= rawDt;
          if (sim.phaseTimer <= 0) {
            if (sim.p1.roundsWon >= 2 || sim.p2.roundsWon >= 2) {
              sim.phase = 'MATCH_DONE';
              soundEngine.victoryFanfare();
              onMatchEnd({
                winner: sim.p1.roundsWon >= 2 ? 'p1' : 'p2',
                p1Id,
                p2Id,
                isBonusRack: false,
                rackDestroyed: false,
                rackTimeSec: null,
                p1Rounds: sim.p1.roundsWon,
                p2Rounds: sim.p2.roundsWon,
                p1Score: sim.p1.score,
                p1Damage: sim.totalP1Damage,
                p1Commands: sim.totalP1Commands,
                highestHit: sim.highestHit,
              });
            } else {
              resetForNextRound(sim.round + 1);
            }
          }
        }

        // Dynamic Fighter Footwork, Poses & Elastic Return
        ([sim.p1, sim.p2] as FighterCombatState[]).forEach((f, idx) => {
          // Smooth trailing health bar catch-up!
          if (f.displayHp > f.hp) {
            f.displayHp = Math.max(f.hp, f.displayHp - 42 * rawDt);
          } else {
            f.displayHp = f.hp;
          }

          if (f.pose !== 'ko' && f.pose !== 'victory' && f.pose !== 'idle' && f.poseUntil < nowMs) {
            f.pose = 'idle';
          }

          // Dynamic footwork: advance slightly while typing, breathe/weave in idle, elastically settle
          const targetBase = f.isTyping
            ? idx === 0
              ? 186
              : 294
            : f.baseX + Math.sin(sim.time * 2.2 + idx * 3) * 14;
          f.x += (targetBase - f.x) * Math.min(1, dt * 3.2);
        });

        // Smooth Parallax Camera tracks midpoint of fighters!
        const midX = isBonusRack ? (sim.p1.x + 340) / 2 : (sim.p1.x + sim.p2.x) / 2;
        const desiredCamX = Math.max(-34, Math.min(34, (midX - CANVAS_W / 2) * 0.75));
        sim.camX += (desiredCamX - sim.camX) * Math.min(1, dt * 4);

        // Update Projectiles & Collisions
        for (let i = sim.projectiles.length - 1; i >= 0; i--) {
          const p = sim.projectiles[i];
          const dir = p.owner === 'p1' ? 1 : -1;
          p.x += dir * p.speed * dt;
          p.age += dt;

          // Trail sparks
          if (Math.random() < 0.6) {
            sim.particles.push({
              x: p.x,
              y: p.y + (Math.random() - 0.5) * 10,
              vx: -dir * 35,
              vy: (Math.random() - 0.5) * 20,
              size: p.style === 'jab_spark' ? 2 : 3,
              color: p.color,
              life: 0.16,
              maxLife: 0.16,
            });
          }

          const liveTargetX =
            isBonusRack && p.owner === 'p1' ? 326 : p.owner === 'p1' ? sim.p2.x - 16 : sim.p1.x + 16;
          const hit = dir === 1 ? p.x >= liveTargetX : p.x <= liveTargetX;

          if (hit || p.age > 2.2) {
            sim.projectiles.splice(i, 1);
            if (hit) {
              if (p.style === 'jab_spark') {
                // Live typing chip damage (2 DMG, 3 for Ballmer passive!)
                const chip = (p.owner === 'p1' ? sim.p1.fighterId : sim.p2.fighterId) === 'ballmer' ? 3 : 2;
                applyDamageToTarget(p.owner, chip, p.domain, 1, 'TOKEN HIT', true);
              } else {
                try {
                  const payload = JSON.parse(p.label) as { dmg: number; move: string };
                  applyDamageToTarget(p.owner, payload.dmg, p.domain, p.stars, payload.move, false);
                } catch {
                  applyDamageToTarget(p.owner, 12, p.domain, p.stars, 'STRIKE', false);
                }
              }
            }
          }
        }

        // Update Particles
        for (let i = sim.particles.length - 1; i >= 0; i--) {
          const pt = sim.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.gravity) pt.vy += pt.gravity * dt;
          pt.life -= dt;
          if (pt.life <= 0) sim.particles.splice(i, 1);
        }

        // Update Assists
        for (let i = sim.assists.length - 1; i >= 0; i--) {
          sim.assists[i].life -= rawDt;
          if (sim.assists[i].life <= 0) sim.assists.splice(i, 1);
        }

        // Update Floating Texts
        for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
          const ft = sim.floatingTexts[i];
          ft.age += rawDt;
          ft.y -= 18 * rawDt;
          if (ft.age >= ft.maxAge) sim.floatingTexts.splice(i, 1);
        }

        // Decay timers
        sim.screenShake = Math.max(0, sim.screenShake - rawDt * 4.5);
        sim.rackHitFlash = Math.max(0, sim.rackHitFlash - rawDt);
        sim.rackShake = Math.max(0, sim.rackShake - rawDt * 4.5);
        sim.superFlashTimer = Math.max(0, sim.superFlashTimer - rawDt);
        sim.crowdCheerTimer = Math.max(0, sim.crowdCheerTimer - rawDt);
      }

      // Render 16-bit Pixel Art Scene
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderBattleScene(
            ctx,
            {
              stageId,
              time: sim.time,
              camX: sim.camX,
              p1: sim.p1,
              p2: sim.p2,
              assists: sim.assists,
              isBonusRack,
              rackHp: sim.rackHp,
              rackMaxHp: sim.rackMaxHp,
              rackHitFlash: sim.rackHitFlash,
              rackShake: sim.rackShake,
              projectiles: sim.projectiles,
              particles: sim.particles,
              floatingTexts: sim.floatingTexts,
              screenShake: sim.screenShake,
              superFlashTimer: sim.superFlashTimer,
              superFlashOwner: sim.superFlashOwner,
              superFlashLabel: sim.superFlashLabel,
              crowdCheerTimer: sim.crowdCheerTimer,
              bannerText: sim.bannerText,
              bannerSubtext: sim.bannerSubtext,
            },
            nowMs
          );
        }
      }

      // Sync React HUD at ~24Hz for smooth dynamic bars
      if (nowPerf - lastHudSync > 42) {
        lastHudSync = nowPerf;
        setHud({
          round: sim.round,
          timer: Math.ceil(sim.roundTimeLeft),
          p1: { ...sim.p1 },
          p2: { ...sim.p2 },
          rackHp: sim.rackHp,
          rackMaxHp: sim.rackMaxHp,
          nowMs,
          p1HitFlash: sim.p1HitFlashUntil > nowMs,
          p2HitFlash: sim.p2HitFlashUntil > nowMs,
          p1HealFlash: sim.p1HealFlashUntil > nowMs,
          p2HealFlash: sim.p2HealFlashUntil > nowMs,
        });
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    applyDamageToTarget,
    executeCommand,
    isBonusRack,
    mode,
    onMatchEnd,
    p1Id,
    p1Profile.name,
    p2Id,
    p2Profile.name,
    stageId,
    triggerLiveTypingClash,
  ]);

  // Input Handlers with LIVE TYPING COMBAT triggers!
  const handleP1Change = (val: string) => {
    soundEngine.unlock();
    if (!p1TypeStartRef.current && val.length > 0) {
      p1TypeStartRef.current = Date.now();
      p1UsedGrimoireRef.current = false;
    }
    if (val.length === 0) {
      p1TypeStartRef.current = null;
      p1LastValidTokCountRef.current = 0;
    }
    setP1Input(val);
    setP1Error(null);
    soundEngine.keyClick();

    const sim = simRef.current;
    const prev = previewCommand(val, p1Id, settings.p1Shell);
    sim.p1.isTyping = val.trim().length > 0;
    sim.p1.typingCharge = prev?.valid ? Math.min(1, prev.totalTokens / 70) : Math.min(0.4, val.length / 25);
    if (prev?.valid) {
      sim.p1.typingDomain = prev.domain;
      const validTokCount = prev.tokens.filter((t) => t.points > 0).length;
      if (validTokCount > p1LastValidTokCountRef.current && (val.endsWith(' ') || val.endsWith('|') || validTokCount === 1)) {
        p1LastValidTokCountRef.current = validTokCount;
        triggerLiveTypingClash('p1', prev.domain, prev.os);
      }
    }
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
    p1LastValidTokCountRef.current = 0;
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
    if (val.length === 0) {
      p2TypeStartRef.current = null;
      p2LastValidTokCountRef.current = 0;
    }
    setP2Input(val);
    setP2Error(null);
    soundEngine.keyClick();

    const sim = simRef.current;
    const prev = previewCommand(val, p2Id, settings.p2Shell);
    sim.p2.isTyping = val.trim().length > 0;
    sim.p2.typingCharge = prev?.valid ? Math.min(1, prev.totalTokens / 70) : 0.2;
    if (prev?.valid) {
      sim.p2.typingDomain = prev.domain;
      const validTokCount = prev.tokens.filter((t) => t.points > 0).length;
      if (validTokCount > p2LastValidTokCountRef.current && (val.endsWith(' ') || val.endsWith('|') || validTokCount === 1)) {
        p2LastValidTokCountRef.current = validTokCount;
        triggerLiveTypingClash('p2', prev.domain, prev.os);
      }
    }
  };

  const handleP2Submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode !== 'versus' || !p2Input.trim()) return;
    const duration = p2TypeStartRef.current ? Date.now() - p2TypeStartRef.current : undefined;
    const cmd = p2Input;
    setP2Input('');
    p2TypeStartRef.current = null;
    p2LastValidTokCountRef.current = 0;
    executeCommand('p2', cmd, false, duration);
  };

  const loadIntoP1Terminal = (cmd: string) => {
    soundEngine.unlock();
    soundEngine.keyClick();
    p1UsedGrimoireRef.current = true;
    p1TypeStartRef.current = null;
    setP1Input(cmd);
    p1InputRef.current?.focus();
    const prev = previewCommand(cmd, p1Id, settings.p1Shell);
    if (prev?.valid) {
      triggerLiveTypingClash('p1', prev.domain, prev.os);
    }
  };

  // Filtered Official Commands for Grimoire
  const filteredGrimoire = useMemo(() => {
    const q = grimoireSearch.trim().toLowerCase();
    return ALL_COMMANDS.filter((c) => {
      const allowedOs =
        settings.p1Shell === 'linux_turbo'
          ? ['linux', 'cisco']
          : settings.p1Shell === 'windows_turbo'
            ? ['windows', 'cisco']
            : [settings.p1Shell];
      if (!allowedOs.includes(c.os)) {
        return false;
      }
      if (grimoireOs !== 'all' && c.os !== grimoireOs) return false;
      if (grimoireDomain !== 'all' && c.domain !== grimoireDomain) return false;
      if (!q) return true;
      return (
        c.cmd.toLowerCase().includes(q) ||
        c.desc.toLowerCase().includes(q) ||
        c.example.toLowerCase().includes(q)
      );
    }).slice(0, 60);
  }, [grimoireSearch, grimoireDomain, grimoireOs, settings.p1Shell]);

  // Derived HUD metrics
  const p1OverheatLeft = Math.max(0, hud.p1.overheatUntil - hud.nowMs);
  const p2OverheatLeft = Math.max(0, hud.p2.overheatUntil - hud.nowMs);
  const p1AssistReady = hud.p1.assistCooldownUntil <= hud.nowMs;
  const p1Partner = getFighterById(hud.p1.assistId);

  const p1HpPct = Math.max(0, Math.min(100, (hud.p1.hp / hud.p1.maxHp) * 100));
  const p1TrailPct = Math.max(p1HpPct, Math.min(100, (hud.p1.displayHp / hud.p1.maxHp) * 100));
  const p2HpPct = isBonusRack
    ? Math.max(0, Math.min(100, (hud.rackHp / hud.rackMaxHp) * 100))
    : Math.max(0, Math.min(100, (hud.p2.hp / hud.p2.maxHp) * 100));
  const p2TrailPct = isBonusRack
    ? p2HpPct
    : Math.max(p2HpPct, Math.min(100, (hud.p2.displayHp / hud.p2.maxHp) * 100));

  const renderLiveTokenStrip = (preview: ParsedCommandResult | null, err: string | null) => {
    if (err) {
      return (
        <div className="mt-1.5 text-[11px] font-terminal text-red-400 truncate">
          {err}
        </div>
      );
    }
    if (!preview) {
      return (
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-terminal text-slate-500">
          <span>Tapez une commande officielle → frappes en direct + Entrée pour le Spécial</span>
          <span>F1: Assist</span>
        </div>
      );
    }
    return (
      <div className="mt-1.5 space-y-1">
        <div className="flex flex-wrap items-center gap-1">
          {preview.tokens.slice(0, 8).map((tok, i) => (
            <span
              key={`${tok.text}-${i}`}
              className={`px-1.5 py-0.5 text-[10px] font-terminal border ${TOKEN_STYLE[tok.type]}`}
            >
              {tok.text}{' '}
              <span className="opacity-75">
                {tok.points > 0 ? `+${tok.points}` : '✕'}
              </span>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-terminal">
          {preview.valid ? (
            <>
              <span className="text-amber-300 font-bold">
                {preview.totalTokens} TOK → {preview.damage} DMG · {'★'.repeat(preview.stars)} ·{' '}
                {DOMAIN_META[preview.domain].shortLabel}
              </span>
              <span className="text-slate-400 truncate">{preview.officialSource}</span>
            </>
          ) : (
            <span className="text-red-400">{preview.errorReason}</span>
          )}
        </div>
      </div>
    );
  };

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
            Personnages
          </button>
          <span className="font-arcade text-[10px] text-amber-300 hidden sm:inline">
            STAGE: {stageProfile.name}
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start bg-[#0f1526] border border-slate-800 p-3">
        {/* PLAYER 1 HUD + TERMINAL DIRECTLY BELOW HEALTH BAR */}
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="border-2 border-amber-400 bg-slate-950 shrink-0">
              <FighterPortrait fighterId={p1Id} size={52} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-arcade text-[11px] text-amber-300 truncate">{p1Profile.name}</span>
                  <span className="font-terminal text-[11px] text-slate-400">
                    {hud.p1.score.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {[0, 1].map((r) => (
                    <span
                      key={r}
                      className={`w-3 h-3 border ${
                        hud.p1.roundsWon > r ? 'bg-amber-400 border-amber-200' : 'bg-slate-900 border-slate-600'
                      }`}
                    />
                  ))}
                  <span className="font-terminal text-xs font-bold text-slate-200 ml-1">
                    {hud.p1.hp}/{hud.p1.maxHp}
                  </span>
                </div>
              </div>

              {/* DYNAMIC MULTI-LAYERED HEALTH BAR P1 */}
              <div
                className={`relative h-5 bg-[#450a0a] border-2 overflow-hidden transition-transform ${
                  hud.p1HitFlash
                    ? 'border-white scale-[1.01]'
                    : hud.p1HealFlash
                      ? 'border-emerald-400'
                      : p1HpPct < 25
                        ? 'border-red-500 animate-pulse'
                        : 'border-slate-200'
                }`}
              >
                {/* Trailing damage drain layer */}
                <div
                  className="absolute inset-y-0 left-0 bg-red-600 transition-all duration-150"
                  style={{ width: `${p1TrailPct}%` }}
                />
                {/* Actual HP bar */}
                <div
                  className={`absolute inset-y-0 left-0 transition-all duration-75 ${
                    p1HpPct < 25
                      ? 'bg-gradient-to-r from-red-500 to-orange-400'
                      : 'bg-gradient-to-r from-emerald-400 via-yellow-300 to-amber-400'
                  }`}
                  style={{ width: `${p1HpPct}%` }}
                />
                {/* Active Shield Shimmer */}
                {hud.p1.shieldCharges > 0 && (
                  <div className="absolute inset-0 border-2 border-purple-400/80 bg-purple-400/15 pointer-events-none" />
                )}
              </div>

              {/* Super Gauge + Chain Overheat Status */}
              <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-terminal">
                <div className="flex items-center gap-1.5 flex-1">
                  <span className={hud.p1.superMeter >= 100 ? 'text-amber-300 font-bold' : 'text-sky-400'}>
                    SUPER {hud.p1.superMeter}%
                  </span>
                  <div className="flex-1 h-1.5 bg-slate-900 border border-slate-700 overflow-hidden max-w-[110px]">
                    <div
                      className={`h-full ${hud.p1.superMeter >= 100 ? 'bg-amber-400' : 'bg-sky-400'}`}
                      style={{ width: `${hud.p1.superMeter}%` }}
                    />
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

          {/* P1 TERMINAL DIRECTLY BENEATH HEALTH BAR */}
          <form onSubmit={handleP1Submit} className="bg-[#080c15] border border-slate-700 p-2">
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
                disabled={p1OverheatLeft > 0}
                placeholder={
                  p1OverheatLeft > 0
                    ? 'Surchauffe CPU... refroidissement...'
                    : settings.p1Shell === 'windows' || settings.p1Shell === 'windows_turbo'
                      ? 'ex: taskkill /F /IM explorer.exe'
                      : 'ex: grep -rn "ERR" /var/log | awk \'{print $1}\''
                }
                autoComplete="off"
                spellCheck={false}
                className="flex-1 bg-transparent text-xs sm:text-sm font-terminal text-slate-100 placeholder:text-slate-600 focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={p1OverheatLeft > 0 || !p1Input.trim()}
                className="px-2.5 py-1 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-arcade text-[9px] shrink-0 transition-colors"
              >
                EXEC
              </button>
            </div>
            {renderLiveTokenStrip(p1Preview, p1Error)}
          </form>
        </div>

        {/* CENTER: SF2 GOLDEN TIMER & ROUND */}
        <div className="lg:col-span-2 flex lg:flex-col items-center justify-center gap-2 py-1">
          <div className="font-arcade text-2xl sm:text-3xl text-amber-400 leading-none tabular-nums">
            {settings.roundTimeSec === 0 && !isBonusRack ? '∞' : String(Math.min(99, hud.timer)).padStart(2, '0')}
          </div>
          <div className="font-arcade text-[10px] text-slate-300">
            {isBonusRack ? 'BONUS 45S' : `ROUND ${hud.round}`}
          </div>
          <div className="text-[10px] font-terminal text-slate-400 text-center">
            {SHELL_PACK_META[settings.p1Shell].shortLabel} · {settings.gameSpeed}x
          </div>
        </div>

        {/* PLAYER 2 / CPU / WINDOWS RACK HUD + TERMINAL DIRECTLY BELOW HEALTH BAR */}
        <div className="lg:col-span-5 space-y-2">
          <div className="flex items-center gap-2.5 flex-row-reverse">
            <div className="border-2 border-sky-400 bg-slate-950 shrink-0">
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
                        className={`w-3 h-3 border ${
                          hud.p2.roundsWon > r ? 'bg-sky-400 border-sky-200' : 'bg-slate-900 border-slate-600'
                        }`}
                      />
                    ))}
                </div>
                <div className="flex items-center gap-2 min-w-0">
                  {p2Profile.isBoss && !isBonusRack && (
                    <span className="font-arcade text-[8px] text-red-400">FINAL BOSS</span>
                  )}
                  <span className="font-arcade text-[11px] text-sky-300 truncate">
                    {isBonusRack ? 'RACK WINDOWS 42U' : p2Profile.name}
                  </span>
                </div>
              </div>

              {/* DYNAMIC MULTI-LAYERED HEALTH BAR P2 (RIGHT-ALIGNED LIKE SF2!) */}
              <div
                className={`relative h-5 bg-[#450a0a] border-2 overflow-hidden transition-transform ${
                  hud.p2HitFlash
                    ? 'border-white scale-[1.01]'
                    : hud.p2HealFlash
                      ? 'border-emerald-400'
                      : p2HpPct < 25
                        ? 'border-red-500 animate-pulse'
                        : 'border-slate-200'
                }`}
              >
                <div
                  className="absolute inset-y-0 right-0 bg-red-600 transition-all duration-150"
                  style={{ width: `${p2TrailPct}%` }}
                />
                <div
                  className={`absolute inset-y-0 right-0 transition-all duration-75 ${
                    isBonusRack && p2HpPct <= 55
                      ? 'bg-gradient-to-l from-blue-500 to-sky-300'
                      : p2HpPct < 25
                        ? 'bg-gradient-to-l from-red-500 to-orange-400'
                        : 'bg-gradient-to-l from-sky-400 via-yellow-300 to-amber-400'
                  }`}
                  style={{ width: `${p2HpPct}%` }}
                />
                {!isBonusRack && hud.p2.shieldCharges > 0 && (
                  <div className="absolute inset-0 border-2 border-purple-400/80 bg-purple-400/15 pointer-events-none" />
                )}
              </div>

              <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-terminal">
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
                      ? 'ETAT: BSOD CRITIQUE!'
                      : 'ETAT: WINDOWS SERVER 2025'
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

          {/* P2 / CPU / RACK TERMINAL DIRECTLY BENEATH HEALTH BAR */}
          <form onSubmit={handleP2Submit} className="bg-[#080c15] border border-slate-700 p-2">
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
              <span
                className="font-terminal text-xs font-bold shrink-0"
                style={{ color: isBonusRack ? '#60a5fa' : SHELL_PACK_META[settings.p2Shell].color }}
              >
                {isBonusRack ? 'C:\\WIN42U>' : SHELL_PACK_META[settings.p2Shell].prompt}
              </span>
              {isBonusRack ? (
                <div className="flex-1 text-xs font-terminal text-sky-300 truncate">
                  {hud.rackHp <= 0
                    ? '*** SYSTEM HALTED — HARDWARE DESTROYED ***'
                    : hud.rackHp <= hud.rackMaxHp * 0.55
                      ? 'STOP CODE: CRITICAL_PROCESS_DIED (0x000000EF)'
                      : 'Windows Update: Configuration en cours (99%)...'}
                </div>
              ) : mode === 'versus' ? (
                <>
                  <input
                    ref={p2InputRef}
                    type="text"
                    value={p2Input}
                    onChange={(e) => handleP2Change(e.target.value)}
                    disabled={p2OverheatLeft > 0}
                    placeholder="Tab pour jouer 2P..."
                    autoComplete="off"
                    spellCheck={false}
                    className="flex-1 bg-transparent text-xs sm:text-sm font-terminal text-slate-100 placeholder:text-slate-600 focus:outline-none disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={p2OverheatLeft > 0 || !p2Input.trim()}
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
              renderLiveTokenStrip(p2Preview, p2Error)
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

      {/* BOTTOM SECTION: LIVE COMBAT FEED + OFFICIAL COMMAND GRIMOIRE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* QUICK COMBOS & LIVE LOG */}
        <div className="lg:col-span-5 bg-[#0f1526] border border-slate-800 p-3 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Sparkles className="w-4 h-4" />
              <span>Combos Rapides ({SHELL_PACK_META[settings.p1Shell].shortLabel})</span>
            </div>
            <span className="text-[11px] text-slate-400">Cliquez pour pré-remplir</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {MULTI_OS_FEATURED_COMBOS[settings.p1Shell].map((cb) => (
              <button
                key={cb.cmd}
                type="button"
                onClick={() => loadIntoP1Terminal(cb.cmd)}
                className="text-left p-2 bg-[#090d16] border border-slate-800 hover:border-amber-400/70 transition-colors"
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-terminal">
                  <span className="font-bold" style={{ color: OS_BADGE_META[cb.os].color }}>
                    {cb.label}
                  </span>
                  <span className="text-amber-300">{'★'.repeat(cb.stars)}</span>
                </div>
                <div className="font-terminal text-[11px] text-slate-300 truncate mt-0.5">{cb.cmd}</div>
              </button>
            ))}
          </div>

          <div className="border-t border-slate-800 pt-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mb-1.5">
              <Terminal className="w-3.5 h-3.5 text-sky-400" />
              Journal de combat
            </div>
            <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
              {combatLog.length === 0 ? (
                <div className="text-xs text-slate-500 font-terminal">
                  Tapez une commande pour lancer la première attaque…
                </div>
              ) : (
                combatLog.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-[11px] font-terminal bg-[#090d16] px-2 py-1 border border-slate-800/80"
                  >
                    <div className="truncate">
                      <span className={item.actor === 'p1' ? 'text-amber-300 font-bold' : item.actor === 'p2' ? 'text-sky-300 font-bold' : 'text-purple-300'}>
                        {item.actor === 'p1' ? '1P' : item.actor === 'p2' ? '2P' : 'SYS'}
                      </span>{' '}
                      <span className="text-slate-200">{item.moveName}</span>{' '}
                      <span className="text-slate-500">({item.command})</span>
                    </div>
                    <div className="shrink-0 text-right">
                      {item.damage > 0 && <span className="text-orange-300 font-bold">-{item.damage}</span>}
                      {item.note && <span className="text-slate-400 ml-1.5 hidden sm:inline">{item.note}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* OFFICIAL VERIFIED COMMAND GRIMOIRE (480+ COMMANDS: LINUX / WINDOWS / CISCO) */}
        <div className="lg:col-span-7 bg-[#0f1526] border border-slate-800 p-3 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <button
              type="button"
              onClick={() => setGrimoireOpen((o) => !o)}
              className="flex items-center gap-2 text-xs font-semibold text-slate-100"
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Grimoire Officiel Vérifié ({ALL_COMMANDS.length} commandes)</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              {(settings.p1Shell === 'linux_turbo' || settings.p1Shell === 'windows_turbo') && (
                <div className="flex items-center gap-1 mr-1">
                  {(
                    settings.p1Shell === 'linux_turbo'
                      ? (['all', 'linux', 'cisco'] as const)
                      : (['all', 'windows', 'cisco'] as const)
                  ).map((os) => (
                    <button
                      key={os}
                      type="button"
                      onClick={() => setGrimoireOs(os)}
                      className={`px-2 py-1 text-[10px] font-terminal border ${
                        grimoireOs === os
                          ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                          : 'bg-[#090d16] text-slate-400 border-slate-800'
                      }`}
                    >
                      {os === 'all' ? 'CAMP + CISCO' : os.toUpperCase()}
                    </button>
                  ))}
                </div>
              )}

              {(['all', 'network', 'system', 'text', 'monitoring'] as const).map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => setGrimoireDomain(dom)}
                  className={`px-2 py-1 text-[10px] font-terminal border ${
                    grimoireDomain === dom
                      ? 'bg-slate-700 text-white border-slate-500'
                      : 'bg-[#090d16] text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {dom === 'all' ? 'Tous' : DOMAIN_META[dom].shortLabel}
                </button>
              ))}
            </div>
          </div>

          {grimoireOpen && (
            <>
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={grimoireSearch}
                  onChange={(e) => setGrimoireSearch(e.target.value)}
                  placeholder="Rechercher une commande officielle (ex: iptables, netsh, Get-Process, router ospf, awk...)"
                  className="w-full bg-[#090d16] border border-slate-800 pl-8 pr-3 py-1.5 text-xs font-terminal text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                {filteredGrimoire.map((entry) => (
                  <button
                    key={`${entry.os}-${entry.cmd}`}
                    type="button"
                    onClick={() => loadIntoP1Terminal(entry.example)}
                    className="text-left p-2 bg-[#090d16] border border-slate-800 hover:border-slate-500 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-terminal">
                      <span className="font-bold text-slate-100">
                        {entry.cmd}{' '}
                        <span className="text-[10px]" style={{ color: OS_BADGE_META[entry.os].color }}>
                          [{OS_BADGE_META[entry.os].label}]
                        </span>
                      </span>
                      <span className="text-amber-300 text-[10px]">{'★'.repeat(entry.tier)}</span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{entry.desc}</div>
                    <div className="flex items-center justify-between gap-2 mt-1 text-[10px] font-terminal">
                      <span className="text-emerald-400/90 truncate">{entry.example}</span>
                      <span className="text-slate-500 shrink-0 hidden xl:inline">
                        {getOfficialSource(entry.os, entry.cmd).split('—')[0]}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
