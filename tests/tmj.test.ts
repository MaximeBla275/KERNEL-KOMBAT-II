// Tests du parseur .tmj client (pur) sur les vraies cartes E1.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { parseTmj, parseTsj, tileSrcRect } from '../src/shared/world/tmj.ts';

const MAPS = path.resolve(__dirname, '..', 'public', 'assets', 'maps');

describe('parseTmj (cartes E1)', () => {
  it('hall.tmj : dimensions, calques, portes, spawn', () => {
    const map = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, 'hall.tmj'), 'utf-8')));
    expect(map.roomId).toBe('hall');
    expect(map.width).toBe(36);
    expect(map.height).toBe(24);
    expect(map.tileW).toBe(32);
    expect(map.layers.map((l) => l.name)).toEqual(['ground', 'walls', 'collision']);
    for (const l of map.layers) expect(l.data.length).toBe(36 * 24);
    const doors = map.objects.filter((o) => o.type === 'door');
    expect(doors).toHaveLength(1);
    expect(doors[0].properties.doorId).toBe('hall_south');
    expect(doors[0].properties.targetRoom).toBe('linux_lab');
    expect(map.objects.some((o) => o.type === 'spawn' && o.properties.spawnId === 'default')).toBe(true);
    expect(map.tilesetSources[0].source).toBe('tilesets/prov.tsj');
  });

  it('linux_lab.tmj : 2 tables avec sièges', () => {
    const map = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, 'linux_lab.tmj'), 'utf-8')));
    expect(map.roomId).toBe('linux_lab');
    const tables = map.objects.filter((o) => o.type === 'table');
    expect(tables.map((t) => t.properties.tableId)).toEqual(['linux_lab:1', 'linux_lab:2']);
    expect(map.objects.filter((o) => o.type === 'seat')).toHaveLength(4);
    expect(map.objects.some((o) => o.type === 'door' && o.properties.targetRoom === 'hall')).toBe(true);
  });

  it('rejette un JSON invalide avec erreur claire', () => {
    expect(() => parseTmj({})).toThrow(/invalide/);
    expect(() => parseTmj({ width: 10, height: 10, tilewidth: 32, tileheight: 32, layers: [] })).toThrow(/roomId/);
  });

  it('parseTsj + tileSrcRect', () => {
    const tsj = parseTsj(JSON.parse(fs.readFileSync(path.join(MAPS, 'tilesets', 'prov.tsj'), 'utf-8')));
    expect(tsj.image).toBe('prov.png');
    expect(tsj.columns).toBe(4);
    expect(tileSrcRect(tsj, 1, 1)).toEqual({ sx: 0, sy: 0, sw: 32, sh: 32 });
    expect(tileSrcRect(tsj, 1, 4)).toEqual({ sx: 96, sy: 0, sw: 32, sh: 32 });
    expect(tileSrcRect(tsj, 1, 0)).toBeNull();
  });
});
