// Mode Arcade (J3) : parcours, difficulté, score, continues et sauvegarde (docs/ARCADE.md).
import fs from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import {
  ARCADE_RECORDS_KEY, ARCADE_RUN_KEY, clearArcadeRun, loadArcadeRecords, loadArcadeRun, recordArcadeRun, saveArcadeRun,
} from '../src/client/arcadeStorage';
import type { StorageLike } from '../src/client/profile';
import { versusLines } from '../src/shared/arcadeRun/dialogue';
import { ARCADE_LEVELS, arcadeCpuTuning } from '../src/shared/arcadeRun/difficulty';
import { addRecord, emptyRecords, parseRecords, TOP_SIZE } from '../src/shared/arcadeRun/records';
import { buildArcadeRoute, isKernelPanic, rackTheme, RIVALS } from '../src/shared/arcadeRun/route';
import {
  acceptContinue, advanceRun, continueSeconds, continuesLeft, createArcadeRun, currentOpponent, declineContinue,
  finishBonus, finishFight, isContinueExpired, lastFightLines, parseRun, serializeRun, startBonus, startFight,
  type ArcadeRun,
} from '../src/shared/arcadeRun/run';
import { createTally, rackPercent, rackPoints, scoreLines, tallyEvents, totalPoints } from '../src/shared/arcadeRun/score';
import { applyExecute, applyTyping, createBattle } from '../src/shared/combat/rules';
import { allKeys, t } from '../src/shared/content/i18n';
import { FIGHTERS, getFighterById } from '../src/shared/fighters';
import type { FighterId } from '../src/types/game';

const newRun = (fighterId: FighterId = 'linus') =>
  createArcadeRun({ fighterId, shell: 'linux', level: 'normal', now: 1000, rand: () => 0.5 });
const win = (run: ArcadeRun, tally = createTally()) => finishFight(startFight(run), true, tally, () => 0);
const lose = (run: ArcadeRun, tally = createTally()) => finishFight(startFight(run), false, tally, () => 0);

/** Mène une partie jusqu'au combat voulu (index), bonus compris. */
function runAt(step: number, fighterId: FighterId = 'linus'): ArcadeRun {
  let run = newRun(fighterId);
  while (run.step < step) {
    run = advanceRun(win(run));
    if (run.phase === 'bonus_intro') run = advanceRun(finishBonus(startBonus(run), 0));
  }
  return run;
}

describe('parcours', () => {
  it.each(FIGHTERS.map(({ id }) => id))('%s : 7 combats, jamais soi-même, rival en 6e, bon boss', (id) => {
    const route = buildArcadeRoute(id);
    const { faction } = getFighterById(id);
    expect(route).toHaveLength(7);
    expect(route.map((o) => o.fighterId)).not.toContain(id);
    expect(new Set(route.slice(0, 5).map((o) => o.fighterId)).size).toBe(5);
    for (const o of route.slice(0, 5)) {
      expect(o.role).toBe('regular');
      expect(getFighterById(o.fighterId).faction).not.toBe(faction);
    }
    expect(route[5]).toMatchObject({ role: 'rival', fighterId: RIVALS[id] });
    expect(getFighterById(route[5].fighterId).faction).toBe(faction);
    expect(route[6]).toMatchObject({ role: 'boss', fighterId: faction === 'linux' ? 'gates' : 'linus', arena: 'campus_roof' });
    expect(isKernelPanic(route[6])).toBe(faction === 'windows');
    expect(rackTheme(id)).not.toBe(faction);
  });

  it('suit l’ordre et les arènes du document', () => {
    const summary = (id: FighterId) => buildArcadeRoute(id).map((o) => `${o.fighterId}@${o.arena}`);
    expect(summary('linus')).toEqual([
      'clippy@openspace', 'explorer@openspace', 'cortana@datacenter', 'bsod@cisco_room',
      'ballmer@redmond_cathedral', 'stallman@redmond_cathedral', 'gates@campus_roof',
    ]);
    expect(summary('clippy')).toEqual([
      'debian@openspace', 'redhat@openspace', 'tux@datacenter', 'arch@cisco_room',
      'stallman@datacenter', 'cortana@datacenter', 'linus@campus_roof',
    ]);
  });

  it('les rivalités sont réciproques', () => {
    for (const [id, rival] of Object.entries(RIVALS)) expect(RIVALS[rival]).toBe(id);
  });

  it('chaque écran VS a des répliques qui existent, dites par un des deux combattants', () => {
    const keys = new Set(allKeys());
    for (const { id } of FIGHTERS) {
      for (const o of buildArcadeRoute(id)) {
        const lines = versusLines(id, o.fighterId);
        expect(lines.length).toBeGreaterThan(1);
        for (const { speaker, key } of lines) {
          expect(keys.has(key), key).toBe(true);
          expect([id, o.fighterId]).toContain(speaker);
        }
      }
    }
    expect(versusLines('linus', 'stallman').map((l) => l.speaker)).toEqual(['stallman', 'linus', 'stallman', 'linus']);
  });
});

