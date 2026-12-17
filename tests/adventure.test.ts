// Aventure solo (RPG) : logique pure + carte aventure.tmj + sprite bonus pingouin barbu.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  ADVENTURE_MAPS,
  ADVENTURE_SAVE_KEY,
  BOSS_FIGHTER,
  DEFAULT_ADVENTURE_SAVE,
  WILD_FIGHTERS,
  findSpawn,
  loadAdventureSave,
  pickWildFighter,
  pointInRect,
  resolveExit,
  rollEncounter,
  saveAdventureSave,
} from '../src/shared/adventure.ts';
import { parseTmj } from '../src/shared/world/tmj.ts';
import { parseManifest } from '../src/shared/spritesManifest.ts';
import { RoomId } from '../src/shared/protocol/messages.ts';
import { FIGHTERS } from '../src/shared/fighters.ts';

const MAPS = path.resolve(__dirname, '..', 'public', 'assets', 'maps');

describe('logique aventure (pur)', () => {
  it('rollEncounter respecte la probabilité', () => {
    expect(rollEncounter(() => 0.0, 0.14)).toBe(true);
    expect(rollEncounter(() => 0.99, 0.14)).toBe(false);
  });
  it('pickWildFighter renvoie toujours un combattant sauvage valide', () => {
    for (let i = 0; i < 50; i++) {
      const f = pickWildFighter(Math.random);
      expect(WILD_FIGHTERS).toContain(f);
      expect(FIGHTERS.some((x) => x.id === f)).toBe(true);
    }
    expect(WILD_FIGHTERS).not.toContain(BOSS_FIGHTER);
  });
  it('pointInRect', () => {
    const r = { x: 10, y: 10, width: 20, height: 20 };
    expect(pointInRect(15, 15, r)).toBe(true);
    expect(pointInRect(30, 30, r)).toBe(true);
    expect(pointInRect(31, 15, r)).toBe(false);
  });
  it('sauvegarde aventure persistée et tolérante (multi-cartes)', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(loadAdventureSave(storage)).toEqual(DEFAULT_ADVENTURE_SAVE);
    saveAdventureSave({ ...DEFAULT_ADVENTURE_SAVE, battlesWon: 3, battlesLost: 1, bossDefeated: true, mapId: 'aventure_parc', x: 100, y: 200, defeated: ['trainer:arch'] }, storage);
    expect(loadAdventureSave(storage)).toEqual({ ...DEFAULT_ADVENTURE_SAVE, battlesWon: 3, battlesLost: 1, bossDefeated: true, mapId: 'aventure_parc', x: 100, y: 200, defeated: ['trainer:arch'] });
    // ancienne sauvegarde v1 (sans mapId/x/y/defeated) -> migration par défaut
    store.set(ADVENTURE_SAVE_KEY, JSON.stringify({ battlesWon: 2, battlesLost: 0, bossDefeated: false }));
    expect(loadAdventureSave(storage)).toEqual({ ...DEFAULT_ADVENTURE_SAVE, battlesWon: 2 });
    // mapId inconnu -> retombe sur aventure
    store.set(ADVENTURE_SAVE_KEY, JSON.stringify({ ...DEFAULT_ADVENTURE_SAVE, mapId: 'nulle_part' }));
    expect(loadAdventureSave(storage).mapId).toBe('aventure');
    store.set(ADVENTURE_SAVE_KEY, '{cassé');
    expect(loadAdventureSave(storage)).toEqual(DEFAULT_ADVENTURE_SAVE);
  });
  it('resolveExit : transition carte vs quitter', () => {
    expect(resolveExit({ targetMap: 'aventure_parc', targetSpawn: 'from_route' })).toEqual({ kind: 'map', mapId: 'aventure_parc', spawnId: 'from_route' });
    expect(resolveExit({ targetMap: 'aventure_parc' })).toEqual({ kind: 'map', mapId: 'aventure_parc', spawnId: 'default' });
    expect(resolveExit({ targetMap: 'carte_inexistante' })).toEqual({ kind: 'quit' });
    expect(resolveExit({ label: 'SORTIE' })).toEqual({ kind: 'quit' });
  });
  it('findSpawn retrouve le spawn visé puis default', () => {
    const objs = [
      { type: 'spawn', properties: { spawnId: 'default' }, x: 64, y: 320 },
      { type: 'spawn', properties: { spawnId: 'from_parc' }, x: 864, y: 320 },
    ];
    expect(findSpawn(objs, 'from_parc')).toEqual({ x: 864, y: 320 });
    expect(findSpawn(objs, 'inconnu')).toEqual({ x: 64, y: 320 });
  });
});

describe('carte aventure.tmj', () => {
  const map = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, 'aventure.tmj'), 'utf-8')));
  it('a un spawn default et est dans l\'enum RoomId', () => {
    expect(RoomId.options).toContain('aventure');
    expect(map.roomId).toBe('aventure');
    expect(map.objects.some((o) => o.type === 'spawn' && o.properties.spawnId === 'default')).toBe(true);
  });
  it('a au moins 2 zones sauvages, 2 dresseurs et une sortie vers le parc', () => {
    const zones = map.objects.filter((o) => o.type === 'zone' && o.properties.encounter === 'wild');
    const trainers = map.objects.filter((o) => o.type === 'trainer');
    const exits = map.objects.filter((o) => o.type === 'exit');
    expect(zones.length).toBeGreaterThanOrEqual(2);
    expect(trainers.length).toBeGreaterThanOrEqual(2);
    expect(exits.some((o) => resolveExit(o.properties).kind === 'map')).toBe(true);
    expect(exits.some((o) => resolveExit(o.properties).kind === 'quit')).toBe(true);
    for (const o of trainers) {
      expect(FIGHTERS.some((f) => f.id === o.properties.fighterId)).toBe(true);
    }
  });
  it('a un calque collision avec bordure bloquée', () => {
    const col = map.layers.find((l) => l.name === 'collision');
    expect(col).toBeDefined();
    expect(col!.data[0]).not.toBe(0); // coin haut-gauche bloqué
  });
});

describe('sprite bonus pingouin barbu', () => {
  it('manifeste valide, tag idle présent', () => {
    const dir = path.resolve(__dirname, '..', 'public', 'assets', 'sprites', 'pingouin_barbu');
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, 'pingouin_barbu.json'), 'utf-8')));
    expect(m.tags.down).toBeDefined();
    expect(Object.keys(m.tags).length).toBeGreaterThanOrEqual(4);
    expect(fs.existsSync(path.join(dir, 'sheet.png'))).toBe(true);
  });
});
