// IA du mode Arcade : cadence, pauses, étoiles, soin, super et phase 2 mesurés contre le vrai moteur.
import { describe, expect, it } from 'vitest';
import { createArcadeCpu, ROUND_WARMUP_MS, type CpuAction, type CpuView } from '../src/shared/arcadeRun/cpu';
import { arcadeCpuTuning, type ArcadeLevel } from '../src/shared/arcadeRun/difficulty';
import { parseCommand } from '../src/shared/combat/commandParser';
import { applyExecute, createBattle } from '../src/shared/combat/rules';
import type { FighterId, ShellPack } from '../src/types/game';

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const VIEW: CpuView = { hp: 140, maxHp: 140, shield: 0, super: 0, overheated: false, foeHp: 140, foeShield: 0 };
type Timed = CpuAction & { at: number };

/** Fait tourner l'IA image par image (60 par seconde). */
function simulate(step: number, seconds: number, options: {
  level?: ArcadeLevel; fighterId?: FighterId; shell?: ShellPack; view?: (now: number) => Partial<CpuView>; seed?: number;
} = {}): Timed[] {
  const { level = 'normal', fighterId = 'ballmer', shell = 'windows', view = () => ({}), seed = 1 } = options;
  const cpu = createArcadeCpu(arcadeCpuTuning(step, level), fighterId, shell);
  const rand = seeded(seed);
  const out: Timed[] = [];
  cpu.startRound(0);
  for (let now = 0; now < seconds * 1000; now += 1000 / 60) {
    for (const action of cpu.step(now, { ...VIEW, ...view(now) }, rand)) out.push({ ...action, at: now });
  }
  return out;
}

const submits = (actions: Timed[]) => actions.filter((a) => a.k === 'submit');
const parse = (cmd: string, shell: ShellPack = 'windows') => parseCommand(cmd, { fighterId: 'ballmer', shellPack: shell });

describe('cadence', () => {
  it.each([0, 1, 2, 3, 4, 5, 6])('combat %i : vitesse et pause du tableau', (step) => {
    const { charDelayMs, pauseMs } = arcadeCpuTuning(step, 'normal');
    const actions = simulate(step, 60);
    expect(actions[0].at).toBeGreaterThanOrEqual(ROUND_WARMUP_MS);
    const typed = actions.filter((a) => a.k === 'type');
    const [first, second] = submits(actions);
    const line = typed.filter((a) => a.at > first.at && a.at <= second.at);
    // Sur toute la commande, l’écart ne dépasse pas une image.
    expect(Math.abs(line[line.length - 1].at - line[0].at - (line.length - 1) * charDelayMs)).toBeLessThan(17);
    // La pause se termine quand la commande suivante commence, un caractère avant sa première lettre.
    expect(Math.abs(line[0].at - first.at - pauseMs - charDelayMs)).toBeLessThan(40);
  });

  it('Difficile tape plus vite que Facile', () => {
    expect(submits(simulate(2, 90, { level: 'hard' })).length).toBeGreaterThan(submits(simulate(2, 90, { level: 'easy' })).length);
  });

  it('ne tape pas en surchauffe et ne rattrape pas le retard en rafale', () => {
    const actions = simulate(6, 20, { view: (now) => ({ overheated: now > 3000 && now < 9000 }) });
    expect(actions.filter((a) => a.at > 3010 && a.at < 9000)).toEqual([]);
    const after = actions.filter((a) => a.k === 'type' && a.at >= 9000).slice(0, 5);
    expect(after[4].at - after[0].at).toBeGreaterThan(400);
  });
});