describe('difficulté', () => {
  it('Normal reprend le tableau', () => {
    const rows = [0, 1, 2, 3, 4, 5, 6].map((step) => {
      const c = arcadeCpuTuning(step, 'normal');
      return [c.difficulty, c.charDelayMs, c.pauseMs, c.hp, ...c.stars];
    });
    expect(rows).toEqual([
      ['intern', 220, 2400, 140, 1, 2],
      ['intern', 200, 2200, 140, 1, 2],
      ['sysadmin', 170, 1900, 140, 2, 3],
      ['sysadmin', 150, 1700, 147, 2, 3],
      ['sysadmin', 140, 1600, 154, 2, 4],
      ['guru', 125, 1500, 161, 3, 4],
      ['guru', 110, 1300, 182, 3, 4],
    ]);
    expect(arcadeCpuTuning(6, 'normal').phase2).toEqual({ atHpPct: 50, speedFactor: 1.15, specialEveryMs: 20_000 });
    expect(ARCADE_LEVELS).toHaveLength(3);
  });

  it('Facile : −20 % de vitesse et de PV ; Difficile : +15 %', () => {
    expect(arcadeCpuTuning(0, 'easy')).toMatchObject({ charDelayMs: 275, pauseMs: 3000, hp: 112 });
    expect(arcadeCpuTuning(6, 'hard')).toMatchObject({ charDelayMs: 96, pauseMs: 1130, hp: 209 });
  });
});

describe('score', () => {
  it('compte chaque ligne du document', () => {
    const tally = {
      damage: 300, secondsLeft: 100, perfectRounds: 1, fourStars: 3, supers: 2,
      overheats: 0, syntaxErrors: 0, roundDamageTaken: 0,
    };
    const lines = scoreLines(tally, { won: true, isBoss: true, continuesUsed: 0 });
    expect(Object.fromEntries(lines.map((l) => [l.id, l.points]))).toEqual({
      damage: 3000, time: 5000, perfect: 5000, four_stars: 1500, super: 2000,
      no_overheat: 1000, no_syntax_error: 1500, boss: 50_000,
    });
    expect(totalPoints(lines)).toBe(69_000);
    expect(totalPoints(scoreLines(tally, { won: true, isBoss: true, continuesUsed: 1 }))).toBe(19_000);
    expect(totalPoints(scoreLines(tally, { won: false, isBoss: false, continuesUsed: 0 }))).toBe(16_500);
    expect(totalPoints(scoreLines({ ...tally, overheats: 1, syntaxErrors: 2 }, { won: true, isBoss: false, continuesUsed: 0 }))).toBe(16_500);
  });

  it('relève les PV réellement perdus, les erreurs, les surchauffes et le PERFECT du moteur', () => {
    const battle = createBattle({ fighterId: 'linus', shell: 'linux' }, { fighterId: 'clippy', shell: 'windows' }, { now: 0 });
    const tally = createTally();
    const play = (run: () => { events: Parameters<typeof tallyEvents>[1] }) => {
      const before = { p1: battle.p1.hp, p2: battle.p2.hp };
      const { events } = run();
      tallyEvents(tally, events, before, { p1: battle.p1.hp, p2: battle.p2.hp }, battle.timerSec);
    };
    play(() => applyTyping(battle, 'p1', 'ls', 100));
    expect(tally.damage).toBe(2);
    play(() => applyExecute(battle, 'p1', 'zzz', 200));
    expect(tally.syntaxErrors).toBe(1);
    battle.p2.hp = 10;
    battle.timerSec = 42;
    play(() => applyExecute(battle, 'p1', 'sudo nmap -sV -p 22,80 10.0.0.1 | grep open', 300));
    // 49 dégâts théoriques, mais il ne restait que 10 PV.
    expect(tally).toMatchObject({ damage: 12, fourStars: 1, perfectRounds: 1, secondsLeft: 42, supers: 0 });
  });

  it('un soin ne rend pas un round PERFECT', () => {
    const battle = createBattle({ fighterId: 'debian', shell: 'linux' }, { fighterId: 'clippy', shell: 'windows' }, { now: 0 });
    const tally = createTally();
    const exec = (side: 'p1' | 'p2', cmd: string, now: number) => {
      const before = { p1: battle.p1.hp, p2: battle.p2.hp };
      tallyEvents(tally, applyExecute(battle, side, cmd, now).events, before, { p1: battle.p1.hp, p2: battle.p2.hp }, 50);
    };
    exec('p2', 'cls', 100);
    exec('p1', 'free -h', 200);
    expect(battle.p1.hp).toBe(battle.p1.maxHp);
    battle.p2.hp = 1;
    exec('p1', 'ls -la /var/log', 300);
    expect(tally.secondsLeft).toBe(50);
    expect(tally.perfectRounds).toBe(0);
  });

  it('rack : 100 % seulement s’il est tombé, 200 points par pour cent', () => {
    expect(rackPercent(240, 240)).toBe(0);
    expect(rackPercent(120, 240)).toBe(50);
    expect(rackPercent(1, 240)).toBe(99);
    expect(rackPercent(0, 240)).toBe(100);
    expect(rackPoints(100)).toBe(20_000);
  });
});

