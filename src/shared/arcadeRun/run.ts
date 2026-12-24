// KERNEL KOMBAT II — état d'une partie du mode Arcade (docs/ARCADE.md § 1 et 6), code pur.
// Chaque transition renvoie un nouvel état ; appelée dans une mauvaise phase, elle ne change rien.
import { z } from 'zod';
import type { FighterId, ShellPack } from '../../types/game.ts';
import { FIGHTERS } from '../fighters.ts';
import { ARCADE_LEVELS, type ArcadeLevel } from './difficulty.ts';
import { BONUS_AFTER_STEP, BOSS_STEP, buildArcadeRoute, type ArcadeOpponent } from './route.ts';
import { rackPoints, scoreLines, totalPoints, type FightTally, type ScoreLine } from './score.ts';

export const MAX_CONTINUES = 3;
export const CONTINUE_FROM = 10;
export const BONUS_SECONDS = 30;

const PHASES = ['vs', 'fight', 'result', 'bonus_intro', 'bonus', 'bonus_result', 'continue', 'ending', 'game_over'] as const;
export type ArcadePhase = (typeof PHASES)[number];

const count = z.number().int().min(0).max(10_000_000);
const tallySchema = z.object({
  damage: count, secondsLeft: count, perfectRounds: count, fourStars: count,
  supers: count, overheats: count, syntaxErrors: count, roundDamageTaken: count,
}) satisfies z.ZodType<FightTally>;

export const fighterIdSchema = z.enum(FIGHTERS.map((f) => f.id) as [FighterId, ...FighterId[]]);
export const levelSchema = z.enum(ARCADE_LEVELS as [ArcadeLevel, ...ArcadeLevel[]]);

const runSchema = z.object({
  version: z.literal(1),
  id: z.string().min(1).max(64),
  fighterId: fighterIdSchema,
  shell: z.enum(['linux', 'linux_turbo', 'windows', 'windows_turbo'] satisfies ShellPack[]),
  level: levelSchema,
  /** Combat en cours, de 0 à 6. */
  step: z.number().int().min(0).max(BOSS_STEP),
  phase: z.enum(PHASES),
  score: count,
  continuesUsed: z.number().int().min(0).max(MAX_CONTINUES),
  lastFight: z.object({ won: z.boolean(), tally: tallySchema }).nullable(),
  bonusPct: z.number().int().min(0).max(100).nullable(),
  /** Réplique de victoire tirée au sort, gardée pour ne pas changer à la reprise. */
  victoryLine: z.union([z.literal(1), z.literal(2), z.literal(3)]),
}).refine((run) => {
  switch (run.phase) {
    case 'result': return run.lastFight?.won === true;
    case 'continue': return run.lastFight?.won === false && run.continuesUsed < MAX_CONTINUES;
    case 'bonus_intro':
    case 'bonus': return run.step === BONUS_AFTER_STEP;
    case 'bonus_result': return run.step === BONUS_AFTER_STEP && run.bonusPct !== null;
    case 'ending': return run.step === BOSS_STEP && run.lastFight?.won === true;
    default: return true;
  }
});

export type ArcadeRun = z.infer<typeof runSchema>;

export interface NewRunOptions {
  fighterId: FighterId;
  shell: ShellPack;
  level: ArcadeLevel;
  now: number;
  rand: () => number;
}

export function createArcadeRun({ fighterId, shell, level, now, rand }: NewRunOptions): ArcadeRun {
  return {
    version: 1,
    id: `${now.toString(36)}-${Math.floor(rand() * 1e9).toString(36)}`,
    fighterId, shell, level,
    step: 0,
    phase: 'vs',
    score: 0,
    continuesUsed: 0,
    lastFight: null,
    bonusPct: null,
    victoryLine: 1,
  };
}

export function currentOpponent(run: ArcadeRun): ArcadeOpponent {
  return buildArcadeRoute(run.fighterId)[run.step];
}

