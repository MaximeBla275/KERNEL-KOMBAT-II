// D5 — runtime d'un combat de table (v2) : enveloppe le moteur pur
// src/shared/combat/rules.ts (même moteur que le solo et la v1) et convertit
// état + événements vers le protocole v2 (src/shared/protocol/messages.ts).
// Aucune horloge interne : tout le temps vient du paramètre `now`.
import {
  applyExecute,
  applyTyping,
  createBattle,
  isMatchDecided,
  resumeAfterPause,
  tick as tickRules,
  type BattleEvent as RulesEvent,
  type BattleState as RulesState,
  type BattleOptions,
  type RulesResult,
} from '../../src/shared/combat/rules.ts';
import {
  BattleState as V2BattleStateSchema,
  BattleEvent as V2BattleEventSchema,
  BattleId as BattleIdSchema,
  TableId as TableIdSchema,
  StageId as StageIdSchema,
  ShellPack as ShellPackSchema,
  FighterId as FighterIdSchema,
} from '../../src/shared/protocol/messages.ts';
import type { z } from 'zod';
import type { FighterId, ShellPack, StageId } from '../../src/types/game.ts';

export type V2BattleState = z.infer<typeof V2BattleStateSchema>;
export type V2BattleEvent = z.infer<typeof V2BattleEventSchema>;
export type V2BattleId = z.infer<typeof BattleIdSchema>;
export type V2TableId = z.infer<typeof TableIdSchema>;
export type V2StageId = z.infer<typeof StageIdSchema>;
export type V2ShellPack = z.infer<typeof ShellPackSchema>;
export type V2FighterId = z.infer<typeof FighterIdSchema>;

/** Identité d'un combattant (profil serveur). */
export interface FighterInfo {
  userId: string;
  name: string;
  avatar: FighterId;
  shell: ShellPack;
  isBot: boolean;
}

export type V2Side = 1 | 2;

/** Durée d'affichage de « ROUND n — FIGHT! », comme en v1. */
const ROUND_BANNER_MS = 1500;

/** Pause en cours : un combattant coupé, attendu jusqu'à `graceUntil` (D6). */
export interface BattlePause {
  side: V2Side;
  startedAt: number;
  graceUntil: number;
}

function sideToRules(side: V2Side): 'p1' | 'p2' {
  return side === 1 ? 'p1' : 'p2';
}
function rulesToSide(side: 'p1' | 'p2'): V2Side {
  return side === 'p1' ? 1 : 2;
}

/** Convertit un événement du moteur pur vers le protocole v2. */
export function toV2Event(ev: RulesEvent): V2BattleEvent | null {
  switch (ev.k) {
    case 'jab':
      return {
        k: 'jab',
        side: rulesToSide(ev.side),
        dmg: ev.dmg,
        tokens: ev.tokens,
        domain: ev.domain,
        os: ev.os,
      };
    case 'hit':
      return {
        k: 'hit',
        side: rulesToSide(ev.side),
        cmd: ev.cmd,
        move: ev.move,
        domain: ev.domain,
        os: ev.os,
        stars: ev.stars,
        dmg: ev.dmg,
        heal: ev.heal,
        shield: ev.shield,
        superCombo: ev.superCombo,
        tokens: ev.tokens,
      };
    case 'syntax':
      return { k: 'syntax', side: rulesToSide(ev.side), cmd: ev.cmd, reason: ev.reason };
    case 'overheat':
      return { k: 'overheat', side: rulesToSide(ev.side), until: ev.until };
    case 'round':
      return {
        k: 'round',
        winner: ev.winner === 'draw' ? 0 : rulesToSide(ev.winner),
        reason: ev.reason,
      };
    case 'match':
      // géré par le TableManager (battle:end), pas diffusé comme événement
      return null;
  }
}

/**
 * Un combat en cours à une table : état interne = moteur pur rules.ts,
 * exposition publique = protocole v2.
 */