describe('partie', () => {
  it('enchaîne 7 combats, le bonus après le 3e, puis la fin', () => {
    let run = newRun();
    const seen: string[] = [];
    for (let i = 0; run.phase !== 'ending' && i < 40; i++) {
      seen.push(`${run.phase}:${run.step + 1}`);
      if (run.phase === 'vs') run = win(run);
      else if (run.phase === 'bonus_intro') run = finishBonus(startBonus(run), 100);
      else run = advanceRun(run);
    }
    expect(seen).toEqual([
      'vs:1', 'result:1', 'vs:2', 'result:2', 'vs:3', 'result:3', 'bonus_intro:3', 'bonus_result:3',
      'vs:4', 'result:4', 'vs:5', 'result:5', 'vs:6', 'result:6', 'vs:7', 'result:7',
    ]);
    // 7 × (sans surchauffe + sans erreur) + rack + boss sans continuer
    expect(run.score).toBe(7 * 2500 + 20_000 + 50_000);
    expect(lastFightLines(run).at(-1)).toMatchObject({ id: 'boss', points: 50_000 });
  });

  it('3 continues : même combat, score remis à 0, puis Game Over', () => {
    let run = runAt(3);
    expect(run.score).toBeGreaterThan(0);
    for (const left of [2, 1, 0]) {
      run = lose(run, { ...createTally(), damage: 50 });
      expect(run.phase).toBe('continue');
      expect(run.score).toBeGreaterThanOrEqual(500);
      run = acceptContinue(run);
      expect(run).toMatchObject({ phase: 'vs', step: 3, score: 0 });
      expect(continuesLeft(run)).toBe(left);
    }
    run = lose(run, { ...createTally(), damage: 50 });
    expect(run).toMatchObject({ phase: 'game_over', score: 500 });
  });

  it('refuser de continuer garde le score', () => {
    const run = declineContinue(lose(runAt(1), { ...createTally(), damage: 10 }));
    expect(run).toMatchObject({ phase: 'game_over', score: 2600 });
  });

  it('le compte à rebours va de 10 à 0', () => {
    expect([0, 999, 1000, 9999, 10_000, 60_000].map(continueSeconds)).toEqual([10, 10, 9, 1, 0, 0]);
    expect(isContinueExpired(10_999)).toBe(false);
    expect(isContinueExpired(11_000)).toBe(true);
  });

  it('une transition hors de sa phase ne change rien', () => {
    const run = newRun();
    expect(finishFight(run, true, createTally(), () => 0)).toBe(run);
    expect(acceptContinue(run)).toBe(run);
    expect(finishBonus(run, 100)).toBe(run);
    expect(advanceRun(run)).toBe(run);
  });
});

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('sauvegarde', () => {
  it('rend la partie telle quelle, et rejoue depuis le début un combat ou un bonus coupé', () => {
    const storage = memoryStorage();
    for (const run of [newRun(), win(newRun()), lose(newRun()), runAt(4, 'gates')]) {
      saveArcadeRun(run, storage);
      expect(loadArcadeRun(storage)).toEqual(run);
    }
    saveArcadeRun(startFight(runAt(5)), storage);
    expect(loadArcadeRun(storage)).toEqual(runAt(5));
    const bonus = advanceRun(win(runAt(2)));
    saveArcadeRun(startBonus(bonus), storage);
    expect(loadArcadeRun(storage)).toEqual(bonus);
    clearArcadeRun(storage);
    expect(loadArcadeRun(storage)).toBeNull();
  });

  it.each([
    ['texte illisible', '{oups'],
    ['null', 'null'],
    ['tableau', '[]'],
    ['perso inconnu', { fighterId: 'bob' }],
    ['pack inconnu', { shell: 'zsh' }],
    ['combat 8', { step: 7 }],
    ['score négatif', { score: -5 }],
    ['score en texte', { score: '999' }],
    ['4 continues', { continuesUsed: 4 }],
    ['phase inconnue', { phase: 'gagné' }],
    ['fin au combat 1', { phase: 'ending' }],
    ['bonus au combat 1', { phase: 'bonus' }],
    ['résultat sans combat', { phase: 'result' }],
    ['autre version', { version: 2 }],
    ['partie terminée', { phase: 'game_over' }],
  ])('refuse : %s', (_name, change) => {
    const raw = typeof change === 'string' ? change : JSON.stringify({ ...newRun(), ...change });
    expect(parseRun(raw)).toBeNull();
  });

  it('la version de contrôle, elle, passe', () => {
    expect(parseRun(serializeRun(newRun()))).toEqual(newRun());
  });

  it('un stockage interdit ne lève pas d’erreur', () => {
    const broken: StorageLike = {
      getItem: () => { throw new Error('interdit'); },
      setItem: () => { throw new Error('plein'); },
      removeItem: () => { throw new Error('interdit'); },
    };
    expect(loadArcadeRun(broken)).toBeNull();
    expect(() => saveArcadeRun(newRun(), broken)).not.toThrow();
    expect(() => clearArcadeRun(broken)).not.toThrow();
    expect(loadArcadeRecords(broken)).toEqual(emptyRecords());
  });
});

