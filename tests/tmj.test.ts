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
  });

  it('linux_lab.tmj : 2 tables avec sièges', () => {
    const map = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, 'linux_lab.tmj'), 'utf-8')));
    expect(map.roomId).toBe('linux_lab');
    const tables = map.objects.filter((o) => o.type === 'table');
    expect(tables.map((t) => t.properties.tableId)).toEqual(['linux_lab:1', 'linux_lab:2']);
    expect(map.objects.filter((o) => o.type === 'seat')).toHaveLength(4);
    expect(map.objects.some((o) => o.type === 'door' && o.properties.targetRoom === 'hall')).toBe(true);
  });

  it.each(['hall', 'linux_lab'])('%s : sol continu et seuil sur les cases ouvertes', (name) => {
    const map = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, name + '.tmj'), 'utf-8')));
    expect(map.tilesetSources).toEqual([{ firstgid: 1, source: 'tilesets/salon.tsj' }]);
    const raw = JSON.parse(fs.readFileSync(path.join(MAPS, 'tilesets', 'salon.tsj'), 'utf-8'));
    const tileset = parseTsj(raw);
    expect([tileset.tilewidth, tileset.tileheight, tileset.columns, raw.tilecount]).toEqual([32, 32, 8, 48]);
    const image = fs.readFileSync(path.join(MAPS, 'tilesets', tileset.image));
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([256, 192]);
    expect(raw.tiles).toEqual([{ id: 3, properties: [{ name: 'collides', type: 'bool', value: true }] }]);
    const ground = map.layers.find((layer) => layer.name === 'ground')!.data;
    const walls = map.layers.find((layer) => layer.name === 'walls')!.data;
    const collision = map.layers.find((layer) => layer.name === 'collision')!.data;
    const door = map.objects.find((object) => object.type === 'door')!;
    const thresholdRow = Math.floor(door.y / map.tileH);
    const thresholds = [];
    for (let i = 0; i < ground.length; i++) {
      const gid = ground[i] || walls[i];
      expect(gid).toBeGreaterThan(0);
      expect(gid).toBeLessThanOrEqual(raw.tilecount);
      expect(gid).not.toBe(4);
      expect(Boolean(walls[i])).toBe(Boolean(collision[i]));
      if (ground[i] === 17 || ground[i] === 19) {
        expect(collision[i]).toBe(0);
        expect(Math.floor(i / map.width)).toBe(thresholdRow);
        thresholds.push(ground[i]);
      }
    }
    expect(thresholds).toEqual([17, 19]);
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