export class TableBattle {
  readonly battleId: V2BattleId;
  readonly tableId: V2TableId;
  readonly stageId: StageId;
  /** moteur pur — le serveur fait autorité via lui */
  rules: RulesState;
  private readonly fighters: Record<V2Side, FighterInfo>;
  private readonly firstTypeAt: Record<V2Side, number | null> = { 1: null, 2: null };
  /** Motif (KO/TIME) de la dernière manche terminée — mémorisé AU-DELÀ du tick de fin
   * de manche : l'événement 'match' arrive dans un tick ultérieur, sans événement 'round'. */
  private readonly commandHits: Record<V2Side, number> = { 1: 0, 2: 0 };
  private lastRoundReason: 'KO' | 'TIME' | null = null;
  private readonly connected: Record<V2Side, boolean> = { 1: true, 2: true };
  private currentPause: BattlePause | null = null;
  /** temps réellement passé en pause depuis le début du match, compté au seul joueur coupé */
  private readonly pausedMs: Record<V2Side, number> = { 1: 0, 2: 0 };

  constructor(
    tableId: string,
    stageId: StageId,
    p1: FighterInfo,
    p2: FighterInfo,
    options: BattleOptions & { now: number; battleId?: string }
  ) {
    this.tableId = tableId as V2TableId;
    this.stageId = stageId;
    this.battleId = (options.battleId ?? `b_${options.now}_${Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')}`) as V2BattleId;
    this.fighters = { 1: p1, 2: p2 };
    this.rules = createBattle(
      { fighterId: p1.avatar as V2FighterId as FighterId, shell: p1.shell as V2ShellPack as ShellPack },
      { fighterId: p2.avatar as V2FighterId as FighterId, shell: p2.shell as V2ShellPack as ShellPack },
      { ...options, now: options.now }
    );
  }

  sideOf(userId: string): V2Side | null {
    if (this.fighters[1].userId === userId) return 1;
    if (this.fighters[2].userId === userId) return 2;
    return null;
  }

  fighterInfo(side: V2Side): FighterInfo {
    return this.fighters[side];
  }

  private toV2Fighter(side: V2Side): V2BattleState['p1'] {
    const info = this.fighters[side];
    const f = this.rules[sideToRules(side)];
    return {
      userId: info.userId,
      name: info.name,
      avatar: info.avatar as V2FighterId,
      shell: info.shell as V2ShellPack,
      hp: f.hp,
      maxHp: f.maxHp,
      super: f.super,
      chain: f.chain,
      overheatUntil: f.overheatUntil,
      shield: f.shield,
      rounds: f.rounds,
      prompt: f.prompt,
      isBot: info.isBot,
      connected: this.connected[side],
    };
  }

  get pause(): BattlePause | null {
    return this.currentPause;
  }

  isConnected(side: V2Side): boolean {
    return this.connected[side];
  }

  /**
   * D6 : un combattant est coupé. Le combat se met en pause, sauf si la manche décisive
   * est déjà terminée : le résultat est acquis et le match finit normalement.
   * Le délai est limité par coupure (`graceMs`) et par match (`budgetMs`) ; budget épuisé,
   * il est nul et l'appelant termine le combat aussitôt.
   */
  disconnect(side: V2Side, now: number, graceMs: number, budgetMs: number): void {
    this.connected[side] = false;
    if (this.currentPause || isMatchDecided(this.rules)) return;
    const leftMs = Math.max(0, budgetMs - this.pausedMs[side]);
    this.currentPause = { side, startedAt: now, graceUntil: now + Math.min(graceMs, leftMs) };
  }

  /** D6 : le combattant est revenu. Retourne la durée de la pause levée (0 s'il n'y en avait pas). */
  reconnect(side: V2Side, now: number): number {
    this.connected[side] = true;
    const pause = this.currentPause;
    if (!pause || pause.side !== side) return 0;
    this.currentPause = null;
    const pausedMs = Math.max(0, now - pause.startedAt);
    this.pausedMs[side] += pausedMs;
    resumeAfterPause(this.rules, pause.startedAt, now);
    // la durée de frappe mesurée ne compte pas la pause
    for (const s of [1, 2] as const) {
      const startedAt = this.firstTypeAt[s];
      if (startedAt !== null) this.firstTypeAt[s] = startedAt + pausedMs;
    }
    return pausedMs;
  }

