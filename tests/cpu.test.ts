// Tests de l'IA qui tape (src/shared/combat/cpu.ts).
// rand déterministe (mulberry32) pour des tests reproductibles.
import { describe, expect, it } from 'vitest';
import { createCpu, CPU_PROFILES } from '../src/shared/combat/cpu.ts';
import { parseCommand } from '../src/shared/combat/commandParser.ts';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('createCpu', () => {
  it('guru tape plus vite que sysadmin, qui tape plus vite que intern', () => {
    expect(CPU_PROFILES.guru.charDelayMs).toBeLessThan(CPU_PROFILES.sysadmin.charDelayMs);
    expect(CPU_PROFILES.sysadmin.charDelayMs).toBeLessThan(CPU_PROFILES.intern.charDelayMs);
  });

  it('guru fait moins d\'erreurs que intern', () => {
    expect(CPU_PROFILES.guru.errorRate).toBeLessThan(CPU_PROFILES.intern.errorRate);
  });

  it('pickCommand renvoie toujours une commande du pool (déterministe avec rand fixe)', () => {
    const cpu = createCpu('sysadmin', 'linux');
    const rand = mulberry32(42);
    for (let i = 0; i < 50; i++) {
      const cmd = cpu.pickCommand(rand);
      expect(typeof cmd).toBe('string');
      expect(cmd.length).toBeGreaterThan(2);
    }
  });

  it('guru propose des commandes plus riches (plus de tokens) que intern', () => {
    const moyenneTokens = (difficulty: 'intern' | 'guru') => {
      const cpu = createCpu(difficulty, 'linux_turbo');
      const rand = mulberry32(7);
      let total = 0;
      const n = 40;
      for (let i = 0; i < n; i++) {
        const cmd = cpu.pickCommand(rand);
        const p = parseCommand(cmd, { fighterId: 'linus', shellPack: 'linux_turbo' });
        total += p.valid ? p.totalTokens : 0;
      }
      return total / n;
    };
    expect(moyenneTokens('guru')).toBeGreaterThan(moyenneTokens('intern'));
  });

  it('shouldMissChar respecte le taux d\'erreur (0 pour un rand nul, 1 pour un rand haut)', () => {
    const cpu = createCpu('intern', 'linux');
    expect(cpu.shouldMissChar(() => 0.01)).toBe(true); // 0.01 < 0.10
    expect(cpu.shouldMissChar(() => 0.99)).toBe(false);
  });

  it('nextPauseMs reste dans la plage du profil', () => {
    const cpu = createCpu('guru', 'windows');
    const rand = mulberry32(3);
    for (let i = 0; i < 100; i++) {
      const p = cpu.nextPauseMs(rand);
      expect(p).toBeGreaterThanOrEqual(CPU_PROFILES.guru.pauseMinMs);
      expect(p).toBeLessThanOrEqual(CPU_PROFILES.guru.pauseMaxMs);
    }
  });
});
