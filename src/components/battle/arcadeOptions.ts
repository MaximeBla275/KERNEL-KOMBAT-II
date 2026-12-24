// Options données à la boucle de combat par le parcours du mode Arcade.
import type { ArcadeCpuTuning } from '../../shared/arcadeRun/difficulty';
import type { FightTally } from '../../shared/arcadeRun/score';

export type RackTheme = 'windows' | 'linux';

export type ArcadeBattleOptions =
  | {
      kind: 'fight';
      cpu: ArcadeCpuTuning;
      /** Version boss d'un perso normal (Linus « Kernel Panic »). */
      boss: boolean;
      /** Combat 7 : musique et mention du boss final. */
      finalBoss: boolean;
      /** Score de la partie avant ce combat. */
      baseScore: number;
    }
  | { kind: 'rack'; seconds: number; theme: RackTheme; baseScore: number };

export interface ArcadeBattleSummary {
  tally: FightTally;
  rackPct: number;
}
