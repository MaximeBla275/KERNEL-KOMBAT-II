// KERNEL KOMBAT II — moteur de règles du combat, 100 % pur.
// Utilisé à l'identique par le serveur (en ligne) et par le solo (navigateur).
// Aucune horloge interne : tout le temps vient du paramètre `now` (ms).

import type { CommandDomain, CommandOS, FighterId, ShellPack } from '../../types/game.ts';
import { getFighterById } from '../fighters.ts';
import { parseCommand, previewCommand } from './commandParser.ts';
import { BATTLE, type BattlePhase, type Side, type Winner } from './constants.ts';

export interface BattleFighterState {
  fighterId: FighterId;
  shell: ShellPack;
  hp: number;
  maxHp: number;
  super: number; // 0..100
  chain: number;
  overheatUntil: number; // ms (époque du now appelant)
  shield: number;
  rounds: number;
  prompt: string; // frappe en cours (live prompt)
  boss?: boolean; // version boss du perso (mode Arcade), transmise au parser
}

export interface BattleOptions {
  baseHp?: number;
  roundTimeSec?: number;
  roundsToWin?: number;
  maxRounds?: number;
  /** commandes d'affilée avant surchauffe (99 = illimité) */
  overheatChain?: number;
}

export interface BattleState {
  round: number;
  timerSec: number;
  phase: BattlePhase;
  banner: string | null;
  winnerSide?: Winner;
  roundStartedAt: number; // ms
  roundEndsAt: number; // ms (0 = pas de fin de round en attente)
  p1: BattleFighterState;
  p2: BattleFighterState;
  // historique par côté pour le parser (répétition, cross-OS)
  lastCmds: Record<Side, string[]>;
  lastOs: Record<Side, CommandOS | null>;
  lastTokCount: Record<Side, number>;
  opts: Required<BattleOptions>;
}

export type BattleEvent =
  | { k: 'jab'; side: Side; dmg: number; tokens: number; domain: CommandDomain; os: CommandOS }
  | {
      k: 'hit';
      side: Side;
      cmd: string;
      move: string;
      domain: CommandDomain;
      os: CommandOS;
      stars: 1 | 2 | 3 | 4;
      dmg: number;
      heal: number;
      shield: boolean;
      superCombo: boolean;
      tokens: number;
    }
  | { k: 'syntax'; side: Side; cmd: string; reason: string }
  | { k: 'overheat'; side: Side; until: number }
  | { k: 'round'; winner: Winner; reason: 'KO' | 'TIME' }
  | { k: 'match'; winner: Winner };

export interface RulesResult {
  state: BattleState;
  events: BattleEvent[];
}

export interface BattleFighterInit {
  fighterId: FighterId;
  shell: ShellPack;
  boss?: boolean;
}

function stripControl(text: string): string {
  return text.replace(/[\x00-\x1F\x7F]/g, '');
}

function sanitize(text: string, maxLen: number): string {
  return stripControl(text).trim().slice(0, maxLen);
}

function makeFighter(init: BattleFighterInit, baseHp: number): BattleFighterState {
  return {
    fighterId: init.fighterId,
    shell: init.shell,
    hp: baseHp,
    maxHp: baseHp,
    super: 0,
    chain: 0,
    overheatUntil: 0,
    shield: 0,
    rounds: 0,
    prompt: '',
    ...(init.boss ? { boss: true } : {}),
  };
}

export function createBattle(
  p1: BattleFighterInit,
  p2: BattleFighterInit,
  options: BattleOptions & { now: number }
): BattleState {
  const opts: Required<BattleOptions> = {
    baseHp: options.baseHp ?? BATTLE.BASE_HP,
    roundTimeSec: options.roundTimeSec ?? BATTLE.ROUND_TIME_SEC,
    roundsToWin: options.roundsToWin ?? BATTLE.ROUNDS_TO_WIN,
    maxRounds: options.maxRounds ?? BATTLE.MAX_ROUNDS,
    overheatChain: options.overheatChain ?? BATTLE.OVERHEAT_CHAIN,
  };
  return {
    round: 1,
    timerSec: opts.roundTimeSec,
    phase: 'FIGHT',
    banner: 'ROUND 1 — FIGHT!',
    roundStartedAt: options.now,
    roundEndsAt: 0,
    p1: makeFighter(p1, opts.baseHp),
    p2: makeFighter(p2, opts.baseHp),
    lastCmds: { p1: [], p2: [] },
    lastOs: { p1: null, p2: null },
    lastTokCount: { p1: 0, p2: 0 },
    opts,
  };
}

function other(side: Side): Side {
  return side === 'p1' ? 'p2' : 'p1';
}

/**
 * Frappe en cours : met à jour le live prompt et déclenche les « jabs »
 * (petits dégâts à chaque nouveau mot valide). Un jab ne peut pas mettre K.O.
 */
