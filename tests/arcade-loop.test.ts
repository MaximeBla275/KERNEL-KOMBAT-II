// Boucle de combat réelle (useBattleLoop) pilotée image par image, sans navigateur :
// React est remplacé par des hooks minimaux, le reste du code est celui du jeu.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async () => (await import('./helpers/miniReact')).reactMock);
vi.mock('../src/client/commandDex', () => ({ recordCombatDiscovery: () => {} }));
vi.mock('../src/engine/soundEngine', () => ({
  soundEngine: new Proxy({}, { get: (_t, name) => (...args: unknown[]) => { sounds.push([String(name), ...args]); } }),
}));

import { renderHooks, resetHooks } from './helpers/miniReact';
import type { MatchSummaryData } from '../src/components/BattleArena';
import type { ArcadeBattleOptions } from '../src/components/battle/arcadeOptions';
import { useBattleLoop, type BattleLoopOptions } from '../src/components/battle/useBattleLoop';
import { arcadeBattleOptions, arcadeSettings } from '../src/components/arcadeRun/battleSetup';
import { DEFAULT_SETTINGS } from '../src/data/fightersAndStages';
import { createArcadeRun, startFight, type ArcadeRun } from '../src/shared/arcadeRun/run';
import type { FighterId } from '../src/types/game';

const sounds: unknown[][] = [];
const STRONG = [
  'sudo nmap -sV -p 22,80 10.0.0.1 | grep open',
  'grep -rnE "ERR|CRIT" /var/log | awk \'{print $1}\' | sort -u',
  'find /var/log -name "*.log" | xargs -P 4 gzip',
];

let frame: ((now: number) => void) | null = null;
let timers: { at: number; run: () => void }[] = [];
let clock = 0;

