// Mode Arcade de bout en bout : du choix du perso à l'écran de fin, avec sauvegarde et records.
// Le composant ArcadeMode est exécuté pour de vrai ; seules les fins de combat sont simulées.
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('react', async () => (await import('./helpers/miniReact')).reactMock);
vi.mock('../src/engine/soundEngine', () => ({ soundEngine: new Proxy({}, { get: () => () => {} }) }));

import { renderHooks, resetHooks } from './helpers/miniReact';
import { ARCADE_RECORDS_KEY, ARCADE_RUN_KEY } from '../src/client/arcadeStorage';
import { ArcadeMode } from '../src/components/arcadeRun/ArcadeMode';
import { ArcadePanel } from '../src/components/arcadeRun/ArcadePanel';
import { DEFAULT_SETTINGS } from '../src/data/fightersAndStages';
import { createTally } from '../src/shared/arcadeRun/score';

type Props = Record<string, any>;
const store = new Map<string, string>();
const fetchSpy = vi.fn();
const onExit = vi.fn();

beforeEach(() => {
  resetHooks();
  store.clear();
  fetchSpy.mockClear();
  vi.stubGlobal('fetch', fetchSpy);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

/** Écran affiché : nom du composant et props. Pour un combat : l'arène, puis les réglages. */
function screen(): { name: string; props: Props; settings?: Props } {
  const el = renderHooks(() => ArcadeMode({ profile: null, settings: DEFAULT_SETTINGS, onSettingsChange: () => {}, onExit })) as ReactElement<Props>;
  const shown = typeof el.type === 'function' ? el : el.props.children[0];
  return { name: shown.type.name, props: shown.props, settings: shown === el ? undefined : el.props.children[1].props };
}

const endFight = (winner: 'p1' | 'p2' | 'draw', rackPct = 0) => ({
  winner, arcade: { tally: { ...createTally(), damage: 100 }, rackPct },
});

function startRun(fighterId = 'clippy') {
  screen().props.onChange({ fighterId, shell: 'windows', level: 'hard' });
  screen().props.onStart();
}

it('joue les 7 combats, le bonus et la fin, puis enregistre le record une seule fois', () => {
  startRun();
  const seen: string[] = [];
  for (let i = 0; i < 40; i++) {
    const { name, props } = screen();
    if (name === 'ArcadeEnding') break;
    if (name === 'BattleArena') {
      seen.push(props.mode === 'bonus_rack' ? 'bonus' : props.p2Id);
      props.onMatchEnd(endFight('p1', 40));
      props.onMatchEnd(endFight('p1', 40)); // un doublon ne compte pas
    } else (props.onStart ?? props.onNext)();
  }
  expect(seen).toEqual(['debian', 'redhat', 'tux', 'bonus', 'arch', 'stallman', 'cortana', 'linus']);
  const end = screen();
  expect(end.name).toBe('ArcadeEnding');
  expect(end.props.run.score).toBe(7 * (1000 + 2500) + 8000 + 50_000);
  expect(end.props.isBest).toBe(true);
  end.props.onDone();
  const setup = screen();
  expect(setup.name).toBe('ArcadeSetup');
  expect(setup.props.saved).toBeNull();
  expect(setup.props.records).toMatchObject({ cleared: ['clippy'], top: [{ score: 82_500, level: 'hard' }] });
  expect(store.has(ARCADE_RUN_KEY)).toBe(false);
  expect(fetchSpy).not.toHaveBeenCalled();
});

it('donne à l’arène le boss, ses PV, le pack choisi et des règles fixes', () => {
  startRun();
  for (let i = 0; i < 40; i++) {
    const { name, props } = screen();
    if (name === 'BattleArena' && props.p2Id === 'linus') break;
    if (name === 'BattleArena') props.onMatchEnd(endFight('p1'));
    else (props.onStart ?? props.onNext)();
  }
  const { props } = screen();
  expect(props.p2Name).toBe('LINUS « KERNEL PANIC »');
  expect(props.arcade).toMatchObject({ kind: 'fight', boss: true, finalBoss: true, cpu: { hp: 209, difficulty: 'guru' } });
  expect(props.settings).toMatchObject({ p1Shell: 'windows', p2Shell: 'linux', gameSpeed: 1, roundTimeSec: 99, baseHp: 140, maxChain: 2 });
});

it('défaite et égalité ouvrent Continue ?, trois fois, puis Game Over', () => {
  startRun('linus');
  for (const winner of ['p2', 'draw', 'p2'] as const) {
    screen().props.onStart();
    screen().props.onMatchEnd(endFight(winner));
    expect(screen().name).toBe('ArcadeContinue');
    screen().props.onAccept();
    expect(screen()).toMatchObject({ name: 'ArcadeVersus', props: { run: { step: 0, score: 0 } } });
  }
  screen().props.onStart();
  screen().props.onMatchEnd(endFight('p2'));
  const over = screen();
  expect(over.name).toBe('ArcadeGameOver');
  expect(over.props.run.score).toBe(1000);
  expect(store.has(ARCADE_RUN_KEY)).toBe(false);
  expect(JSON.parse(store.get(ARCADE_RECORDS_KEY)!).top).toHaveLength(1);
  over.props.onRestart();
  expect(screen().name).toBe('ArcadeVersus');
});

it('quitter un combat garde la partie, ignore sa fin en retard et permet de reprendre', () => {
  startRun('tux');
  screen().props.onStart();
  screen().props.onMatchEnd(endFight('p1'));
  screen().props.onNext();
  screen().props.onStart();
  const late = screen().props.onMatchEnd;
  screen().props.onExitToSelect();
  late(endFight('p1'));
  const setup = screen();
  expect(setup.name).toBe('ArcadeSetup');
  expect(setup.props.saved).toMatchObject({ fighterId: 'tux', step: 1, phase: 'vs', score: 3500 });
  setup.props.onResume();
  expect(screen()).toMatchObject({ name: 'ArcadeVersus', props: { run: { step: 1 } } });
  screen().props.onStart();
  late(endFight('p2'));
  expect(screen().name).toBe('BattleArena');
});

it('les réglages ouverts en fin de combat ne se rouvrent pas au combat suivant', () => {
  startRun('tux');
  screen().props.onStart();
  screen().props.onOpenSettings();
  expect(screen().settings!.open).toBe(true);
  screen().props.onMatchEnd(endFight('p1'));
  screen().props.onNext();
  screen().props.onStart();
  expect(screen()).toMatchObject({ name: 'BattleArena', settings: { open: false } });
});

it('un double clic ne valide pas aussi l’écran suivant', () => {
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
  vi.stubGlobal('window', { ...window, setTimeout: () => 0, clearTimeout: () => {} });
  const onClick = vi.fn();
  const click = () => {
    const panel = renderHooks(() => ArcadePanel({ title: 'Fin', background: '', primary: { label: 'TERMINER', onClick }, children: null }));
    const buttons: Props[] = [];
    const walk = (node: any): void => {
      if (Array.isArray(node)) node.forEach(walk);
      else if (node?.props) {
        if (node.type === 'button') buttons.push(node.props);
        walk(node.props.children);
      }
    };
    walk(panel);
    buttons[0].onClick();
  };
  click();
  clock.mockReturnValue(1300);
  click();
  expect(onClick).not.toHaveBeenCalled();
  clock.mockReturnValue(1600);
  click();
  expect(onClick).toHaveBeenCalledTimes(1);
  clock.mockRestore();
});

it('une sauvegarde abîmée est ignorée', () => {
  store.set(ARCADE_RUN_KEY, '{"version":1,"step":99}');
  store.set(ARCADE_RECORDS_KEY, 'n’importe quoi');
  expect(screen().props).toMatchObject({ saved: null, records: { top: [], cleared: [] } });
});
