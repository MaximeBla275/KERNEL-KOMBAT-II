// KERNEL KOMBAT II — montée de la difficulté du mode Arcade (docs/ARCADE.md § 4), code pur.
import type { DifficultyLevel } from '../../types/game.ts';
import { BATTLE } from '../combat/constants.ts';

export type ArcadeLevel = 'easy' | 'normal' | 'hard';
export const ARCADE_LEVELS: readonly ArcadeLevel[] = ['easy', 'normal', 'hard'];

export interface ArcadeCpuTuning {
  difficulty: DifficultyLevel;
  /** Durée d'un caractère tapé. */
  charDelayMs: number;
  /** Pause entre deux commandes. */
  pauseMs: number;
  hp: number;
  /** Étoiles autorisées, bornes comprises. */
  stars: readonly [number, number];
  /** Probabilité de rater une commande entière. */
  errorRate: number;
  /** Sous ce pourcentage de vie, l'IA se soigne avec la supervision. */
  healBelowPct?: number;
  /** Garde la jauge pleine jusqu'au coup qui met K.O. */
  keepsSuper?: boolean;
  phase2?: { atHpPct: number; speedFactor: number; specialEveryMs: number };
}

type Row = Omit<ArcadeCpuTuning, 'hp'> & { hpPct: number };

const TABLE: readonly Row[] = [
  { difficulty: 'intern', charDelayMs: 220, pauseMs: 2400, hpPct: 100, stars: [1, 2], errorRate: 1 / 5 },
  { difficulty: 'intern', charDelayMs: 200, pauseMs: 2200, hpPct: 100, stars: [1, 2], errorRate: 1 / 6 },
  { difficulty: 'sysadmin', charDelayMs: 170, pauseMs: 1900, hpPct: 100, stars: [2, 3], errorRate: 0 },
  { difficulty: 'sysadmin', charDelayMs: 150, pauseMs: 1700, hpPct: 105, stars: [2, 3], errorRate: 0, healBelowPct: 40 },
  { difficulty: 'sysadmin', charDelayMs: 140, pauseMs: 1600, hpPct: 110, stars: [2, 4], errorRate: 0 },
  { difficulty: 'guru', charDelayMs: 125, pauseMs: 1500, hpPct: 115, stars: [3, 4], errorRate: 0, keepsSuper: true },
  {
    difficulty: 'guru', charDelayMs: 110, pauseMs: 1300, hpPct: 130, stars: [3, 4], errorRate: 0,
    phase2: { atHpPct: 50, speedFactor: 1.15, specialEveryMs: 20_000 },
  },
];

/** Facile : −20 % de vitesse et de PV pour l'IA. Difficile : +15 %. */
const LEVEL_FACTOR: Record<ArcadeLevel, number> = { easy: 0.8, normal: 1, hard: 1.15 };

export function arcadeCpuTuning(step: number, level: ArcadeLevel): ArcadeCpuTuning {
  const { hpPct, ...row } = TABLE[step];
  const factor = LEVEL_FACTOR[level];
  return {
    ...row,
    charDelayMs: Math.round(row.charDelayMs / factor),
    pauseMs: Math.round(row.pauseMs / factor),
    hp: Math.round((BATTLE.BASE_HP * hpPct * factor) / 100),
  };
}
