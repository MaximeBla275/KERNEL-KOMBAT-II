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
    expect(doors).toHaveLength(3);
    expect(doors.map((d) => d.properties.targetRoom).sort()).toEqual(['linux_lab', 'park', 'parvis']);
    expect(doors[0].properties.doorId).toBe('hall_south');
    expect(doors[0].properties.targetRoom).toBe('linux_lab');
    expect(map.objects.some((o) => o.type === 'spawn' && o.properties.spawnId === 'default')).toBe(true);
    expect(map.tilesetSources).toHaveLength(1);
    const { source, firstgid } = map.tilesetSources[0];
    const tsjPath = path.join(MAPS, source);
    const raw = JSON.parse(fs.readFileSync(tsjPath, 'utf-8'));
    const tsj = parseTsj(raw);
    expect([tsj.tilewidth, tsj.tileheight]).toEqual([map.tileW, map.tileH]);

    const png = fs.readFileSync(path.join(path.dirname(tsjPath), tsj.image));
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(png.toString('ascii', 12, 16)).toBe('IHDR');
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([tsj.imagewidth, tsj.imageheight]);

    for (const gid of new Set(map.layers.flatMap((layer) => layer.data))) {
      if (gid === 0) continue;
      const rect = tileSrcRect(tsj, firstgid, gid);
      expect(rect, `GID ${gid} absent du tileset ${source}`).not.toBeNull();
      if (!rect) throw new Error(`GID ${gid} invalide`);
      expect(rect.sx + rect.sw, `GID ${gid} hors largeur de ${source}`).toBeLessThanOrEqual(tsj.imagewidth);
      expect(rect.sy + rect.sh, `GID ${gid} hors hauteur de ${source}`).toBeLessThanOrEqual(tsj.imageheight);
    }

    const collides = raw.tiles.flatMap((tile: { id: number; properties?: { name: string; value: unknown }[] }) =>
      tile.properties?.some((p) => p.name === 'collides' && p.value === true) ? [firstgid + tile.id] : [],
    );
    expect(collides).toEqual([4]);
    expect(map.layers.find((l) => l.name === 'ground')!.data.every(Boolean)).toBe(true);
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