describe('commandes', () => {
  it.each(['linux', 'windows', 'linux_turbo', 'windows_turbo'] as ShellPack[])('%s : étoiles dans les bornes du tableau', (shell) => {
    for (const step of [2, 4, 6]) {
      const { stars: [min, max] } = arcadeCpuTuning(step, 'normal');
      const cmds = submits(simulate(step, 400, { shell }));
      expect(cmds.length).toBeGreaterThan(20);
      for (const { cmd } of cmds) {
        const { valid, stars } = parse(cmd, shell);
        expect(valid, cmd).toBe(true);
        expect(stars, cmd).toBeGreaterThanOrEqual(min);
        expect(stars, cmd).toBeLessThanOrEqual(max);
      }
    }
  });

  it.each([[0, 1 / 5], [1, 1 / 6]])('combat %i : se trompe environ une fois sur cinq ou six', (step, rate) => {
    const cmds = submits(simulate(step, 6000));
    const wrong = cmds.filter(({ cmd }) => !parse(cmd).valid).length;
    expect(cmds.length).toBeGreaterThan(800);
    expect(Math.abs(wrong / cmds.length - rate)).toBeLessThan(0.04);
  });

  it('combat 4 : se soigne sous 40 % de vie, sauf avec un bouclier actif', () => {
    const domains = (view: Partial<CpuView>) => submits(simulate(3, 120, { view: () => view })).map(({ cmd }) => parse(cmd).domain);
    expect(new Set(domains({ hp: 50 }))).toEqual(new Set(['monitoring']));
    expect(domains({ hp: 50, shield: 2 }).some((d) => d !== 'monitoring')).toBe(true);
    expect(domains({ hp: 60 }).some((d) => d !== 'monitoring')).toBe(true);
  });

  it('combat 6 : garde son super tant qu’il ne met pas K.O.', () => {
    const full = (foeHp: number, foeShield = 0) =>
      submits(simulate(5, 60, { view: () => ({ super: 100, foeHp, foeShield }) })).map(({ cmd }) => parse(cmd).stars);
    expect(Math.max(...full(140))).toBeLessThan(3);
    expect(Math.max(...full(20, 1))).toBeLessThan(3);
    expect(Math.min(...full(20))).toBe(4);
    const battle = createBattle({ fighterId: 'linus', shell: 'linux' }, { fighterId: 'ballmer', shell: 'windows' }, { now: 0 });
    battle.p1.hp = 55;
    battle.p2.super = 100;
    const [{ cmd, durationMs }] = submits(simulate(5, 30, { view: () => ({ super: 100, foeHp: 55 }) }));
    applyExecute(battle, 'p2', cmd, 1000, durationMs);
    expect(battle.p1.hp).toBe(0);
  });
});

describe('boss', () => {
  it('phase 2 à 50 % : 15 % plus vite, attaque spéciale tout de suite puis toutes les 20 s', () => {
    const actions = simulate(6, 75, { view: (now) => ({ hp: now < 10_000 ? 71 : 70 }) });
    const phase = actions.filter((a) => a.k === 'phase2');
    expect(phase).toHaveLength(1);
    expect(phase[0].at).toBeGreaterThanOrEqual(10_000);
    const specials = actions.filter((a) => a.k === 'special').map((a) => a.at);
    expect(specials).toHaveLength(4);
    for (let i = 1; i < specials.length; i++) expect(Math.abs(specials[i] - specials[i - 1] - 20_000)).toBeLessThan(40);
    for (const at of specials.slice(0, 3)) {
      const next = submits(actions).find((a) => a.at > at)!;
      expect(parse(next.cmd).stars).toBe(4);
      const typed = actions.filter((a) => a.k === 'type' && a.at > at && a.at <= next.at);
      expect(typed).toHaveLength(next.cmd.length);
      expect(Math.abs((typed.at(-1)!.at - typed[0].at) / (typed.length - 1) - 110 / 1.15)).toBeLessThan(2);
    }
  });

  it('la phase 2 recommence à zéro au round suivant', () => {
    const cpu = createArcadeCpu(arcadeCpuTuning(6, 'normal'), 'gates', 'windows');
    cpu.startRound(0);
    expect(cpu.step(10, { ...VIEW, hp: 60 }, () => 0).map((a) => a.k)).toEqual(['phase2', 'special']);
    cpu.startRound(5000);
    expect(cpu.step(5010, VIEW, () => 0)).toEqual([]);
    expect(cpu.step(5020, { ...VIEW, hp: 60 }, () => 0).map((a) => a.k)).toEqual(['phase2', 'special']);
  });

  it('Linus « Kernel Panic » a ×1,12 sur tous les domaines, le Linus normal ne change pas', () => {
    const damage = (cmd: string, boss?: boolean) => {
      const battle = createBattle({ fighterId: 'clippy', shell: 'windows' }, { fighterId: 'linus', shell: 'linux', boss }, { now: 0 });
      applyExecute(battle, 'p2', cmd, 100);
      return 140 - battle.p1.hp;
    };
    const cmd = 'sudo nmap -sV -p 22,80 10.0.0.1 | grep open';
    expect(damage(cmd)).toBe(49);
    expect(damage(cmd, true)).toBe(Math.round(44 * 1.12 * 1.12));
    const normal = createBattle({ fighterId: 'clippy', shell: 'windows' }, { fighterId: 'linus', shell: 'linux' }, { now: 0 });
    expect('boss' in normal.p2).toBe(false);
  });
});
