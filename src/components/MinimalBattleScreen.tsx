import React, { useEffect, useRef, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { previewCommand } from '../shared/combat/commandParser';
import {
  CANVAS_H,
  CANVAS_W,
  GROUND_Y,
  getDomainColor,
  renderBattleScene,
  RenderSceneState,
} from '../engine/pixelArtRenderer';
import { soundEngine } from '../engine/soundEngine';
import { initAttachedSpritesheets } from '../engine/spriteSheetLoader';
import {
  CommandDomain,
  FighterCombatState,
  ParticleVfx,
  ProjectileVfx,
  ShellPack,
} from '../types/game';
import {
  NetBattleAttackEvent,
  NetBattleFighter,
  NetBattleState,
  UserProfile,
} from '../types/multiplayer';
import { FighterPortrait } from './FighterPortrait';

interface MinimalBattleScreenProps {
  me: UserProfile;
  battle: NetBattleState;
  lastAttackEvent: NetBattleAttackEvent | null;
  attackEventSeq: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onTyping: (text: string) => void;
  onExecute: (text: string, typingDurationMs?: number) => void;
  onLeave: () => void;
}

const PROMPT_PREFIX: Record<ShellPack, string> = {
  linux: 'root@linux:~$',
  linux_turbo: 'root@linux-ios#',
  windows: 'PS C:\\>',
  windows_turbo: 'PS C:\\ios#',
};

function createLocalFighter(net: NetBattleFighter, side: 'p1' | 'p2'): FighterCombatState {
  const baseX = side === 'p1' ? 126 : CANVAS_W - 126;
  return {
    fighterId: net.avatarId,
    assistId: net.avatarId,
    hp: net.hp,
    maxHp: net.maxHp,
    displayHp: net.hp,
    superMeter: net.superMeter,
    assistCooldownUntil: 0,
    chainCount: net.chainCount,
    overheatUntil: net.overheatUntil,
    overheatDuration: net.overheatDuration,
    shieldCharges: net.shieldCharges,
    pose: 'idle',
    poseUntil: 0,
    x: baseX,
    baseX,
    facing: side === 'p1' ? 1 : -1,
    isTyping: false,
    typingCharge: 0,
    typingDomain: 'system',
    comboHits: 0,
    comboResetAt: 0,
    lastCommands: [],
    lastCommandOs: null,
    roundsWon: net.roundsWon,
    score: 0,
    totalDamageDealt: 0,
    commandsExecuted: 0,
    maxStarsLanded: 0,
  };
}

export function MinimalBattleScreen({
  me,
  battle,
  lastAttackEvent,
  attackEventSeq,
  audioEnabled,
  onToggleAudio,
  onTyping,
  onExecute,
  onLeave,
}: MinimalBattleScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const mySide: 'p1' | 'p2' | null =
    me.id === battle.p1.userId ? 'p1' : me.id === battle.p2.userId ? 'p2' : null;

  const [myInput, setMyInput] = useState('');
  const typingStartRef = useRef<number | null>(null);

  // Smooth trailing health bars for dynamic SF2 drain effect
  const [p1TrailHp, setP1TrailHp] = useState(battle.p1.hp);
  const [p2TrailHp, setP2TrailHp] = useState(battle.p2.hp);
  const [p1HitFlash, setP1HitFlash] = useState(false);
  const [p2HitFlash, setP2HitFlash] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const prevHpRef = useRef({ p1: battle.p1.hp, p2: battle.p2.hp });
  const battleRef = useRef(battle);
  battleRef.current = battle;

  // Mutable 60fps canvas scene state
  const sceneRef = useRef<RenderSceneState>({
    stageId: battle.stageId,
    time: 0,
    camX: 0,
    p1: createLocalFighter(battle.p1, 'p1'),
    p2: createLocalFighter(battle.p2, 'p2'),
    assists: [],
    isBonusRack: false,
    rackHp: 0,
    rackMaxHp: 100,
    rackHitFlash: 0,
    rackShake: 0,
    projectiles: [],
    particles: [],
    floatingTexts: [],
    screenShake: 0,
    superFlashTimer: 0,
    superFlashOwner: null,
    superFlashLabel: '',
    crowdCheerTimer: 0,
    bannerText: battle.bannerText,
    bannerSubtext: null,
  });

  const hitstopRef = useRef(0);
  const prevMatchIdRef = useRef(battle.matchId);
  const prevRoundRef = useRef(battle.round);

  // Preload attached spritesheets & start arcade battle music
  useEffect(() => {
    initAttachedSpritesheets();
    soundEngine.unlock();
    const isBoss = battle.p2.avatarId === 'gates' || battle.p2.isBot;
    const isTurbo =
      battle.p1.shell === 'linux_turbo' ||
      battle.p1.shell === 'windows_turbo' ||
      battle.p2.shell === 'linux_turbo' ||
      battle.p2.shell === 'windows_turbo';
    soundEngine.setMusicTrack(isBoss ? 'boss' : isTurbo ? 'turbo_battle' : 'battle');
    return () => {
      soundEngine.setMusicTrack('select');
    };
  }, [battle.matchId, battle.p2.avatarId, battle.p2.isBot, battle.p1.shell, battle.p2.shell]);

  // Keep player prompt focused during FIGHT
  useEffect(() => {
    if (mySide && battle.phase === 'FIGHT') {
      inputRef.current?.focus();
    }
  }, [mySide, battle.phase, battle.round]);

  // Sync authoritative server state into local 60fps scene & trailing HP bars
  useEffect(() => {
    const s = sceneRef.current;

    if (prevMatchIdRef.current !== battle.matchId || prevRoundRef.current !== battle.round) {
      prevMatchIdRef.current = battle.matchId;
      prevRoundRef.current = battle.round;
      s.stageId = battle.stageId;
      s.p1 = createLocalFighter(battle.p1, 'p1');
      s.p2 = createLocalFighter(battle.p2, 'p2');
      s.projectiles = [];
      s.particles = [];
      s.floatingTexts = [];
      setP1TrailHp(battle.p1.hp);
      setP2TrailHp(battle.p2.hp);
      prevHpRef.current = { p1: battle.p1.hp, p2: battle.p2.hp };
      setMyInput('');
      typingStartRef.current = null;
      soundEngine.roundStart();
    }

    s.stageId = battle.stageId;
    s.bannerText = battle.bannerText;

    // Detect HP drops for hit flash
    if (battle.p1.hp < prevHpRef.current.p1) {
      setP1HitFlash(true);
      window.setTimeout(() => setP1HitFlash(false), 180);
    }
    if (battle.p2.hp < prevHpRef.current.p2) {
      setP2HitFlash(true);
      window.setTimeout(() => setP2HitFlash(false), 180);
    }
    prevHpRef.current = { p1: battle.p1.hp, p2: battle.p2.hp };

    // Sync fighter fields + live typing charge/advance while typing
    const syncSide = (local: FighterCombatState, net: NetBattleFighter) => {
      local.fighterId = net.avatarId;
      local.hp = net.hp;
      local.maxHp = net.maxHp;
      local.superMeter = net.superMeter;
      local.chainCount = net.chainCount;
      local.overheatUntil = net.overheatUntil;
      local.overheatDuration = net.overheatDuration;
      local.shieldCharges = net.shieldCharges;
      local.roundsWon = net.roundsWon;

      const typed = net.livePrompt.trim();
      local.isTyping = typed.length > 0 && battle.phase === 'FIGHT';
      if (local.isTyping) {
        const preview = previewCommand(typed, net.avatarId, net.shell);
        const tokLen = preview?.tokens.length ?? 0;
        local.typingCharge = Math.min(1, (tokLen + typed.length / 26) / 4.5);
        local.typingDomain = preview?.domain ?? 'system';
      } else {
        local.typingCharge = 0;
      }

      if (battle.phase === 'ROUND_END' || battle.phase === 'MATCH_OVER') {
        if (net.hp <= 0) {
          local.pose = 'ko';
          local.poseUntil = Date.now() + 5000;
        } else if (
          (battle.winnerSide === 'p1' && local.facing === 1) ||
          (battle.winnerSide === 'p2' && local.facing === -1)
        ) {
          local.pose = 'victory';
          local.poseUntil = Date.now() + 5000;
        }
      }
    };

    syncSide(s.p1, battle.p1);
    syncSide(s.p2, battle.p2);
  }, [battle]);

  // Smoothly drain trailing red/yellow HP bars & refresh overheat progress bar
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(Date.now());
      setP1TrailHp((prev) => {
        const target = battleRef.current.p1.hp;
        if (prev <= target) return target;
        return Math.max(target, prev - Math.max(0.8, (prev - target) * 0.14));
      });
      setP2TrailHp((prev) => {
        const target = battleRef.current.p2.hp;
        if (prev <= target) return target;
        return Math.max(target, prev - Math.max(0.8, (prev - target) * 0.14));
      });
    }, 40);
    return () => window.clearInterval(id);
  }, []);

  // Spawn instant visual & audio feedback on every server battle:attack event (live jabs + full specials)
  useEffect(() => {
    if (!lastAttackEvent || attackEventSeq === 0) return;
    if (lastAttackEvent.matchId !== battleRef.current.matchId) return;

    const s = sceneRef.current;
    const now = Date.now();
    const attacker = lastAttackEvent.attacker === 'p1' ? s.p1 : s.p2;
    const defender = lastAttackEvent.attacker === 'p1' ? s.p2 : s.p1;
    const dir = attacker.facing;
    const color = getDomainColor(lastAttackEvent.domain);

    const spawnParticles = (x: number, y: number, count: number, col: string, speed = 135) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.85) * speed;
        const p: ParticleVfx = {
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 30,
          color: i % 3 === 0 ? '#ffffff' : col,
          size: 2 + Math.floor(Math.random() * 3),
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
        };
        s.particles.push(p);
      }
    };

    // Live typing jab while building a command!
    if (lastAttackEvent.isLiveJab) {
      attacker.pose = 'jab';
      attacker.poseUntil = now + 220;
      attacker.x = attacker.baseX + dir * 32;
      defender.pose = 'hit';
      defender.poseUntil = now + 180;
      attacker.comboHits = attacker.comboResetAt > now ? attacker.comboHits + 1 : 1;
      attacker.comboResetAt = now + 2400;
      s.screenShake = Math.max(s.screenShake, 0.28);
      spawnParticles(defender.x, GROUND_Y - 44, 6, color, 110);
      soundEngine.liveTokenJab();
      return;
    }

    // Syntax error whiff
    if (!lastAttackEvent.valid) {
      attacker.pose = 'whiff';
      attacker.poseUntil = now + 450;
      spawnParticles(attacker.x, GROUND_Y - 40, 8, '#f87171', 90);
      soundEngine.syntaxError();
      return;
    }

    // Valid command attack!
    const poseMap: Record<CommandDomain, FighterCombatState['pose']> = {
      network: 'attack_network',
      system: 'attack_system',
      text: 'attack_text',
      monitoring: 'shield',
    };
    attacker.pose = poseMap[lastAttackEvent.domain];
    attacker.poseUntil = now + 620;
    attacker.x = attacker.baseX + dir * (lastAttackEvent.stars >= 3 ? 54 : 36);

    if (lastAttackEvent.isSuperCombo) {
      s.superFlashTimer = 0.65;
      s.superFlashOwner = lastAttackEvent.attacker;
      s.superFlashLabel = lastAttackEvent.moveName;
      s.crowdCheerTimer = Math.max(s.crowdCheerTimer, 2.2);
    } else if (lastAttackEvent.stars >= 3) {
      s.crowdCheerTimer = Math.max(s.crowdCheerTimer, 1.3);
    }

    soundEngine.attackLaunch(
      lastAttackEvent.domain,
      lastAttackEvent.stars,
      lastAttackEvent.isSuperCombo
    );

    if (lastAttackEvent.heal > 0 || lastAttackEvent.grantsShield) {
      spawnParticles(attacker.x, GROUND_Y - 44, 16, '#c084fc', 110);
    }

    if (lastAttackEvent.damage > 0) {
      const styleMap: Record<CommandDomain, NonNullable<ProjectileVfx['style']>> = {
        network: lastAttackEvent.os === 'cisco' ? 'cisco_packet' : 'hadoken',
        system: attacker.fighterId === 'gates' ? 'floppy' : 'fire',
        text: 'blades',
        monitoring: 'shield_pulse',
      };
      const proj: ProjectileVfx = {
        id: now + Math.floor(Math.random() * 10000),
        owner: lastAttackEvent.attacker,
        os: lastAttackEvent.os,
        x: attacker.x + dir * 28,
        y: GROUND_Y - 46,
        speed: lastAttackEvent.isSuperCombo ? 330 : 285,
        targetX: defender.x,
        color,
        style: attacker.fighterId === 'bsod' ? 'bsod_wave' : styleMap[lastAttackEvent.domain],
        domain: lastAttackEvent.domain,
        stars: lastAttackEvent.stars,
        age: 0,
        label: '',
        isSuper: lastAttackEvent.isSuperCombo,
      };
      s.projectiles.push(proj);
    }
  }, [lastAttackEvent, attackEventSeq]);

  // 60 FPS full-screen canvas loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const s = sceneRef.current;
      const now = Date.now();

      if (hitstopRef.current > 0) {
        hitstopRef.current = Math.max(0, hitstopRef.current - rawDt);
      } else {
        s.time += rawDt;
        s.screenShake = Math.max(0, s.screenShake - rawDt * 2.8);
        s.superFlashTimer = Math.max(0, s.superFlashTimer - rawDt);
        s.crowdCheerTimer = Math.max(0, s.crowdCheerTimer - rawDt);

        // Smooth dynamic camera parallax tracking fighters
        const midX = (s.p1.x + s.p2.x) * 0.5;
        const targetCam = Math.max(-34, Math.min(34, (midX - CANVAS_W / 2) * 0.45));
        s.camX += (targetCam - s.camX) * Math.min(1, rawDt * 5);

        // Smooth fighter positioning & dynamic charging while typing
        const updateFighter = (f: FighterCombatState) => {
          if (f.poseUntil > 0 && now > f.poseUntil && f.pose !== 'ko' && f.pose !== 'victory') {
            f.pose = 'idle';
            f.poseUntil = 0;
          }
          const targetX =
            f.pose === 'idle' || f.pose === 'charge' || f.pose === 'advance'
              ? f.baseX + (f.isTyping ? f.facing * (14 + f.typingCharge * 28) : 0)
              : f.baseX;
          f.x += (targetX - f.x) * Math.min(1, rawDt * 6.5);

          if (f.pose === 'idle' && f.isTyping) {
            f.pose = f.typingCharge > 0.45 ? 'charge' : 'advance';
          } else if ((f.pose === 'charge' || f.pose === 'advance') && !f.isTyping) {
            f.pose = 'idle';
          }
        };
        updateFighter(s.p1);
        updateFighter(s.p2);

        // Update projectiles & trigger impact effects on hit
        const remainingProjs: ProjectileVfx[] = [];
        for (const pr of s.projectiles) {
          const dir = pr.owner === 'p1' ? 1 : -1;
          pr.x += dir * pr.speed * rawDt;
          pr.age += rawDt;
          const targetFighter = pr.owner === 'p1' ? s.p2 : s.p1;
          const attackerFighter = pr.owner === 'p1' ? s.p1 : s.p2;
          const reached = dir > 0 ? pr.x >= targetFighter.x - 16 : pr.x <= targetFighter.x + 16;

          if (reached) {
            targetFighter.pose = targetFighter.hp <= 0 ? 'ko' : 'hit';
            targetFighter.poseUntil = now + (pr.isSuper ? 650 : 380);
            targetFighter.x -= targetFighter.facing * (pr.isSuper ? 26 : 14);
            attackerFighter.comboHits =
              attackerFighter.comboResetAt > now ? attackerFighter.comboHits + 1 : 1;
            attackerFighter.comboResetAt = now + 2600;
            hitstopRef.current = pr.isSuper ? 0.1 : 0.045;
            s.screenShake = Math.max(s.screenShake, pr.isSuper ? 1.0 : 0.45 + pr.stars * 0.12);

            soundEngine.hitImpact(pr.stars);
            if (targetFighter.hp <= 0) {
              soundEngine.koBoom();
              s.crowdCheerTimer = 3.0;
            }

            const count = pr.isSuper ? 28 : 14;
            for (let i = 0; i < count; i++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 45 + Math.random() * (pr.isSuper ? 185 : 125);
              s.particles.push({
                x: targetFighter.x,
                y: pr.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd - 35,
                color: i % 3 === 0 ? '#facc15' : pr.color,
                size: pr.isSuper ? 3 : 2,
                life: 0.35 + Math.random() * 0.35,
                maxLife: 0.7,
              });
            }
          } else if (pr.x > -40 && pr.x < CANVAS_W + 40) {
            remainingProjs.push(pr);
          }
        }
        s.projectiles = remainingProjs;

        // Update particles
        s.particles = s.particles
          .map((pt) => ({
            ...pt,
            x: pt.x + pt.vx * rawDt,
            y: pt.y + pt.vy * rawDt,
            vy: pt.vy + 220 * rawDt,
            life: pt.life - rawDt,
          }))
          .filter((pt) => pt.life > 0);
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderBattleScene(ctx, s, now);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleInputChange = (val: string) => {
    setMyInput(val);
    if (typingStartRef.current === null && val.trim().length > 0) {
      typingStartRef.current = Date.now();
    }
    if (val.trim().length === 0) {
      typingStartRef.current = null;
    }
    soundEngine.keyClick();
    onTyping(val);
  };

  const handleInputSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cmd = myInput.trim();
    if (!cmd || battle.phase !== 'FIGHT') return;
    const dur = typingStartRef.current ? Date.now() - typingStartRef.current : undefined;
    onExecute(cmd, dur);
    setMyInput('');
    typingStartRef.current = null;
  };

  const p1Pct = Math.max(0, Math.min(100, (battle.p1.hp / Math.max(1, battle.p1.maxHp)) * 100));
  const p2Pct = Math.max(0, Math.min(100, (battle.p2.hp / Math.max(1, battle.p2.maxHp)) * 100));
  const p1TrailPct = Math.max(0, Math.min(100, (p1TrailHp / Math.max(1, battle.p1.maxHp)) * 100));
  const p2TrailPct = Math.max(0, Math.min(100, (p2TrailHp / Math.max(1, battle.p2.maxHp)) * 100));

  const p1OverheatPct =
    battle.p1.overheatUntil > nowTick && battle.p1.overheatDuration > 0
      ? Math.max(0, Math.min(100, ((battle.p1.overheatUntil - nowTick) / battle.p1.overheatDuration) * 100))
      : 0;
  const p2OverheatPct =
    battle.p2.overheatUntil > nowTick && battle.p2.overheatDuration > 0
      ? Math.max(0, Math.min(100, ((battle.p2.overheatUntil - nowTick) / battle.p2.overheatDuration) * 100))
      : 0;

  const myOverheated =
    (mySide === 'p1' && p1OverheatPct > 0) || (mySide === 'p2' && p2OverheatPct > 0);

  return (
    <div className="fixed inset-0 w-screen h-screen overflow-hidden bg-black select-none">
      {/* 100% FULL-SCREEN MULTI-LAYER PARALLAX ARENA */}
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="pixel-canvas w-full h-full object-cover"
      />

      {/* TOP OVERLAY: P1 HEALTH BAR | CENTER TIMER | P2 HEALTH BAR */}
      <div className="absolute top-0 inset-x-0 z-20 px-3 sm:px-6 pt-3 pointer-events-none">
        <div className="max-w-7xl mx-auto grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-4">
          {/* PLAYER 1 BAR (LEFT) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="border-2 border-amber-400 bg-slate-950/90 shrink-0 shadow-lg">
              <FighterPortrait fighterId={battle.p1.avatarId} size={46} />
            </div>
            <div className="flex-1 min-w-0">
              <div
                className={`relative h-6 sm:h-7 bg-[#1b070a] border-2 shadow-lg overflow-hidden ${
                  p1HitFlash ? 'border-white' : 'border-amber-300'
                }`}
              >
                {/* Trailing red drain bar */}
                <div
                  className="absolute inset-y-0 right-0 bg-red-600 transition-[width] duration-75"
                  style={{ width: `${p1TrailPct}%` }}
                />
                {/* Actual yellow/green HP bar (drains toward center SF2-style) */}
                <div
                  className={`absolute inset-y-0 right-0 transition-[width] duration-150 ${
                    p1Pct <= 25
                      ? 'bg-gradient-to-l from-red-500 to-orange-400'
                      : 'bg-gradient-to-l from-amber-300 via-yellow-400 to-lime-400'
                  }`}
                  style={{ width: `${p1Pct}%` }}
                />
                {/* Gloss stripe */}
                <div className="absolute top-0 inset-x-0 h-1.5 bg-white/25" />
              </div>

              {/* Round Win Dots (no text!) */}
              <div className="flex items-center justify-end gap-1.5 mt-1.5">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={`w-3 h-3 border ${
                      battle.p1.roundsWon > idx
                        ? 'bg-amber-400 border-amber-200 shadow-[0_0_6px_#facc15]'
                        : 'bg-slate-950/80 border-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* CENTER MATCH TIMER */}
          <div className="flex flex-col items-center">
            <div className="px-3 sm:px-4 py-1.5 bg-[#090d17]/90 border-2 border-amber-400 shadow-[0_0_16px_rgba(250,204,21,0.35)]">
              <span
                className={`font-arcade text-xl sm:text-3xl tracking-wider ${
                  battle.timerSec <= 15 ? 'text-red-400 animate-pulse' : 'text-amber-300'
                }`}
              >
                {String(Math.max(0, battle.timerSec)).padStart(2, '0')}
              </span>
            </div>
          </div>

          {/* PLAYER 2 BAR (RIGHT) */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex-1 min-w-0">
              <div
                className={`relative h-6 sm:h-7 bg-[#1b070a] border-2 shadow-lg overflow-hidden ${
                  p2HitFlash ? 'border-white' : 'border-sky-300'
                }`}
              >
                {/* Trailing red drain bar */}
                <div
                  className="absolute inset-y-0 left-0 bg-red-600 transition-[width] duration-75"
                  style={{ width: `${p2TrailPct}%` }}
                />
                {/* Actual yellow/green HP bar (mirrored left-to-right from center) */}
                <div
                  className={`absolute inset-y-0 left-0 transition-[width] duration-150 ${
                    p2Pct <= 25
                      ? 'bg-gradient-to-r from-red-500 to-orange-400'
                      : 'bg-gradient-to-r from-amber-300 via-yellow-400 to-lime-400'
                  }`}
                  style={{ width: `${p2Pct}%` }}
                />
                <div className="absolute top-0 inset-x-0 h-1.5 bg-white/25" />
              </div>

              {/* Round Win Dots */}
              <div className="flex items-center justify-start gap-1.5 mt-1.5">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={`w-3 h-3 border ${
                      battle.p2.roundsWon > idx
                        ? 'bg-amber-400 border-amber-200 shadow-[0_0_6px_#facc15]'
                        : 'bg-slate-950/80 border-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="border-2 border-sky-400 bg-slate-950/90 shrink-0 shadow-lg">
              <FighterPortrait fighterId={battle.p2.avatarId} size={46} />
            </div>
          </div>
        </div>
      </div>

      {/* SUBTLE ICON-ONLY CONTROLS (TOP CORNERS, ZERO TEXT) */}
      <div className="absolute top-3 right-3 z-30 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onToggleAudio}
          className="p-2 bg-black/70 border border-slate-700 text-slate-300 hover:text-white hover:border-amber-400 transition-colors"
          aria-label="Audio"
        >
          {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="p-2 bg-black/70 border border-slate-700 text-slate-300 hover:text-red-400 hover:border-red-400 transition-colors"
          aria-label="Retour au salon"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* BOTTOM OVERLAY: STRICT 50/50 SPLIT — LEFT = P1 PROMPT, RIGHT = P2 PROMPT, NOTHING ELSE */}
      <div className="absolute bottom-0 inset-x-0 z-20 grid grid-cols-2 bg-black/85 backdrop-blur-sm border-t-2 border-slate-700">
        {/* LEFT HALF: PLAYER 1 PROMPT */}
        <div className="relative border-r border-slate-700 px-3 sm:px-4 py-3 flex items-center gap-2 min-w-0">
          {p1OverheatPct > 0 && (
            <div
              className="absolute top-0 left-0 h-1 bg-red-500 transition-[width] duration-75"
              style={{ width: `${p1OverheatPct}%` }}
            />
          )}
          <span
            className="font-terminal text-xs sm:text-sm font-bold shrink-0"
            style={{ color: p1OverheatPct > 0 ? '#f87171' : battle.p1.color || '#4ade80' }}
          >
            {battle.p1.username} {PROMPT_PREFIX[battle.p1.shell]}
          </span>
          {mySide === 'p1' ? (
            <form onSubmit={handleInputSubmit} className="flex-1 min-w-0">
              <input
                ref={inputRef}
                type="text"
                value={myInput}
                onChange={(e) => handleInputChange(e.target.value)}
                disabled={battle.phase !== 'FIGHT' || myOverheated}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder=""
                aria-label="Prompt Joueur 1"
                className="w-full bg-transparent text-slate-100 font-terminal text-xs sm:text-sm outline-none disabled:opacity-40"
              />
            </form>
          ) : (
            <div className="flex-1 min-w-0 font-terminal text-xs sm:text-sm text-slate-200 truncate">
              {battle.p1.livePrompt}
              <span className="inline-block w-2 h-3.5 bg-amber-400/80 align-middle ml-0.5 animate-pulse" />
            </div>
          )}
        </div>

        {/* RIGHT HALF: PLAYER 2 PROMPT */}
        <div className="relative px-3 sm:px-4 py-3 flex items-center gap-2 min-w-0">
          {p2OverheatPct > 0 && (
            <div
              className="absolute top-0 left-0 h-1 bg-red-500 transition-[width] duration-75"
              style={{ width: `${p2OverheatPct}%` }}
            />
          )}
          <span
            className="font-terminal text-xs sm:text-sm font-bold shrink-0"
            style={{ color: p2OverheatPct > 0 ? '#f87171' : battle.p2.color || '#38bdf8' }}
          >
            {battle.p2.username} {PROMPT_PREFIX[battle.p2.shell]}
          </span>
          {mySide === 'p2' ? (
            <form onSubmit={handleInputSubmit} className="flex-1 min-w-0">
              <input
                ref={inputRef}
                type="text"
                value={myInput}
                onChange={(e) => handleInputChange(e.target.value)}
                disabled={battle.phase !== 'FIGHT' || myOverheated}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder=""
                aria-label="Prompt Joueur 2"
                className="w-full bg-transparent text-slate-100 font-terminal text-xs sm:text-sm outline-none disabled:opacity-40"
              />
            </form>
          ) : (
            <div className="flex-1 min-w-0 font-terminal text-xs sm:text-sm text-slate-200 truncate">
              {battle.p2.livePrompt}
              <span className="inline-block w-2 h-3.5 bg-sky-400/80 align-middle ml-0.5 animate-pulse" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
