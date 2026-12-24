import { loadSpriteSheet } from '../../engine/spriteManifestLoader';
import { recordCombatDiscovery } from '../../client/commandDex';
// Boucle de jeu 60 fps + VFX + délégation du combat au moteur pur rules.ts.
// Toute la logique (PV, dégâts, super, surchauffe, bouclier, chrono, rounds,
// K.O., égalité) vient de src/shared/combat/rules.ts — identique au serveur.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getFighterById, getStageById } from '../../data/fightersAndStages';
import { previewCommand } from '../../shared/combat/commandParser';
import { createCpu } from '../../shared/combat/cpu';
import { BATTLE } from '../../shared/combat/constants';
import {
  applyDirectHit,
  applyExecute,
  applyTyping,
  createBattle,
  tick as tickRules,
  type RulesResult,
} from '../../shared/combat/rules';
import { createArcadeCpu, type ArcadeCpu } from '../../shared/arcadeRun/cpu';
import { createTally, liveLines, rackPercent, rackPoints, tallyEvents, totalPoints } from '../../shared/arcadeRun/score';
import { t } from '../../shared/content/i18n';
import { DEFAULT_LOCAL_KEYMAP, keyToSide, loadLocalKeymap, type LocalKeymap } from '../../shared/controls/localKeymap';
import { CANVAS_W, CANVAS_H, getDomainColor, GROUND_Y, renderBattleScene } from '../../engine/pixelArtRenderer';
import { soundEngine } from '../../engine/soundEngine';
import type {
  CommandDomain,
  CommandOS,
  FighterCombatState,
  FighterId,
  GameMode,
  GameSettings,
  ParsedCommandResult,
  ProjectileVfx,
  ShellPack,
  StageId,
} from '../../types/game';
import { createSim, type BattleSim, type HudSnapshot } from './sim';
import type { MatchSummaryData } from '../BattleArena';
import { RPG_MAX_HP } from '../../shared/world/food';
import type { ArcadeBattleOptions } from './arcadeOptions';

export interface BattleLoopOptions {
  p1Id: FighterId;
  p2Id: FighterId;
  stageId: StageId;
  mode: GameMode;
  settings: GameSettings;
  opponentSkin?: string;
  expedition?: { initialHp: number; onHealth: (hp: number) => void };
  /** Parcours du mode Arcade. Sans cette option, la boucle garde son comportement habituel. */
  arcade?: ArcadeBattleOptions;
  onMatchEnd: (summary: MatchSummaryData) => void;
}

/** PV du moteur derrière le rack : il ne doit jamais tomber avant le rack lui-même. */
const RACK_DUMMY_HP = 1_000_000;

