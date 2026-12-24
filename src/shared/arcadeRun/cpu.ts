// KERNEL KOMBAT II — IA du mode Arcade : elle suit le tableau de docs/ARCADE.md § 4. Code pur.
// Temps et aléa injectés ; les commandes viennent de getCpuCommandPool et leurs étoiles du parser.
import type { FighterId, ShellPack } from '../../types/game.ts';
import { parseCommand } from '../combat/commandParser.ts';
import { getCpuCommandPool } from '../combat/commands/multiOsCommands.ts';
import { BATTLE } from '../combat/constants.ts';
import type { ArcadeCpuTuning } from './difficulty.ts';

/** Délai avant la première commande d'un round, comme dans le combat libre. */
export const ROUND_WARMUP_MS = 1600;

export interface CpuView {
  hp: number;
  maxHp: number;
  shield: number;
  super: number;
  overheated: boolean;
  foeHp: number;
  foeShield: number;
}

export type CpuAction =
  | { k: 'phase2' }
  /** Attaque spéciale du boss : l'appelant remplit la jauge, l'IA tape ensuite un coup 4★. */
  | { k: 'special' }
  | { k: 'type'; text: string }
  | { k: 'submit'; cmd: string; durationMs: number };

export interface ArcadeCpu {
  startRound(now: number): void;
  step(now: number, view: CpuView, rand: () => number): CpuAction[];
}

export function createArcadeCpu(tuning: ArcadeCpuTuning, fighterId: FighterId, shell: ShellPack): ArcadeCpu {
  const parse = (cmd: string, extra: { typingDurationMs?: number; superFull?: boolean } = {}) =>
    parseCommand(cmd, { fighterId, shellPack: shell, ...extra });
  const all = (['intern', 'sysadmin', 'guru'] as const)
    .flatMap((difficulty) => getCpuCommandPool(shell, difficulty).map((cmd) => ({ cmd, difficulty, ...pickInfo(cmd) })));
  function pickInfo(cmd: string) {
    const { stars, domain } = parse(cmd);
    return { stars, domain };
  }

  const [minStars, maxStars] = tuning.stars;
  const main = all.filter((c) => c.difficulty === tuning.difficulty && c.stars >= minStars && c.stars <= maxStars);
  const healing = all.filter((c) => c.domain === 'monitoring' && c.stars <= maxStars);
  const quiet = all.filter((c) => c.stars < BATTLE.SUPER_MIN_STARS && c.domain !== 'monitoring');
  const heavy = all.filter((c) => c.stars === 4 && c.domain !== 'monitoring');

  let phase2 = false;
  let nextSpecialAt = 0;
  let target = '';
  let typed = 0;
  let nextCharAt = 0;
  let readyAt = 0;

  const charDelay = () => tuning.charDelayMs / (phase2 ? tuning.phase2!.speedFactor : 1);
  const choose = (pool: { cmd: string }[], rand: () => number) => pool[Math.floor(rand() * pool.length) % pool.length].cmd;

  /** Coup qui achève l'adversaire avec la jauge pleine, d'après les dégâts donnés par le parser. */
  function finisher(view: CpuView): string | undefined {
    if (view.foeShield > 0) return undefined;
    return heavy.find(({ cmd }) =>
      parse(cmd, { superFull: true, typingDurationMs: cmd.length * charDelay() }).damage >= view.foeHp)?.cmd;
  }

  function pick(view: CpuView, rand: () => number): string {
    const isWeak = view.hp < (view.maxHp * (tuning.healBelowPct ?? 0)) / 100;
    // Avec un bouclier actif, elle attaque : sinon elle ne ferait plus que se soigner.
    if (isWeak && view.shield === 0) return choose(healing, rand);
    if (tuning.keepsSuper && view.super >= BATTLE.SUPER_THRESHOLD) return finisher(view) ?? choose(quiet, rand);
    const cmd = choose(main, rand);
    return tuning.errorRate > 0 && rand() < tuning.errorRate ? mistype(cmd) : cmd;
  }

  /** Inverse les deux premières lettres ; si le parser accepte encore la ligne, la finit par un pipe. */
  function mistype(cmd: string): string {
    const swapped = cmd[1] + cmd[0] + cmd.slice(2);
    return parse(swapped).valid ? `${cmd} |` : swapped;
  }

  function begin(cmd: string, now: number) {
    target = cmd;
    typed = 0;
    nextCharAt = now + charDelay();
  }

  return {
    startRound(now) {
      phase2 = false;
      target = '';
      typed = 0;
      readyAt = now + ROUND_WARMUP_MS;
    },
    step(now, view, rand) {
      const actions: CpuAction[] = [];
      if (tuning.phase2 && !phase2 && view.hp <= (view.maxHp * tuning.phase2.atHpPct) / 100) {
        phase2 = true;
        nextSpecialAt = now;
        actions.push({ k: 'phase2' });
      }
      if (view.overheated) return actions;
      if (tuning.phase2 && phase2 && now >= nextSpecialAt) {
        nextSpecialAt = now + tuning.phase2.specialEveryMs;
        begin(choose(heavy, rand), now);
        actions.push({ k: 'special' });
        return actions;
      }
      if (!target) {
        if (now >= readyAt) begin(pick(view, rand), now);
        return actions;
      }
      if (now < nextCharAt) return actions;

      const delay = charDelay();
      typed += 1;
      actions.push({ k: 'type', text: target.slice(0, typed) });
      // Cadence tenue malgré l'arrondi à l'image ; après un arrêt, pas de rattrapage en rafale.
      nextCharAt = (now - nextCharAt > delay ? now : nextCharAt) + delay;
      if (typed >= target.length) {
        actions.push({ k: 'submit', cmd: target, durationMs: Math.round(target.length * delay) });
        target = '';
        readyAt = now + tuning.pauseMs;
      }
      return actions;
    },
  };
}