export function continuesLeft(run: ArcadeRun): number {
  return MAX_CONTINUES - run.continuesUsed;
}

export function startFight(run: ArcadeRun): ArcadeRun {
  return run.phase === 'vs' ? { ...run, phase: 'fight' } : run;
}

/** Une égalité ne fait pas avancer : l'appelant passe won = false. */
export function finishFight(run: ArcadeRun, won: boolean, tally: FightTally, rand: () => number): ArcadeRun {
  if (run.phase !== 'fight') return run;
  const next: ArcadeRun = {
    ...run,
    lastFight: { won, tally: { ...tally } },
    victoryLine: ([1, 2, 3] as const)[Math.floor(rand() * 3) % 3],
  };
  next.score += totalPoints(lastFightLines(next));
  next.phase = won ? 'result' : continuesLeft(run) > 0 ? 'continue' : 'game_over';
  return next;
}

export function lastFightLines(run: ArcadeRun): ScoreLine[] {
  if (!run.lastFight) return [];
  return scoreLines(run.lastFight.tally, {
    won: run.lastFight.won,
    isBoss: run.step === BOSS_STEP,
    continuesUsed: run.continuesUsed,
  });
}

/** Après l'écran de résultat : combat suivant, niveau bonus ou fin du perso. */
export function advanceRun(run: ArcadeRun): ArcadeRun {
  if (run.phase === 'result') {
    if (run.step === BOSS_STEP) return { ...run, phase: 'ending' };
    if (run.step === BONUS_AFTER_STEP) return { ...run, phase: 'bonus_intro' };
    return { ...run, step: run.step + 1, phase: 'vs' };
  }
  if (run.phase === 'bonus_result') return { ...run, step: run.step + 1, phase: 'vs' };
  return run;
}

export function startBonus(run: ArcadeRun): ArcadeRun {
  return run.phase === 'bonus_intro' ? { ...run, phase: 'bonus' } : run;
}

export function finishBonus(run: ArcadeRun, pct: number): ArcadeRun {
  if (run.phase !== 'bonus') return run;
  return { ...run, bonusPct: pct, score: run.score + rackPoints(pct), phase: 'bonus_result' };
}

/** Continuer : même combat, un crédit en moins, score à zéro. */
export function acceptContinue(run: ArcadeRun): ArcadeRun {
  if (run.phase !== 'continue') return run;
  return { ...run, phase: 'vs', score: 0, continuesUsed: run.continuesUsed + 1 };
}

export function declineContinue(run: ArcadeRun): ArcadeRun {
  return run.phase === 'continue' ? { ...run, phase: 'game_over' } : run;
}

/** Secondes affichées, de 10 à 0. */
export function continueSeconds(elapsedMs: number): number {
  return Math.max(0, CONTINUE_FROM - Math.floor(Math.max(0, elapsedMs) / 1000));
}

/** Le 0 reste visible une seconde avant le Game Over. */
export function isContinueExpired(elapsedMs: number): boolean {
  return elapsedMs >= (CONTINUE_FROM + 1) * 1000;
}

/** Un combat ou un bonus interrompu se rejoue depuis son début. */
export function resumeRun(run: ArcadeRun): ArcadeRun {
  if (run.phase === 'fight') return { ...run, phase: 'vs' };
  if (run.phase === 'bonus') return { ...run, phase: 'bonus_intro' };
  return run;
}

export function serializeRun(run: ArcadeRun): string {
  return JSON.stringify(run);
}

/** null si la sauvegarde est absente, illisible, incohérente ou déjà terminée par un Game Over. */
export function parseRun(raw: string | null): ArcadeRun | null {
  if (!raw) return null;
  try {
    const parsed = runSchema.safeParse(JSON.parse(raw));
    return parsed.success && parsed.data.phase !== 'game_over' ? resumeRun(parsed.data) : null;
  } catch {
    return null;
  }
}