  private v2Phase(): V2BattleState['phase'] {
    if (this.currentPause && this.rules.phase !== 'MATCH_OVER') return 'PAUSED';
    return this.rules.phase === 'FIGHT' ? 'FIGHT' : this.rules.phase === 'ROUND_END' ? 'ROUND_END' : 'MATCH_OVER';
  }

  /** État complet protocole v2 (battle:start / battle:state). */
  toV2State(): V2BattleState {
    return {
      battleId: this.battleId,
      tableId: this.tableId,
      stageId: this.stageId as V2StageId,
      round: this.rules.round,
      timer: this.rules.timerSec,
      phase: this.v2Phase(),
      banner: this.rules.banner,
      p1: this.toV2Fighter(1),
      p2: this.toV2Fighter(2),
    };
  }

  /** Mémorise le motif des manches et convertit les événements du moteur. */
  private convert(res: RulesResult): { events: V2BattleEvent[]; matchWinner: 1 | 2 | 0 | null; matchReason: 'KO' | 'TIME' | null } {
    const events: V2BattleEvent[] = [];
    let matchWinner: 1 | 2 | 0 | null = null;
    let matchReason: 'KO' | 'TIME' | null = null;
    for (const ev of res.events) {
      if (ev.k === 'round') this.lastRoundReason = ev.reason; // manche terminée : on mémorise
      if (ev.k === 'match') {
        matchWinner = ev.winner === 'draw' ? 0 : rulesToSide(ev.winner);
        // motif de la manche DÉCISIVE, mémorisé depuis le tick de fin de manche
        matchReason = this.lastRoundReason ?? 'KO';
        continue;
      }
      const v2 = toV2Event(ev);
      if (v2) events.push(v2);
    }
    return { events, matchWinner, matchReason };
  }

  /** battle:type — le serveur mesure lui-même la durée de frappe. */
  applyType(userId: string, text: string, now: number): V2BattleEvent[] {
    const side = this.sideOf(userId);
    if (!side || this.currentPause) return [];
    if (text.trim().length > 0 && this.firstTypeAt[side] === null) this.firstTypeAt[side] = now;
    const res = applyTyping(this.rules, sideToRules(side), text, now);
    return this.convert(res).events;
  }

  /** battle:exec (Entrée) — durée de frappe mesurée côté serveur. */
  applyExec(userId: string, text: string, now: number): V2BattleEvent[] {
    const side = this.sideOf(userId);
    if (!side || this.currentPause) return [];
    const typingDurationMs = this.firstTypeAt[side] !== null ? now - this.firstTypeAt[side]! : undefined;
    this.firstTypeAt[side] = null;
    const res = applyExecute(this.rules, sideToRules(side), text, now, typingDurationMs);
    if (res.events.some((event) => event.k === 'hit')) this.commandHits[side] += 1;
    return this.convert(res).events;
  }

  /**
   * Avance le temps (chrono, transitions de round, match). Retourne les événements v2
   * + `matchWinner`/`matchReason` quand le match se termine (événement 'match' du moteur,
   * dans un tick ultérieur de la fin de manche : le motif vient de lastRoundReason).
   */
  tick(now: number): { events: V2BattleEvent[]; matchWinner: 1 | 2 | 0 | null; matchReason: 'KO' | 'TIME' | null } {
    if (this.currentPause) return { events: [], matchWinner: null, matchReason: null };
    const res = tickRules(this.rules, now);
    return this.convert(res);
  }

  /**
   * Efface la bannière de début de manche après 1,5 s de combat, pause non comptée (le début
   * de manche est décalé à la reprise). Retourne true si elle vient d'être effacée.
   */
  clearRoundBanner(now: number): boolean {
    const { phase, banner, roundStartedAt } = this.rules;
    if (this.currentPause || phase !== 'FIGHT' || banner === null || now - roundStartedAt < ROUND_BANNER_MS) return false;
    this.rules.banner = null;
    return true;
  }

  commandsLanded(side: V2Side): number {
    return this.commandHits[side];
  }

  get phase(): RulesState['phase'] {
    return this.rules.phase;
  }
}