export function applyTyping(state: BattleState, side: Side, text: string, now: number): RulesResult {
  const events: BattleEvent[] = [];
  if (state.phase !== 'FIGHT') return { state, events };

  const actor = state[side];
  const defender = state[other(side)];
  const clean = sanitize(text, BATTLE.MAX_TYPING_LEN);
  // les espaces restent dans la saisie affichée et restaurée ; l'analyse ne lit que `clean`
  actor.prompt = stripControl(text).slice(0, BATTLE.MAX_TYPING_LEN);

  const prev = previewCommand(clean, actor.fighterId, actor.shell);
  const validToks = prev?.valid ? prev.tokens.filter((t) => t.points > 0).length : 0;
  const prevCount = state.lastTokCount[side];

  if (clean.length === 0) {
    state.lastTokCount[side] = 0;
  } else if (prev?.valid && validToks > prevCount && (clean.endsWith(' ') || clean.endsWith('|') || validToks === 1)) {
    state.lastTokCount[side] = validToks;
    if (actor.overheatUntil <= now) {
      const chip = actor.fighterId === 'ballmer' ? BATTLE.JAB_DMG_BALLMER : BATTLE.JAB_DMG;
      defender.hp = Math.max(BATTLE.JAB_MIN_HP, defender.hp - chip);
      events.push({ k: 'jab', side, dmg: chip, tokens: prev.totalTokens, domain: prev.domain, os: prev.os });
    }
  }

  return { state, events };
}

/**
 * Lot A — frappe en direct (duel local 2P, groupes de touches) : un coup de poing simple,
 * même rules que le jab de saisie (chip dégâts, jamais K.O., bloqué par la surchauffe).
 */
export function applyDirectHit(state: BattleState, side: Side, now: number): RulesResult {
  const events: BattleEvent[] = [];
  if (state.phase !== 'FIGHT') return { state, events };

  const actor = state[side];
  const defender = state[other(side)];
  if (actor.overheatUntil <= now) {
    const chip = actor.fighterId === 'ballmer' ? BATTLE.JAB_DMG_BALLMER : BATTLE.JAB_DMG;
    defender.hp = Math.max(BATTLE.JAB_MIN_HP, defender.hp - chip);
    events.push({ k: 'jab', side, dmg: chip, tokens: 0, domain: 'system', os: actor.shell === 'windows' || actor.shell === 'windows_turbo' ? 'windows' : 'linux' });
  }

  return { state, events };
}

/**
 * Exécution (Entrée) : la commande est parsée puis les dégâts sont appliqués.
 * `typingDurationMs` est mesuré par l'appelant qui fait autorité
 * (serveur en ligne, navigateur en solo) — jamais par le client adverse.
 */
export function applyExecute(
  state: BattleState,
  side: Side,
  text: string,
  now: number,
  typingDurationMs?: number
): RulesResult {
  const events: BattleEvent[] = [];
  if (state.phase !== 'FIGHT') return { state, events };

  const actor = state[side];
  const defender = state[other(side)];
  const clean = sanitize(text, BATTLE.MAX_PROMPT_LEN);
  actor.prompt = '';
  state.lastTokCount[side] = 0;

  if (actor.overheatUntil > now || !clean) {
    return { state, events };
  }

  const parsed = parseCommand(clean, {
    fighterId: actor.fighterId,
    shellPack: actor.shell,
    typingDurationMs,
    recentCommands: state.lastCmds[side],
    lastCommandOs: state.lastOs[side],
    superFull: actor.super >= BATTLE.SUPER_THRESHOLD,
    ...(actor.boss ? { boss: true } : {}),
  });

  if (!parsed.valid) {
    events.push({ k: 'syntax', side, cmd: clean, reason: parsed.errorReason ?? 'Commande invalide' });
    return { state, events };
  }

  state.lastCmds[side] = [...state.lastCmds[side].slice(-4), clean.toLowerCase()];
  state.lastOs[side] = parsed.os;

  // Jauge super : consommée par un super combo, sinon elle se remplit.
  const superCombo = actor.super >= BATTLE.SUPER_THRESHOLD && parsed.stars >= BATTLE.SUPER_MIN_STARS;
  if (superCombo) {
    actor.super = 0;
  } else {
    actor.super = Math.min(
      BATTLE.SUPER_THRESHOLD,
      actor.super + BATTLE.SUPER_PER_CMD + parsed.stars * BATTLE.SUPER_PER_STAR
    );
  }

  // Surchauffe après N commandes d'affilée.
  actor.chain += 1;
  if (actor.chain >= state.opts.overheatChain) {
    const cool = actor.fighterId === 'arch' ? BATTLE.OVERHEAT_MS_ARCH : BATTLE.OVERHEAT_MS;
    actor.overheatUntil = now + cool;
    events.push({ k: 'overheat', side, until: actor.overheatUntil });
  }

  // Commande monitoring : bouclier + soin.
  if (parsed.grantsShield) {
    actor.shield = Math.min(BATTLE.SHIELD_MAX, actor.shield + BATTLE.SHIELD_PER_MONITORING);
    actor.hp = Math.min(actor.maxHp, actor.hp + parsed.heal);
  }

  // Dégâts, réduits par le bouclier du défenseur.
  let dmg = parsed.damage;
  if (defender.shield > 0) {
    dmg = Math.max(1, Math.round(dmg * (1 - BATTLE.SHIELD_REDUCTION)));
    defender.shield -= 1;
  }
  defender.hp = Math.max(0, defender.hp - dmg);

  // Contre-attaque : être touché remet à zéro sa propre série et sa surchauffe.
  defender.chain = 0;
  defender.overheatUntil = 0;

  events.push({
    k: 'hit',
    side,
    cmd: clean,
    move: parsed.moveName,
    domain: parsed.domain,
    os: parsed.os,
    stars: parsed.stars,
    dmg,
    heal: parsed.heal,
    shield: parsed.grantsShield,
    superCombo,
    tokens: parsed.totalTokens,
  });

  if (defender.hp <= 0) {
    endRound(state, side, 'KO', now, events);
  }

  return { state, events };
}

