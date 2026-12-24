// Prépare un combat ou un rack du mode Arcade pour BattleArena.
import type { GameSettings, ShellPack } from '../../types/game';
import { getFighterById } from '../../data/fightersAndStages';
import { BATTLE } from '../../shared/combat/constants';
import { arcadeCpuTuning } from '../../shared/arcadeRun/difficulty';
import { isKernelPanic, rackTheme } from '../../shared/arcadeRun/route';
import { BONUS_SECONDS, currentOpponent, type ArcadeRun } from '../../shared/arcadeRun/run';
import type { ArcadeBattleOptions } from '../battle/arcadeOptions';

/** Règles fixes de la spécification : les réglages du combat libre ne s'appliquent pas. */
export function arcadeSettings(settings: GameSettings, run: ArcadeRun): GameSettings {
  const cpuShell: ShellPack = getFighterById(currentOpponent(run).fighterId).faction;
  return {
    ...settings,
    p1Shell: run.shell,
    p2Shell: cpuShell,
    gameSpeed: 1,
    roundTimeSec: BATTLE.ROUND_TIME_SEC,
    baseHp: BATTLE.BASE_HP,
    maxChain: run.phase === 'bonus' ? 99 : BATTLE.OVERHEAT_CHAIN,
    difficulty: arcadeCpuTuning(run.step, run.level).difficulty,
  };
}

export function arcadeBattleOptions(run: ArcadeRun): ArcadeBattleOptions {
  if (run.phase === 'bonus') {
    return { kind: 'rack', seconds: BONUS_SECONDS, theme: rackTheme(run.fighterId), baseScore: run.score };
  }
  const opponent = currentOpponent(run);
  return {
    kind: 'fight',
    cpu: arcadeCpuTuning(run.step, run.level),
    boss: isKernelPanic(opponent),
    finalBoss: opponent.role === 'boss',
    baseScore: run.score,
  };
}
