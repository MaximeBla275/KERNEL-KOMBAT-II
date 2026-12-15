// KERNEL KOMBAT II — IA qui tape des commandes (partagée solo / serveur).
// Pur et déterministe : le générateur aléatoire est injecté par l'appelant,
// le temps aussi (charDelayMs, pauseMs sont des durées, pas des horloges).

import type { DifficultyLevel, ShellPack } from '../../types/game.ts';
import { getCpuCommandPool } from './commands/multiOsCommands.ts';

export interface CpuProfile {
  charDelayMs: number; // délai entre deux caractères tapés
  pauseMinMs: number; // pause entre deux commandes (min)
  pauseMaxMs: number; // pause entre deux commandes (max)
  errorRate: number; // probabilité de rater un caractère (0..1)
}

export const CPU_PROFILES: Record<DifficultyLevel, CpuProfile> = {
  intern: { charDelayMs: 190, pauseMinMs: 2400, pauseMaxMs: 3600, errorRate: 0.1 },
  sysadmin: { charDelayMs: 130, pauseMinMs: 1500, pauseMaxMs: 2600, errorRate: 0.05 },
  guru: { charDelayMs: 85, pauseMinMs: 900, pauseMaxMs: 1700, errorRate: 0.02 },
};

export interface CpuBrain {
  difficulty: DifficultyLevel;
  shell: ShellPack;
  profile: CpuProfile;
  /** Choisit la prochaine commande à taper (rand ∈ [0,1)). */
  pickCommand(rand: () => number): string;
  /** true si le caractère courant est raté (faute de frappe). */
  shouldMissChar(rand: () => number): boolean;
  /** Pause avant la prochaine commande, en ms (rand ∈ [0,1)). */
  nextPauseMs(rand: () => number): number;
}

export function createCpu(difficulty: DifficultyLevel, shell: ShellPack): CpuBrain {
  const profile = CPU_PROFILES[difficulty];
  const pool = getCpuCommandPool(shell, difficulty);
  return {
    difficulty,
    shell,
    profile,
    pickCommand: (rand) => pool[Math.floor(rand() * pool.length) % pool.length],
    shouldMissChar: (rand) => rand() < profile.errorRate,
    nextPauseMs: (rand) =>
      profile.pauseMinMs + Math.floor(rand() * (profile.pauseMaxMs - profile.pauseMinMs + 1)),
  };
}
