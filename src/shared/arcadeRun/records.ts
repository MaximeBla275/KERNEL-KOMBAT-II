// KERNEL KOMBAT II — records locaux du mode Arcade, code pur. Le stockage est fourni par l'appelant.
import { z } from 'zod';
import { FIGHT_COUNT } from './route.ts';
import { fighterIdSchema, levelSchema, MAX_CONTINUES, type ArcadeRun } from './run.ts';

export const TOP_SIZE = 10;

const recordSchema = z.object({
  id: z.string().min(1).max(64),
  fighterId: fighterIdSchema,
  level: levelSchema,
  score: z.number().int().min(1),
  fightsWon: z.number().int().min(0).max(FIGHT_COUNT),
  continuesUsed: z.number().int().min(0).max(MAX_CONTINUES),
  at: z.number().int().min(0),
});

export type ArcadeRecord = z.infer<typeof recordSchema>;

export interface ArcadeRecords {
  version: 1;
  /** Meilleurs scores, du plus haut au plus bas. */
  top: ArcadeRecord[];
  /** Persos avec lesquels le mode a été terminé. */
  cleared: ArcadeRecord['fighterId'][];
}

export function emptyRecords(): ArcadeRecords {
  return { version: 1, top: [], cleared: [] };
}

const rank = (records: ArcadeRecord[]) => [...records].sort((a, b) => b.score - a.score).slice(0, TOP_SIZE);

/** Enregistre une partie finie. Sans effet si elle l'est déjà (reprise sur l'écran de fin). */
export function addRecord(records: ArcadeRecords, run: ArcadeRun, now: number): ArcadeRecords {
  const cleared = run.phase === 'ending';
  if (!cleared && run.phase !== 'game_over') return records;
  const known = records.top.some(({ id }) => id === run.id);
  const { id, fighterId, level, score, continuesUsed } = run;
  return {
    version: 1,
    top: known || score === 0 ? records.top : rank([
      ...records.top,
      { id, fighterId, level, score, continuesUsed, fightsWon: cleared ? FIGHT_COUNT : run.step, at: now },
    ]),
    cleared: cleared && !records.cleared.includes(fighterId) ? [...records.cleared, fighterId] : records.cleared,
  };
}

/** Garde les lignes valides : une ligne abîmée ne fait pas perdre les autres. */
export function parseRecords(raw: string | null): ArcadeRecords {
  if (!raw) return emptyRecords();
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== 'object') return emptyRecords();
    const { version, top, cleared } = data as Record<string, unknown>;
    if (version !== 1) return emptyRecords();
    const keep = <T>(list: unknown, schema: z.ZodType<T>): T[] =>
      (Array.isArray(list) ? list : []).flatMap((item) => {
        const parsed = schema.safeParse(item);
        return parsed.success ? [parsed.data] : [];
      });
    return {
      version: 1,
      top: rank(keep(top, recordSchema)),
      cleared: [...new Set(keep(cleared, fighterIdSchema))],
    };
  } catch {
    return emptyRecords();
  }
}
