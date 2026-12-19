import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
  ADVENTURE_MAPS, ADVENTURE_TRIALS, adventureChallenge, adventureSaveSchema,
  adventureTrialProgress, adventureVictoryKey, BOSS_FIGHTER, DEFAULT_ADVENTURE_SAVE, WILD_FIGHTERS,
} from '../src/shared/adventure';
import { BESTIARY } from '../src/shared/bestiary';
import { parseTmj } from '../src/shared/world/tmj';

it('les trois cartes contiennent exactement les six défis annoncés et un combat ultime', () => {
  const trainers: Array<{ mapId: string; fighterId: string }> = [];
  const bosses: string[] = [];
  for (const [mapId, { file }] of Object.entries(ADVENTURE_MAPS)) {
    const map = parseTmj(JSON.parse(readFileSync('public/assets/maps/' + file, 'utf8')));
    for (const o of map.objects) {
      if (o.type === 'trainer') trainers.push({ mapId, fighterId: String(o.properties.fighterId) });
      if (o.type === 'boss') bosses.push(String(o.properties.fighterId));
    }
  }
  expect(trainers).toEqual(ADVENTURE_TRIALS.map(({ mapId, fighterId }) => ({ mapId, fighterId })));
  expect(bosses).toEqual([BOSS_FIGHTER]);
});

it('cinq victoires de défi ne suffisent pas, même avec cent victoires au compteur', () => {
  const { defeated } = adventureSaveSchema.parse({
    ...DEFAULT_ADVENTURE_SAVE, battlesWon: 100,
    defeated: ADVENTURE_TRIALS.slice(0, 5).map(t => 'trainer:' + t.fighterId),
  });
  const won = new Set(defeated);
  expect(adventureTrialProgress(won)).toMatchObject({ completed: 5, total: 6, unlocked: false });
  expect(adventureChallenge('boss', BOSS_FIGHTER, won)).toEqual({ status: 'locked' });
  expect(adventureVictoryKey('boss', BOSS_FIGHTER, won)).toBeUndefined();
  expect(adventureVictoryKey('wild', 'explorer', won)).toBeUndefined();
  expect(adventureVictoryKey('trainer', 'ballmer', won)).toBeUndefined();
  expect(adventureChallenge('trainer', 'clippy', won)).toEqual({ status: 'ignored' });
});

it('le sixième défi ouvre le boss à la reprise et aucune rencontre ne se valide deux fois', () => {
  const won = new Set<string>();
  for (const { fighterId } of ADVENTURE_TRIALS) {
    const key = adventureVictoryKey('trainer', fighterId, won);
    expect(key).toBe('trainer:' + fighterId);
    won.add(key!);
    expect(adventureChallenge('trainer', fighterId, won)).toEqual({ status: 'ignored' });
  }
  const reloaded = adventureSaveSchema.parse({ ...DEFAULT_ADVENTURE_SAVE, defeated: [...won] });
  expect(adventureTrialProgress(reloaded.defeated)).toMatchObject({ completed: 6, unlocked: true, remaining: [] });
  const fromDisk = new Set(reloaded.defeated);
  expect(adventureChallenge('boss', BOSS_FIGHTER, fromDisk)).toEqual({ status: 'ready', key: 'boss:gates', fighterId: 'gates' });
  fromDisk.add(adventureVictoryKey('boss', BOSS_FIGHTER, fromDisk)!);
  expect(adventureChallenge('boss', BOSS_FIGHTER, fromDisk)).toEqual({ status: 'ignored' });
});

it('les rencontres au hasard sont des créatures du bestiaire, pas des défis', () => {
  expect(WILD_FIGHTERS).toEqual(BESTIARY.filter(c => !c.artTag).map(c => c.fighterId));
  expect(WILD_FIGHTERS).not.toContain(BOSS_FIGHTER);
  expect(adventureTrialProgress(['wild:explorer', 'trainer:stadium', 'boss:gates', 'trainer:arch', 'trainer:arch']).completed).toBe(1);
});

it('les anciennes aventures déjà achevées ne perdent pas leur victoire', () => {
  const old = { ...DEFAULT_ADVENTURE_SAVE, defeated: ['boss:gates'], bossDefeated: true, battlesWon: 1 };
  expect(adventureSaveSchema.parse(old)).toEqual(old);
});