/** Termine un round (K.O. ou chrono) et programme la suite. */
function endRound(state: BattleState, winner: Winner, reason: 'KO' | 'TIME', now: number, events: BattleEvent[]): void {
  if (winner !== 'draw') {
    state[winner].rounds += 1;
  }
  state.phase = 'ROUND_END';
  state.roundEndsAt = now + BATTLE.ROUND_END_MS;
  state.banner =
    winner === 'draw'
      ? `${reason === 'KO' ? 'K.O.!' : 'TIME OVER!'} ÉGALITÉ !`
      : `${reason === 'KO' ? 'K.O.!' : 'TIME OVER!'} ${winner.toUpperCase()}`;
  events.push({ k: 'round', winner, reason });
}

/** Gagnant du match si la manche terminée est décisive, sinon null (il reste une manche à jouer). */
function matchOutcome(state: BattleState): Winner | null {
  if (state.p1.rounds >= state.opts.roundsToWin) return 'p1';
  if (state.p2.rounds >= state.opts.roundsToWin) return 'p2';
  return state.round >= state.opts.maxRounds ? 'draw' : null;
}

/** Vrai dès la fin de la manche décisive : le résultat est acquis, même avant l'événement 'match'. */
export function isMatchDecided(state: BattleState): boolean {
  return state.phase === 'MATCH_OVER' || (state.phase === 'ROUND_END' && matchOutcome(state) !== null);
}

/**
 * Reprise après une pause : décale les échéances absolues de la durée de pause
 * (chrono du round, fin de round, surchauffes encore actives au moment de la pause).
 */
export function resumeAfterPause(state: BattleState, pausedAt: number, now: number): void {
  const pausedMs = Math.max(0, now - pausedAt);
  state.roundStartedAt += pausedMs;
  if (state.roundEndsAt > 0) state.roundEndsAt += pausedMs;
  for (const fighter of [state.p1, state.p2]) {
    if (fighter.overheatUntil > pausedAt) fighter.overheatUntil += pausedMs;
  }
}

/**
 * Fait avancer le temps : chrono du round, transitions ROUND_END → FIGHT / MATCH_OVER.
 * Appelé régulièrement par l'appelant (serveur : 1 Hz, solo : requestAnimationFrame).
 */
export function tick(state: BattleState, now: number): RulesResult {
  const events: BattleEvent[] = [];

  if (state.phase === 'FIGHT') {
    const elapsed = Math.floor((now - state.roundStartedAt) / 1000);
    const remaining = state.opts.roundTimeSec - elapsed;
    if (remaining <= 0) {
      // Part de vie restante, en produits croisés : identique aux PV bruts quand les maximums sont égaux.
      const p1Share = state.p1.hp * state.p2.maxHp;
      const p2Share = state.p2.hp * state.p1.maxHp;
      const winner: Winner = p1Share === p2Share ? 'draw' : p1Share > p2Share ? 'p1' : 'p2';
      state.timerSec = 0;
      endRound(state, winner, 'TIME', now, events);
    } else {
      state.timerSec = remaining;
    }
  } else if (state.phase === 'ROUND_END' && now >= state.roundEndsAt) {
    const winner = matchOutcome(state);
    if (winner !== null) {
      state.phase = 'MATCH_OVER';
      state.winnerSide = winner;
      state.banner = winner === 'draw' ? 'MATCH NUL !' : `VICTOIRE : ${winner.toUpperCase()} !`;
      events.push({ k: 'match', winner });
    } else {
      state.round += 1;
      state.phase = 'FIGHT';
      state.roundStartedAt = now;
      state.timerSec = state.opts.roundTimeSec;
      for (const side of ['p1', 'p2'] as Side[]) {
        const f = state[side];
        f.hp = f.maxHp;
        f.chain = 0;
        f.overheatUntil = 0;
        f.prompt = '';
      }
      state.banner = `ROUND ${state.round} — FIGHT!`;
    }
  }

  return { state, events };
}

/** Nom d'affichage d'un côté. */
export function fighterName(state: BattleState, side: Side): string {
  return getFighterById(state[side].fighterId).name;
}