beforeEach(() => {
  resetHooks();
  sounds.length = 0;
  frame = null;
  timers = [];
  clock = 1_000_000;
  vi.spyOn(Date, 'now').mockImplementation(() => clock);
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => { frame = run; return 1; });
  vi.stubGlobal('cancelAnimationFrame', () => { frame = null; });
  vi.stubGlobal('window', {
    setTimeout: (run: () => void, delay: number) => { timers.push({ at: clock + delay, run }); return 0; },
    clearTimeout: () => {}, addEventListener: () => {}, removeEventListener: () => {},
    localStorage: { getItem: () => null, setItem: () => {} },
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function open(options: Partial<BattleLoopOptions> & { p2Id: FighterId }) {
  const ends: MatchSummaryData[] = [];
  const props: BattleLoopOptions = {
    p1Id: 'linus', stageId: 'openspace', mode: 'arcade', settings: DEFAULT_SETTINGS,
    onMatchEnd: (s) => { ends.push(s); }, ...options,
  };
  let loop = renderHooks(() => useBattleLoop(props));
  return {
    ends,
    get loop() { return loop; },
    /** Avance de `ms`, une image de 16 ms à la fois ; `each` joue avant chaque image. */
    run(ms: number, each?: (loop: ReturnType<typeof useBattleLoop>) => void) {
      for (const stop = clock + ms; clock < stop && ends.length === 0;) {
        clock += 16;
        each?.(loop);
        frame?.(clock);
        const due = timers.filter((x) => x.at <= clock);
        timers = timers.filter((x) => x.at > clock);
        due.forEach((x) => x.run());
        loop = renderHooks(() => useBattleLoop(props));
      }
    },
  };
}

function arcade(step: number, fighterId: FighterId = 'linus', patch: Partial<ArcadeRun> = {}) {
  const run: ArcadeRun = {
    ...startFight(createArcadeRun({ fighterId, shell: 'linux', level: 'normal', now: 1, rand: () => 0 })),
    step, score: 700, ...patch,
  };
  return { arcade: arcadeBattleOptions(run) as ArcadeBattleOptions, settings: arcadeSettings({ ...DEFAULT_SETTINGS, gameSpeed: 1.5, baseHp: 200, roundTimeSec: 60 }, run) };
}

/** Joueur qui lance une commande forte dès que la précédente est refroidie. */
function attacker(everyMs: number) {
  let next = 0;
  let i = 0;
  return (loop: ReturnType<typeof useBattleLoop>) => {
    if (loop.simRef.current.phase !== 'FIGHT' || clock < next || loop.rulesRef.current.p1.overheatUntil > clock) return;
    next = clock + everyMs;
    loop.executeCommand('p1', STRONG[i++ % STRONG.length], false, 5000);
  };
}

describe('combat du parcours', () => {
  it('applique PV, règles fixes et score, puis rend le relevé', () => {
    const game = open({ p2Id: 'bsod', ...arcade(3) });
    expect(game.loop.rulesRef.current.p2.maxHp).toBe(147);
    expect(game.loop.rulesRef.current.p1.maxHp).toBe(140);
    expect(game.loop.hud.p1.score).toBe(700);
    game.run(120_000, attacker(1200));
    expect(game.ends).toHaveLength(1);
    const [end] = game.ends;
    expect(end).toMatchObject({ winner: 'p1', p1Rounds: 2 });
    const tally = end.arcade!.tally;
    // Deux rounds gagnés : au moins les PV de l'IA deux fois.
    expect(tally.damage).toBeGreaterThanOrEqual(294);
    expect(tally.fourStars).toBeGreaterThan(3);
    expect(tally.secondsLeft).toBeGreaterThan(100);
    expect(tally.syntaxErrors).toBe(0);
    expect(game.loop.simRef.current.p1.score).toBeGreaterThan(700 + tally.damage * 10);
    // Au 2e round, l'IA repart avec tous ses PV renforcés.
    expect(game.loop.rulesRef.current.p2.maxHp).toBe(147);
  });

  it('le joueur passif perd, l’IA frappe vraiment', () => {
    const game = open({ p2Id: 'ballmer', ...arcade(4) });
    game.run(220_000);
    expect(game.ends[0]).toMatchObject({ winner: 'p2', p2Rounds: 2 });
    expect(game.ends[0].arcade!.tally).toMatchObject({ damage: 0, perfectRounds: 0, secondsLeft: 0 });
  });

  it('boss : musique du boss, phase 2 et super combo par le moteur', () => {
    const game = open({ p2Id: 'gates', ...arcade(6) });
    game.run(100);
    expect(sounds).toContainEqual(['setMusicTrack', 'boss']);
    game.run(1700);
    game.loop.rulesRef.current.p2.hp = 90;
    game.loop.rulesRef.current.p1.hp = 140;
    const labels: string[] = [];
    let superSeen = false;
    game.run(9000, (loop) => {
      for (const f of loop.simRef.current.floatingTexts) if (!labels.includes(f.text)) labels.push(f.text);
      superSeen ||= loop.simRef.current.superFlashOwner === 'p2';
    });
    expect(labels).toContain('PHASE 2');
    expect(labels).toContain('ATTAQUE SPÉCIALE');
    expect(superSeen).toBe(true);
  });

  it('Bill Gates en rival n’a ni musique de boss ni phase 2', () => {
    const game = open({ p1Id: 'ballmer', p2Id: 'gates', ...arcade(5, 'ballmer') });
    game.run(100);
    expect(sounds).not.toContainEqual(['setMusicTrack', 'boss']);
    expect(game.loop.rulesRef.current.p2.maxHp).toBe(161);
  });
});

describe('rack du parcours', () => {
  const rack = (fighterId: FighterId = 'linus') => ({
    mode: 'bonus_rack' as const, stageId: 'windows_rack' as const, ...arcade(2, fighterId, { phase: 'bonus' }),
  });

  it('tombe avant 30 s sans surchauffe : 100 %', () => {
    const game = open({ p2Id: 'cortana', ...rack() });
    game.run(60_000, attacker(1500));
    expect(game.ends).toHaveLength(1);
    expect(game.ends[0]).toMatchObject({ rackDestroyed: true });
    expect(game.ends[0].arcade!.rackPct).toBe(100);
    expect(game.loop.simRef.current.p1.score).toBe(700 + 20_000);
  });

  it('s’arrête à 30 s et rend le pourcentage détruit', () => {
    const game = open({ p2Id: 'tux', ...rack('clippy') });
    const started = clock;
    let done = false;
    game.run(60_000, (loop) => {
      if (done || loop.simRef.current.phase !== 'FIGHT') return;
      done = true;
      loop.executeCommand('p1', STRONG[0], false, 5000);
    });
    expect((clock - started) / 1000).toBeGreaterThan(31);
    expect((clock - started) / 1000).toBeLessThan(35);
    const { rackHp, rackMaxHp } = game.loop.simRef.current;
    expect(rackHp).toBeLessThan(rackMaxHp);
    expect(game.ends[0].arcade!.rackPct).toBe(Math.round((1 - rackHp / rackMaxHp) * 100));
  });
});

describe('pause', () => {
  /** Lance le combat, puis met en pause une fois la frappe ouverte. */
  function pausedGame(options: Partial<BattleLoopOptions> & { p2Id: FighterId }) {
    const game = open(options);
    game.run(1700);
    expect(game.loop.simRef.current.phase).toBe('FIGHT');
    game.loop.setPaused(true);
    game.run(32);
    return game;
  }

  it('aucune attaque du joueur ne passe : commande, frappe, coup direct ou renfort', () => {
    const game = pausedGame({ p2Id: 'gates', ...arcade(6) });
    const { rulesRef, simRef } = game.loop;
    const before = rulesRef.current.p2.hp;
    game.loop.executeCommand('p1', STRONG[0], false, 5000);
    expect(rulesRef.current.p2.hp).toBe(before);
    game.loop.applyTypingFor('p1', 'ls ');
    expect(rulesRef.current.p2.hp).toBe(before);
    game.loop.directHit('p1');
    expect(rulesRef.current.p2.hp).toBe(before);
    game.loop.callTagAssist('p1');
    expect(simRef.current.assists).toHaveLength(0);
    expect(simRef.current.projectiles).toHaveLength(0);
    expect(simRef.current.p1.score).toBe(700);

    game.loop.setPaused(false);
    game.run(16);
    game.loop.executeCommand('p1', STRONG[0], false, 5000);
    expect(rulesRef.current.p2.hp).toBeLessThan(before);
  });

  it('le rack ne prend rien non plus', () => {
    const game = pausedGame({ p2Id: 'cortana', mode: 'bonus_rack', stageId: 'windows_rack', ...arcade(2, 'linus', { phase: 'bonus' }) });
    game.loop.executeCommand('p1', STRONG[0], false, 5000);
    expect(game.loop.simRef.current.projectiles).toHaveLength(0);
  });

  it('à la reprise, le terminal retrouve le focus, même après une surchauffe', () => {
    const game = open({ p2Id: 'gates', ...arcade(6) });
    game.run(1700);
    const focus = vi.fn();
    game.loop.p1InputRef.current = { focus } as unknown as HTMLInputElement;
    game.loop.rulesRef.current.p1.overheatUntil = clock + 500;
    game.loop.mirrorRules();
    game.run(100);
    game.loop.setPaused(true);
    game.run(100);
    expect(focus).not.toHaveBeenCalled();
    game.loop.setPaused(false);
    game.run(100);
    expect(focus).not.toHaveBeenCalled(); // champ encore bloqué par la surchauffe
    game.run(400);
    expect(focus).toHaveBeenCalledTimes(1);
  });
});

describe('sans option', () => {
  it('le combat libre garde ses réglages, son IA et son résumé', () => {
    const game = open({ p2Id: 'gates', settings: { ...DEFAULT_SETTINGS, baseHp: 200, difficulty: 'intern' } });
    expect(game.loop.rulesRef.current.p2.maxHp).toBe(200);
    let typed = false;
    game.run(200_000, (loop) => {
      typed ||= loop.p2Input.length > 0;
      attackFree(loop);
    });
    expect(sounds).toContainEqual(['setMusicTrack', 'boss']);
    expect(typed).toBe(true);
    expect(game.ends).toHaveLength(1);
    expect(game.ends[0]).not.toHaveProperty('arcade');
    expect(game.loop.simRef.current.p1.score).toBe(0);
  });
  const attackFree = attacker(1200);

  it('le rack bonus libre garde ses textes et ses réglages', () => {
    const game = open({ p2Id: 'gates', mode: 'bonus_rack', stageId: 'windows_rack' });
    expect(game.loop.hud.timer).toBe(45);
    expect(game.loop.simRef.current.bannerSubtext).toBe('DETRUISEZ LE RACK WINDOWS EN 45S!');
    expect(game.loop.rulesRef.current.p2.maxHp).toBe(140);
  });
});
