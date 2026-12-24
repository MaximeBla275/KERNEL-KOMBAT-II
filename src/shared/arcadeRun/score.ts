// KERNEL KOMBAT II — score du mode Arcade (docs/ARCADE.md § 6), code pur.
// Le relevé (tally) lit les événements du moteur rules.ts : il ne recalcule aucun dégât.
import type { BattleEvent } from '../combat/rules.ts';
import type { Side } from '../combat/constants.ts';

export const SCORE = {
  PER_DAMAGE: 10,
  PER_SECOND: 50,
  PERFECT: 5_000,
  FOUR_STARS: 500,
  SUPER: 1_000,
  NO_OVERHEAT: 1_000,
  NO_SYNTAX_ERROR: 1_500,
  PER_RACK_PCT: 200,
  BOSS_NO_CONTINUE: 50_000,
} as const;

/** Faits mesurés pendant un combat, côté joueur 1. */
export interface FightTally {
  damage: number;
  /** Secondes restantes, additionnées sur les rounds gagnés. */
  secondsLeft: number;
  perfectRounds: number;
  fourStars: number;
  supers: number;
  overheats: number;
  syntaxErrors: number;
  /** PV perdus dans le round en cours (sert au PERFECT). */
  roundDamageTaken: number;
}

export function createTally(): FightTally {
  return {
    damage: 0, secondsLeft: 0, perfectRounds: 0, fourStars: 0,
    supers: 0, overheats: 0, syntaxErrors: 0, roundDamageTaken: 0,
  };
}

/**
 * Relève un appel au moteur. `hpBefore` / `hpAfter` donnent les PV réellement perdus :
 * un coup de 49 sur un adversaire à 10 PV compte 10.
 */
export function tallyEvents(
  tally: FightTally,
  events: readonly BattleEvent[],
  hpBefore: Record<Side, number>,
  hpAfter: Record<Side, number>,
  timerSec: number,
): void {
  for (const ev of events) {
    if (ev.k === 'jab' || ev.k === 'hit') {
      if (ev.side === 'p1') {
        tally.damage += Math.max(0, hpBefore.p2 - hpAfter.p2);
        if (ev.k === 'hit' && ev.stars === 4) tally.fourStars += 1;
        if (ev.k === 'hit' && ev.superCombo) tally.supers += 1;
      } else {
        tally.roundDamageTaken += Math.max(0, hpBefore.p1 - hpAfter.p1);
      }
    } else if (ev.k === 'syntax' && ev.side === 'p1') {
      tally.syntaxErrors += 1;
    } else if (ev.k === 'overheat' && ev.side === 'p1') {
      tally.overheats += 1;
    } else if (ev.k === 'round') {
      if (ev.winner === 'p1') {
        tally.secondsLeft += Math.max(0, timerSec);
        if (tally.roundDamageTaken === 0) tally.perfectRounds += 1;
      }
      tally.roundDamageTaken = 0;
    }
  }
}

export type ScoreLineId =
  | 'damage' | 'time' | 'perfect' | 'four_stars' | 'super' | 'no_overheat' | 'no_syntax_error' | 'boss';

export interface ScoreLine {
  id: ScoreLineId;
  /** Nombre d'unités comptées ; 1 pour les bonus de fin de combat. */
  count: number;
  points: number;
}

export interface FightOutcome {
  won: boolean;
  isBoss: boolean;
  continuesUsed: number;
}

/** Points acquis pendant le combat, affichés en direct. */
export function liveLines(tally: FightTally): ScoreLine[] {
  const line = (id: ScoreLineId, count: number, unit: number): ScoreLine => ({ id, count, points: count * unit });
  return [
    line('damage', tally.damage, SCORE.PER_DAMAGE),
    line('time', tally.secondsLeft, SCORE.PER_SECOND),
    line('perfect', tally.perfectRounds, SCORE.PERFECT),
    line('four_stars', tally.fourStars, SCORE.FOUR_STARS),
    line('super', tally.supers, SCORE.SUPER),
  ];
}

/** Détail complet : les bonus « sans surchauffe », « sans erreur » et « boss » exigent la victoire. */
export function scoreLines(tally: FightTally, { won, isBoss, continuesUsed }: FightOutcome): ScoreLine[] {
  const bonus = (id: ScoreLineId, earned: boolean, points: number): ScoreLine =>
    ({ id, count: earned ? 1 : 0, points: earned ? points : 0 });
  return [
    ...liveLines(tally),
    bonus('no_overheat', won && tally.overheats === 0, SCORE.NO_OVERHEAT),
    bonus('no_syntax_error', won && tally.syntaxErrors === 0, SCORE.NO_SYNTAX_ERROR),
    ...(isBoss ? [bonus('boss', won && continuesUsed === 0, SCORE.BOSS_NO_CONTINUE)] : []),
  ];
}

export function totalPoints(lines: readonly ScoreLine[]): number {
  return lines.reduce((sum, { points }) => sum + points, 0);
}

export function rackPercent(rackHp: number, rackMaxHp: number): number {
  const pct = Math.round((1 - rackHp / rackMaxHp) * 100);
  // 100 % est réservé au rack vraiment tombé.
  return rackHp > 0 ? Math.max(0, Math.min(99, pct)) : 100;
}

export function rackPoints(pct: number): number {
  return pct * SCORE.PER_RACK_PCT;
}