export function useBattleLoop({
  p1Id,
  p2Id,
  stageId,
  mode,
  settings,
  onMatchEnd,
  expedition,
  opponentSkin,
  arcade,
}: BattleLoopOptions) {
  const isBonusRack = mode === 'bonus_rack';
  const arcadeFight = arcade?.kind === 'fight' ? arcade : undefined;
  const arcadeRack = arcade?.kind === 'rack' ? arcade : undefined;
  const rackSeconds = arcadeRack?.seconds ?? 45;
  const p1Profile = getFighterById(p1Id);
  const p2Profile = getFighterById(p2Id);
  const skinRef = useRef<{ sheet: Awaited<ReturnType<typeof loadSpriteSheet>>; tag: string } | undefined>(undefined);
  useEffect(() => {
    skinRef.current = undefined;
    if (!opponentSkin) return;
    let active = true;
    void loadSpriteSheet('rpg_creatures').then(sheet => {
      const pose = Object.hasOwn(sheet.manifest.tags, opponentSkin) ? sheet.manifest.tags[opponentSkin] : undefined;
      if (active && pose) skinRef.current = { sheet, tag: opponentSkin };
    }).catch(() => { /* Le modèle de combat d’origine reste disponible. */ });
    return () => { active = false; };
  }, [opponentSkin]);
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

  const expeditionRef = useRef(expedition);
  expeditionRef.current = expedition;
  const lastHp = useRef(expedition?.initialHp);
  function initialSim() {
    const sim = createSim(p1Id, p2Id, expedition ? RPG_MAX_HP : settings.baseHp, settings.roundTimeSec, isBonusRack);
    if (expedition) sim.p1.displayHp = sim.p1.hp = expedition.initialHp;
    if (arcade) sim.p1.score = arcade.baseScore;
    if (arcadeFight) sim.p2.hp = sim.p2.maxHp = sim.p2.displayHp = arcadeFight.cpu.hp;
    if (arcadeRack) {
      sim.roundTimeLeft = rackSeconds;
      sim.bannerText = t('arcade.bonus.banner');
      sim.bannerSubtext = t(`arcade.bonus.banner_${arcadeRack.theme}`, { n: rackSeconds });
    }
    return sim;
  }

  // HUD snapshot state synced at ~25Hz for crisp dynamic bars without starving 60fps canvas
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    round: 1,
    timer: isBonusRack ? rackSeconds : settings.roundTimeSec === 0 ? 99 : settings.roundTimeSec,
    p1: initialSim().p1,
    p2: initialSim().p2,
    rackHp: 240,
    rackMaxHp: 240,
    nowMs: Date.now(),
    p1HitFlash: false,
    p2HitFlash: false,
    p1HealFlash: false,
    p2HealFlash: false,
  }));

  // Mutable 60fps simulation state in ref (affichage uniquement)
  const simRef = useRef<BattleSim>(
    initialSim()
  );

  const settingsRef = useRef(settings);
  const cpuBrainRef = useRef<ReturnType<typeof createCpu> | null>(null);
  const [arcadeCpu] = useState(() => (arcadeFight ? createArcadeCpu(arcadeFight.cpu, p2Id, settings.p2Shell) : null));
  const tallyRef = useRef(createTally());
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


  // Moteur de règles pur : source de vérité du combat (PV, super, rounds, chrono...).
  const rulesRef = useRef(
    (() => {
      const battle = createBattle(
        { fighterId: p1Id, shell: settings.p1Shell },
        { fighterId: p2Id, shell: settings.p2Shell, boss: arcadeFight?.boss },
        {
          now: Date.now(),
          baseHp: expedition ? RPG_MAX_HP : settings.baseHp,
          roundTimeSec: settings.roundTimeSec === 0 ? 9999 : settings.roundTimeSec,
          overheatChain: settings.maxChain,
          ...(expedition ? { roundsToWin: 1, maxRounds: 1 } : {}),
        }
      );
      if (expedition) battle.p1.hp = expedition.initialHp;
      if (arcade) battle.p2.hp = battle.p2.maxHp = arcadeFight ? arcadeFight.cpu.hp : RACK_DUMMY_HP;
      return battle;
    })()
  );

  // Miroir rules -> sim (affichage) : PV, super, chaîne, surchauffe, bouclier, rounds.
  const mirrorRules = useCallback(() => {
    const sim = simRef.current;
    const rules = rulesRef.current;
    for (const side of ['p1', 'p2'] as const) {
      const f = sim[side];
      const r = rules[side];
      f.hp = r.hp;
      f.maxHp = r.maxHp;
      f.superMeter = r.super;
      f.chainCount = r.chain;
      f.overheatUntil = r.overheatUntil;
      f.overheatDuration = r.fighterId === 'arch' ? 2100 : 2800;
      f.shieldCharges = r.shield;
      f.roundsWon = r.rounds;
    }
    if (expeditionRef.current && rules.p1.hp !== lastHp.current) {
      lastHp.current = rules.p1.hp;
      expeditionRef.current.onHealth(rules.p1.hp);
    }
    sim.round = rules.round;
    // Le rack du parcours a son propre chrono : celui du moteur ne tourne pas pendant le bonus.
    if (!arcadeRack) sim.roundTimeLeft = rules.timerSec;
  }, [arcadeRack]);

  // Mode Arcade : relève les événements du moteur pour le score, sans toucher au combat.
  const track = useCallback((run: () => RulesResult): RulesResult => {
    if (!arcadeFight) return run();
    const rules = rulesRef.current;
    const sim = simRef.current;
    const before = { p1: rules.p1.hp, p2: rules.p2.hp };
    const res = run();
    if (res.events.length > 0) {
      tallyEvents(tallyRef.current, res.events, before, { p1: rules.p1.hp, p2: rules.p2.hp }, rules.timerSec);
      sim.p1.score = arcadeFight.baseScore + totalPoints(liveLines(tallyRef.current));
    }
    return res;
  }, [arcadeFight]);

  const arcadeSummary = () => (arcade
    ? { arcade: { tally: { ...tallyRef.current }, rackPct: rackPercent(simRef.current.rackHp, simRef.current.rackMaxHp) } }
    : {});

  // Start proper arcade battle music
  useEffect(() => {
    soundEngine.unlock();
    if (arcadeFight ? arcadeFight.finalBoss : p2Id === 'gates' && !isBonusRack) {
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

  // À la reprise, rend le clavier au terminal dès que son champ est utilisable.
  const p1Locked = hud.p1.overheatUntil > hud.nowMs;
  const refocusRef = useRef(false);
  useEffect(() => {
    if (paused) {
      refocusRef.current = true;
    } else if (refocusRef.current && !p1Locked) {
      refocusRef.current = false;
      p1InputRef.current?.focus();
    }
  }, [paused, p1Locked]);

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
        if (arcadeRack) sim.p1.score = arcadeRack.baseScore + rackPoints(rackPercent(sim.rackHp, sim.rackMaxHp));
        else sim.p1.score += dmg * 120;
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

        // Mode Arcade : une commande 4★ fait sauter un serveur entier (effet seulement).
        if (arcadeRack && !isLiveJab && stars === 4 && sim.rackHp > 0) {
          soundEngine.koBoom();
          spawnFloatingText(350, GROUND_Y - 134, t('arcade.bonus.server_down'), '#fb923c', 1.1);
          for (let d = 0; d < 14; d++) {
            sim.particles.push({
              x: 348, y: GROUND_Y - 60, vx: (Math.random() - 0.2) * 190, vy: -60 - Math.random() * 120,
              size: 4 + Math.random() * 4, color: d % 3 === 0 ? '#facc15' : '#475569',
              life: 1.2, maxLife: 1.2, gravity: 240, shape: 'debris',
            });
          }
        }

        // BSOD threshold trigger!
        if (arcadeRack?.theme !== 'linux' && !sim.rackBsodTriggered && sim.rackHp <= sim.rackMaxHp * 0.55 && sim.rackHp > 0) {
          sim.rackBsodTriggered = true;
          soundEngine.bsodCrash();
          spawnFloatingText(350, GROUND_Y - 122, 'BSOD :(', '#60a5fa', 1.2, 'CRITICAL_PROCESS_DIED');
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
          const elapsed = Math.max(1, Math.round((rackSeconds - sim.roundTimeLeft) * 10) / 10);
          sim.bannerText = arcadeRack ? t('arcade.bonus.down') : 'RACK DETRUIT!';
          sim.bannerSubtext = arcadeRack ? t('arcade.bonus.down_in', { n: elapsed }) : `BSOD TOTAL EN ${elapsed}s!`;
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
              ...arcadeSummary(),
            });
          }, 2200);
        }
        return;
      }

      const defender = attackerSide === 'p1' ? sim.p2 : sim.p1;
      const defProfile = getFighterById(defender.fighterId);
      void defProfile;
      // En mode normal, les PV/rounds/K.O. sont déjà gérés par rules.ts :
      // ici on ne fait que les effets visuels à l'impact du projectile.
      const color2 = color;
      defender.pose = 'hit';
      defender.poseUntil = now + (isLiveJab ? 170 : 380);
      defender.x = Math.max(60, Math.min(420, defender.x + (attackerSide === 'p1' ? 1 : -1) * (isLiveJab ? 3 : 10)));

      if (attackerSide === 'p1') {
        sim.p2HitFlashUntil = now + 200;
        sim.totalP1Damage += rawDamage;
        if (rawDamage > sim.highestHit) sim.highestHit = rawDamage;
      } else {
        sim.p1HitFlashUntil = now + 200;
      }

      if (!isLiveJab) {
        sim.hitstop = stars >= 3 ? 0.085 : 0.03;
        sim.screenShake = Math.max(sim.screenShake, stars >= 4 ? 1.4 : stars >= 3 ? 0.9 : 0.45);
        sim.crowdCheerTimer = Math.max(sim.crowdCheerTimer, stars >= 3 ? 2.4 : 0.9);
      } else {
        sim.screenShake = Math.max(sim.screenShake, 0.18);
      }

      spawnHitParticles(defender.x, GROUND_Y - 46, color2, isLiveJab ? 5 : 12 + stars * 5, stars >= 3);
      spawnFloatingText(
        defender.x,
        GROUND_Y - (isLiveJab ? 78 : 96),
        `-${rawDamage}`,
        isLiveJab ? '#e2e8f0' : stars >= 4 ? '#facc15' : color2,
        isLiveJab ? 0.75 : stars >= 4 ? 1.25 : 1.0,
        isLiveJab ? undefined : moveName
      );
      soundEngine.hitImpact(isLiveJab ? 1 : stars);
    },
    [isBonusRack, arcadeRack, spawnFloatingText, spawnHitParticles]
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

  // Execute a full validated command on Enter! — la logique vient de rules.ts.
  const executeCommand = useCallback(
    (side: 'p1' | 'p2', rawText: string, _usedGrimoire: boolean, typingDurationMs?: number) => {
      if (pausedRef.current) return;
      const sim = simRef.current;
      const rules = rulesRef.current;
      if (sim.phase !== 'FIGHT' || rules.phase !== 'FIGHT') return;
      if (isBonusRack) {
        executeRackCommand(side, rawText, typingDurationMs);
        return;
      }
      const now = Date.now();
      const actor = side === 'p1' ? sim.p1 : sim.p2;

      if (actor.overheatUntil > now) {
        soundEngine.overheatAlarm();
        if (side === 'p1') setP1Error('CPU EN SURCHAUFFE ! Attendez le refroidissement ou une riposte.');
        return;
      }

      const perfects = tallyRef.current.perfectRounds;
      const res = track(() => applyExecute(rules, side, rawText, now, typingDurationMs));

      for (const ev of res.events) {
        if (ev.k === 'syntax') {
          soundEngine.syntaxError();
          actor.pose = 'whiff';
          actor.poseUntil = now + 380;
          spawnFloatingText(actor.x, GROUND_Y - 88, 'SYNTAX ERR!', '#f87171', 0.9, ev.cmd);
          if (side === 'p1') setP1Error(ev.reason);
          else setP2Error(ev.reason);
        } else if (ev.k === 'overheat') {
          soundEngine.overheatAlarm();
          spawnFloatingText(actor.x, GROUND_Y - 106, 'OVERHEAT!', '#fca5a5', 0.85, `${((ev.until - now) / 1000).toFixed(1)}s`);
        } else if (ev.k === 'hit') {
          if (side === 'p1') {
            sim.totalP1Commands += 1;
            recordCombatDiscovery(ev.os, ev.cmd);
          }
          actor.pose =
            ev.domain === 'monitoring'
              ? 'shield'
              : ev.domain === 'network'
                ? 'attack_network'
                : ev.domain === 'system'
                  ? 'attack_system'
                  : 'attack_text';
          actor.poseUntil = now + 480;
          actor.x = side === 'p1' ? Math.min(218, actor.x + 22) : Math.max(262, actor.x - 22);

          if (ev.shield) {
            if (side === 'p1') sim.p1HealFlashUntil = now + 350;
            else sim.p2HealFlashUntil = now + 350;
            spawnFloatingText(actor.x, GROUND_Y - 94, `+${ev.heal} HP`, '#4ade80', 1.0, 'BOUCLIER -30%');
          }

          if (ev.superCombo) {
            sim.superFlashTimer = 0.52;
            sim.superFlashOwner = side;
            sim.superFlashLabel = ev.move;
            sim.hitstop = 0.1;
          }

          spawnFloatingText(
            actor.x + actor.facing * 24,
            GROUND_Y - 112,
            ev.move,
            ev.superCombo ? '#facc15' : getDomainColor(ev.domain),
            ev.superCombo ? 1.1 : 0.9,
            `${ev.tokens} TOK · ${'★'.repeat(ev.stars)}`
          );
          soundEngine.attackLaunch(ev.domain, ev.stars, ev.superCombo);

          let projStyle: ProjectileVfx['style'] = 'hadoken';
          if (ev.os === 'cisco') projStyle = 'cisco_packet';
          else if (actor.fighterId === 'gates' || (ev.os === 'windows' && ev.domain === 'network')) projStyle = 'floppy';
          else if (ev.domain === 'system') projStyle = 'fire';
          else if (ev.domain === 'text') projStyle = 'blades';
          else if (ev.domain === 'monitoring') projStyle = 'shield_pulse';

          const targetX = side === 'p1' ? sim.p2.x : sim.p1.x;
          sim.projectiles.push({
            id: sim.nextId++,
            owner: side,
            domain: ev.domain,
            os: ev.os,
            x: actor.x + actor.facing * 28,
            y: GROUND_Y - 48,
            targetX,
            speed: (ev.superCombo ? 330 : 295) * settingsRef.current.gameSpeed,
            stars: ev.stars,
            isSuper: ev.superCombo,
            age: 0,
            color: getDomainColor(ev.domain),
            label: JSON.stringify({ dmg: ev.dmg, move: ev.move }),
            style: projStyle,
          });
        } else if (ev.k === 'round') {
          // K.O. ou TIME : rules a mis à jour rounds/phase ; on habille.
          const winnerF = ev.winner === 'draw' ? null : sim[ev.winner];
          const loserF = ev.winner === 'draw' ? null : side === 'p1' ? sim.p2 : sim.p1;
          if (winnerF && loserF) {
            loserF.pose = 'ko';
            winnerF.pose = 'victory';
            soundEngine.koBoom();
            sim.hitstop = 0.25;
            sim.screenShake = 1.9;
            sim.crowdCheerTimer = 4.0;
          }
          sim.phase = 'ROUND_END';
          sim.phaseTimer = 2.2;
          sim.bannerText = rules.banner ?? (ev.reason === 'KO' ? 'K.O.!' : 'TIME OVER!');
          sim.bannerSubtext = ev.winner === 'draw' ? 'ÉGALITÉ !' : `${getFighterById(winnerF!.fighterId).name} REMPORTE LA MANCHE ${rules.round}!`;
          if (arcadeFight && ev.winner === 'p1' && tallyRef.current.perfectRounds > perfects) sim.bannerSubtext = t('battle.perfect');
        }
      }

      mirrorRules();
    },
    [isBonusRack, spawnFloatingText, mirrorRules, arcadeFight, track]
  );

  // Mode bonus rack : mini-jeu à part (le rack a ses propres PV, hors rules.ts).
  const executeRackCommand = useCallback(
    (side: 'p1' | 'p2', rawText: string, typingDurationMs?: number) => {
      const sim = simRef.current;
      const rules = rulesRef.current;
      if (sim.phase !== 'FIGHT') return;
      const now = Date.now();
      const actor = side === 'p1' ? sim.p1 : sim.p2;
      if (actor.overheatUntil > now) return;
      const res = applyExecute(rules, side, rawText, now, typingDurationMs);
      const hit = res.events.find((e) => e.k === 'hit');
      if (res.events.some((e) => e.k === 'syntax')) {
        soundEngine.syntaxError();
        if (side === 'p1') setP1Error(res.events[0].k === 'syntax' ? res.events[0].reason : null);
        return;
      }
      if (!hit || hit.k !== 'hit') return;
      sim.totalP1Commands += 1;
      actor.pose = hit.domain === 'monitoring' ? 'shield' : 'attack_system';
      actor.poseUntil = now + 480;
      const targetX = 344;
      sim.projectiles.push({
        id: sim.nextId++,
        owner: side,
        domain: hit.domain,
        os: hit.os,
        x: actor.x + actor.facing * 28,
        y: GROUND_Y - 48,
        targetX,
        speed: 295 * settingsRef.current.gameSpeed,
        stars: hit.stars,
        isSuper: hit.superCombo,
        age: 0,
        color: getDomainColor(hit.domain),
        label: JSON.stringify({ dmg: hit.dmg, move: hit.move }),
        style: 'hadoken',
      });
      mirrorRules();
    },
    [mirrorRules]
  );
  // Trigger Tag Striker Assist (just like "ASSIST: LINUS!" in screenshot 3!)
  const callTagAssist = useCallback(
    (side: 'p1' | 'p2') => {
      if (pausedRef.current) return;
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

    },
    [isBonusRack]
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

  // Lot A — duel local 2P : frappes en direct simultanées via deux groupes de touches.
  // directHit(side) délègue au moteur pur (applyDirectHit) : mêmes règles que le jab de saisie.
  const directHit = useCallback(
    (side: 'p1' | 'p2') => {
      if (pausedRef.current) return;
      const rules = rulesRef.current;
      const res = applyDirectHit(rules, side, Date.now());
      for (const ev of res.events) {
        if (ev.k === 'jab') triggerLiveTypingClash(side, ev.domain, ev.os);
      }
      mirrorRules();
    },
    [triggerLiveTypingClash, mirrorRules]
  );

  // Groupe de touches actif en mode 'versus' (reconfigurable, persisté côté keymap/settings).
  const keymapRef = useRef<LocalKeymap>(settings.localKeymap ? { p1: [...settings.localKeymap.p1], p2: [...settings.localKeymap.p2] } : loadLocalKeymap(window.localStorage));
  useEffect(() => {
    if (settings.localKeymap) keymapRef.current = { p1: [...settings.localKeymap.p1], p2: [...settings.localKeymap.p2] };
  }, [settings.localKeymap]);

  useEffect(() => {
    if (mode !== 'versus') return;
    const pressed = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; // raccourcis navigateur/OS
      const typingInP1 = document.activeElement === p1InputRef.current;
      const side = keyToSide(e.code, keymapRef.current, typingInP1);
      if (!side) return;
      if (side === 'p2') e.preventDefault(); // flèches/pavé ne doivent pas polluer le terminal
      if (e.repeat || pressed.has(e.code)) return; // frappes discrètes : on ignore les maintiens
      pressed.add(e.code);
      directHit(side);
    };
    const onKeyUp = (e: KeyboardEvent) => { pressed.delete(e.code); };
    const onBlur = () => { pressed.clear(); }; // perte de focus : aucune touche maintenue fantôme
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [mode, directHit]);

  // IA du mode Arcade : cadence, pauses et phase 2 viennent du tableau de docs/ARCADE.md § 4.
  const stepArcadeCpu = useCallback((cpu: ArcadeCpu, nowMs: number) => {
    const sim = simRef.current;
    const rules = rulesRef.current;
    if (rules.phase !== 'FIGHT') return;
    const actions = cpu.step(nowMs, {
      hp: rules.p2.hp, maxHp: rules.p2.maxHp, shield: rules.p2.shield, super: rules.p2.super,
      overheated: rules.p2.overheatUntil > nowMs, foeHp: rules.p1.hp, foeShield: rules.p1.shield,
    }, Math.random);
    for (const action of actions) {
      if (action.k === 'phase2') {
        soundEngine.koBoom();
        sim.screenShake = Math.max(sim.screenShake, 1.4);
        spawnFloatingText(sim.p2.x, GROUND_Y - 130, t('arcade.fight.phase2'), '#f87171', 1.3);
      } else if (action.k === 'special') {
        // La jauge pleine déclenche le super combo normal du moteur : aucun dégât ajouté ici.
        rules.p2.super = BATTLE.SUPER_THRESHOLD;
        setP2Input('');
        applyTyping(rules, 'p2', '', nowMs);
        spawnFloatingText(sim.p2.x, GROUND_Y - 112, t('arcade.fight.special'), '#facc15', 1.1);
      } else if (action.k === 'type') {
        setP2Input(action.text);
        sim.p2.isTyping = true;
        sim.p2.typingCharge = Math.min(1, action.text.length / 25);
        const res = track(() => applyTyping(rules, 'p2', action.text, nowMs));
        for (const ev of res.events) {
          if (ev.k === 'jab') triggerLiveTypingClash('p2', ev.domain, ev.os);
        }
      } else {
        setP2Input('');
        executeCommand('p2', action.cmd, false, action.durationMs);
      }
    }
    if (actions.length > 0) mirrorRules();
  }, [executeCommand, mirrorRules, spawnFloatingText, track, triggerLiveTypingClash]);

  // MAIN 60FPS GAME & RENDER LOOP
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastHudSync = 0;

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
            rulesRef.current.roundStartedAt = nowMs;
            arcadeCpu?.startRound(nowMs);
            mirrorRules();
          }
        } else if (sim.phase === 'FIGHT') {
          // Chrono + rounds + égalité : le moteur pur rules.ts fait autorité.
          if (!isBonusRack) {
            const prevPhase = rulesRef.current.phase;
            const res = track(() => tickRules(rulesRef.current, nowMs));
            mirrorRules();
            sim.roundTimeLeft = rulesRef.current.timerSec;
            for (const ev of res.events) {
              if (ev.k === 'round') {
                sim.phase = 'ROUND_END';
                sim.phaseTimer = 2.2;
                sim.bannerText = rulesRef.current.banner;
                sim.bannerSubtext = ev.winner === 'draw' ? 'ÉGALITÉ !' : `${ev.winner.toUpperCase()} REMPORTE LA MANCHE!`;
                if (ev.winner !== 'draw') {
                  const w = sim[ev.winner];
                  const l = ev.winner === 'p1' ? sim.p2 : sim.p1;
                  l.pose = 'ko';
                  w.pose = 'victory';
                  soundEngine.koBoom();
                  sim.hitstop = 0.25;
                  sim.screenShake = 1.9;
                  sim.crowdCheerTimer = 4.0;
                }
              } else if (ev.k === 'match') {
                sim.phase = 'MATCH_DONE';
                soundEngine.victoryFanfare();
                onMatchEnd({
                  winner: ev.winner,
                  p1Id,
                  p2Id,
                  isBonusRack: false,
                  rackDestroyed: false,
                  rackTimeSec: null,
                  p1Rounds: rulesRef.current.p1.rounds,
                  p2Rounds: rulesRef.current.p2.rounds,
                  p1Score: sim.p1.score,
                  p1Damage: sim.totalP1Damage,
                  p1Commands: sim.totalP1Commands,
                  highestHit: sim.highestHit,
                  ...arcadeSummary(),
                });
              }
            }
            if (prevPhase === 'ROUND_END' && rulesRef.current.phase === 'FIGHT') {
              // Nouveau round : petite intro locale, chrono remis à zéro.
              sim.round = rulesRef.current.round;
              sim.phase = 'INTRO';
              sim.phaseTimer = 1.4;
              sim.bannerText = `ROUND ${rulesRef.current.round}`;
              sim.bannerSubtext = 'PRET... FIGHT!';
              sim.projectiles = [];
              sim.assists = [];
              rulesRef.current.roundStartedAt = nowMs;
              setP1Input('');
              setP2Input('');
              soundEngine.roundStart();
            }
          } else if (settingsRef.current.roundTimeSec > 0 || isBonusRack) {
            sim.roundTimeLeft = Math.max(0, sim.roundTimeLeft - rawDt);
            if (sim.roundTimeLeft <= 0) {
              if (isBonusRack) {
                sim.phase = 'MATCH_DONE';
                sim.bannerText = 'TIME OVER!';
                sim.bannerSubtext = arcadeRack ? t(`arcade.bonus.survived_${arcadeRack.theme}`) : 'LE RACK WINDOWS A SURVECU...';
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
                    ...arcadeSummary(),
                  });
                }, 1800);
              }
            }
          }

          // CPU AI Real-Time Live Typing & Dynamic Combat (in 1P Arcade mode)
          if (arcadeCpu) {
            stepArcadeCpu(arcadeCpu, nowMs);
          } else if (mode === 'arcade' && !isBonusRack && sim.p2.overheatUntil <= nowMs) {
            if (!sim.cpuTargetCmd && nowMs >= sim.cpuCooldownUntil) {
              const brain = createCpu(settingsRef.current.difficulty, settingsRef.current.p2Shell);
              cpuBrainRef.current = brain;
              sim.cpuTargetCmd = brain.pickCommand(Math.random);
              sim.cpuTypedLen = 0;
              sim.cpuNextCharAt = nowMs + 180;
              sim.p2.isTyping = true;
              sim.p2.typingCharge = 0.1;
            } else if (sim.cpuTargetCmd && nowMs >= sim.cpuNextCharAt) {
              const charDelay = cpuBrainRef.current?.profile.charDelayMs ?? 130;
              sim.cpuTypedLen += 1;
              const typedSlice = sim.cpuTargetCmd.slice(0, sim.cpuTypedLen);
              setP2Input(typedSlice);
              sim.p2.typingCharge = Math.min(1, sim.cpuTypedLen / Math.max(8, sim.cpuTargetCmd.length));
              sim.cpuNextCharAt = nowMs + Math.round(charDelay / settingsRef.current.gameSpeed);

              // Jabs live pendant la frappe : via le moteur partagé rules.ts.
              if (!isBonusRack) {
                const res = applyTyping(rulesRef.current, 'p2', typedSlice, nowMs);
                for (const ev of res.events) {
                  if (ev.k === 'jab') triggerLiveTypingClash('p2', ev.domain, ev.os);
                }
                mirrorRules();
              }

              if (sim.cpuTypedLen >= sim.cpuTargetCmd.length) {
                const cmdToRun = sim.cpuTargetCmd;
                sim.cpuTargetCmd = '';
                sim.cpuTypedLen = 0;
                setP2Input('');
                executeCommand('p2', cmdToRun, false, cmdToRun.length * charDelay);
                sim.cpuCooldownUntil = nowMs + Math.round((cpuBrainRef.current?.nextPauseMs(Math.random) ?? 1500) / settingsRef.current.gameSpeed);
              }
            }
          }
        } else if (sim.phase === 'ROUND_END') {
          // rules.ts fait autorité : on fait avancer le moteur pour passer
          // ROUND_END -> FIGHT (nouvelle manche) ou MATCH_OVER (fin du match).
          // (tick n'est plus appelé dans la branche FIGHT tant que sim.phase != FIGHT)
          sim.phaseTimer -= rawDt;
          const resEnd = tickRules(rulesRef.current, nowMs);
          mirrorRules();
          for (const ev of resEnd.events) {
            if (ev.k === 'match') {
              sim.phase = 'MATCH_DONE';
              soundEngine.victoryFanfare();
              onMatchEnd({
                winner: ev.winner,
                p1Id,
                p2Id,
                isBonusRack: false,
                rackDestroyed: false,
                rackTimeSec: null,
                p1Rounds: rulesRef.current.p1.rounds,
                p2Rounds: rulesRef.current.p2.rounds,
                p1Score: sim.p1.score,
                p1Damage: sim.totalP1Damage,
                p1Commands: sim.totalP1Commands,
                highestHit: sim.highestHit,
                ...arcadeSummary(),
              });
            }
          }
          if (rulesRef.current.phase === 'FIGHT') {
            // Nouvelle manche : petite intro locale, chrono remis à zéro.
            sim.round = rulesRef.current.round;
            sim.phase = 'INTRO';
            sim.phaseTimer = 1.4;
            sim.bannerText = `ROUND ${rulesRef.current.round}`;
            sim.bannerSubtext = 'PRET... FIGHT!';
            sim.projectiles = [];
            sim.assists = [];
            rulesRef.current.roundStartedAt = nowMs;
            setP1Input('');
            setP2Input('');
            soundEngine.roundStart();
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
              opponentSkin: skinRef.current,
              assists: sim.assists,
              isBonusRack,
              rackHp: sim.rackHp,
              rackMaxHp: sim.rackMaxHp,
              rackHitFlash: sim.rackHitFlash,
              rackShake: sim.rackShake,
              rackTheme: arcadeRack?.theme,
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
    p2Id,
    stageId,
    triggerLiveTypingClash,
    mirrorRules,
    arcadeCpu,
    stepArcadeCpu,
    track,
  ]);


  // Frappe en direct d'un côté (humain ou CPU) : délègue les jabs à rules.ts.
  const applyTypingFor = useCallback(
    (side: 'p1' | 'p2', text: string) => {
      if (pausedRef.current) return;
      const rules = rulesRef.current;
      const sim = simRef.current;
      if (rules.phase !== 'FIGHT' || sim.phase !== 'FIGHT') return;
      const res = track(() => applyTyping(rules, side, text, Date.now()));
      for (const ev of res.events) {
        if (ev.k === 'jab') triggerLiveTypingClash(side, ev.domain, ev.os);
      }
      mirrorRules();
    },
    [triggerLiveTypingClash, mirrorRules, track]
  );

  return {
    canvasRef,
    simRef,
    rulesRef,
    hud,
    paused,
    setPaused,
    p1InputRef,
    p2InputRef,
    p1Input, setP1Input,
    p2Input, setP2Input,
    p1History, setP1History,
    p1HistIdx, setP1HistIdx,
    p1Error, setP1Error,
    p2Error, setP2Error,
    p1TypeStartRef,
    p1UsedGrimoireRef,
    p2TypeStartRef,
    p1Preview,
    p2Preview,
    executeCommand,
    applyTypingFor,
    directHit,
    callTagAssist,
    mirrorRules,
    isBonusRack,
    p1Profile,
    p2Profile,
    stageProfile,
  };
}
