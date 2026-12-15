import { describe, expect, it } from 'vitest';
import { parseCommand } from '../src/shared/combat/commandParser.ts';

describe('fumée parseCommand', () => {
  it('accepte une commande valide du pack', () => {
    const r = parseCommand('ls -la', { fighterId: 'linus', shellPack: 'linux' });
    expect(r.valid).toBe(true);
    expect(r.damage).toBeGreaterThan(0);
  });

  it('rejette une commande inconnue', () => {
    const r = parseCommand('zzz', { fighterId: 'linus', shellPack: 'linux' });
    expect(r.valid).toBe(false);
    expect(r.damage).toBe(0);
  });
});
