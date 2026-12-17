// Tests du parseur .tmj client (pur) sur les vraies cartes E1.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { parseManifest } from '../src/shared/spritesManifest.ts';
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
    expect(doors.map((door) => door.properties)).toEqual([
      { doorId: 'hall_south', targetRoom: 'linux_lab', targetSpawn: 'from_hall' },
      { doorId: 'hall_parvis', targetRoom: 'parvis', targetSpawn: 'from_hall' },
    ]);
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
    const thresholds = new Map<number, number[]>();
    for (const door of map.objects.filter((object) => object.type === 'door')) {
      thresholds.set(Math.floor(door.y / map.tileH), []);
    }
    for (let i = 0; i < ground.length; i++) {
      const gid = ground[i] || walls[i];
      expect(gid).toBeGreaterThan(0);
      expect(gid).toBeLessThanOrEqual(raw.tilecount);
      expect(gid).not.toBe(4);
      expect(Boolean(walls[i])).toBe(Boolean(collision[i]));
      if ([17, 18, 19].includes(ground[i])) {
        const row = thresholds.get(Math.floor(i / map.width));
        expect(row).toBeDefined();
        expect(collision[i]).toBe(0);
        row!.push(ground[i]);
      }
    }
    if (name === 'hall') {
      expect(thresholds.get(0)).toEqual([17, 18, 19]);
      expect(thresholds.get(23)).toEqual([17, 19]);
    } else {
      expect(thresholds.get(0)).toEqual([17, 19]);
    }
  });

  it.each(['hall', 'linux_lab'])('%s : points de décor et images placés', (name) => {
    const raw = JSON.parse(fs.readFileSync(path.join(MAPS, name + '.tmj'), 'utf-8'));
    const map = parseTmj(raw);
    const ids = raw.layers.find((layer: { name: string }) => layer.name === 'objects').objects
      .map((object: { id: number }) => object.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(raw.nextobjectid).toBeGreaterThan(Math.max(...ids));

    const collision = map.layers.find((layer) => layer.name === 'collision')!.data;
    const decorations = map.objects.filter((object) =>
      object.type === 'decor' && String(object.properties.sheet).startsWith('salon_'));
    expect(decorations.length).toBeGreaterThan(0);
    for (const object of decorations) {
      const col = Math.floor(object.x / map.tileW);
      const row = Math.floor(object.y / map.tileH);
      expect(collision[row * map.width + col]).toBe(0);
      const sheet = String(object.properties.sheet);
      const tag = String(object.properties.tag);
      const dir = path.join(MAPS, '..', 'sprites', sheet);
      const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, sheet + '.json'), 'utf-8')));
      const emprise = JSON.parse(fs.readFileSync(path.join(dir, sheet + '.emprise.json'), 'utf-8'));
      expect(manifest.tags[tag]).toBeDefined();
      expect(emprise.items[tag]).toMatchObject({ fit: 'contain', ancre: 'bas-centre' });
      expect(emprise.items[tag].tuiles.every((size: number) => size > 0)).toBe(true);
      const png = fs.readFileSync(path.join(dir, manifest.image));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)])
        .toEqual([manifest.frameW * manifest.cols, manifest.frameH * manifest.rows]);
    }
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