describe('records', () => {
  const over = (score: number, id: string): ArcadeRun => ({ ...newRun(), id, score, step: 2, phase: 'game_over' });

  it('garde les 10 meilleurs, sans doublon ni score nul', () => {
    let records = emptyRecords();
    for (let i = 0; i <= 12; i++) records = addRecord(records, over(i * 100, `r${i}`), 5);
    expect(records.top).toHaveLength(TOP_SIZE);
    expect(records.top[0]).toMatchObject({ score: 1200, fightsWon: 2, at: 5 });
    expect(addRecord(records, over(1200, 'r12'), 9)).toEqual(records);
    expect(addRecord(emptyRecords(), over(0, 'zero'), 5).top).toEqual([]);
    expect(addRecord(emptyRecords(), newRun(), 5)).toEqual(emptyRecords());
  });

  it('note le perso avec lequel le mode est fini', () => {
    const storage = memoryStorage();
    const end = advanceRun(win(runAt(6, 'tux')));
    expect(end.phase).toBe('ending');
    recordArcadeRun(end, 7, storage);
    const records = recordArcadeRun(end, 8, storage);
    expect(records.cleared).toEqual(['tux']);
    expect(records.top).toHaveLength(1);
    expect(records.top[0]).toMatchObject({ fightsWon: 7, at: 7 });
    expect(loadArcadeRecords(storage)).toEqual(records);
    expect([...storage.data.keys()]).toEqual([ARCADE_RECORDS_KEY]);
    expect(ARCADE_RUN_KEY).not.toBe(ARCADE_RECORDS_KEY);
  });

  it('écarte les lignes abîmées et garde les autres', () => {
    const good = addRecord(emptyRecords(), over(300, 'ok'), 5).top[0];
    const raw = JSON.stringify({ version: 1, top: [{ score: 'x' }, good, null, { ...good, fighterId: 'bob' }], cleared: ['tux', 'bob', 'tux'] });
    expect(parseRecords(raw)).toEqual({ version: 1, top: [good], cleared: ['tux'] });
    for (const bad of ['{', 'null', '3', '{"version":9,"top":[]}']) expect(parseRecords(bad)).toEqual(emptyRecords());
  });
});

describe('textes', () => {
  it('les fins sont celles de docs/ARCADE.md § 8, mot pour mot', () => {
    const doc = fs.readFileSync(path.resolve(import.meta.dirname, '../docs/ARCADE.md'), 'utf-8').split('## 8.')[1].replace(/\s+/g, ' ');
    for (const id of [...FIGHTERS.map((f) => f.id), 'kernel_panic']) {
      const text = t(`arcade.endings.${id}`);
      expect(text.length).toBeGreaterThan(60);
      expect(doc, id).toContain(`— ${text}`);
    }
  });

  it('le perso en cours a bien un adversaire à chaque étape', () => {
    for (let step = 0; step < 7; step++) expect(currentOpponent(runAt(step)).fighterId).toBe(buildArcadeRoute('linus')[step].fighterId);
  });
});
