import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { parseTmj, parseTsj, tileSrcRect } from '../src/shared/world/tmj';

const maps = 'public/assets/maps';
const read = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8'));

it.each(readdirSync(maps).filter(f => f.endsWith('.tmj')))('%s : sol sans trou et références de tuiles valides', file => {
  const map = parseTmj(read(join(maps, file)));
  expect(map.tilesetSources).toHaveLength(1);
  const { firstgid, source } = map.tilesetSources[0];
  const tsj = parseTsj(read(join(maps, source)));
  const png = readFileSync(join(maps, dirname(source), tsj.image));
  expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([tsj.imagewidth, tsj.imageheight]);
  const ground = map.layers.find(l => l.name === 'ground')!;
  expect([ground.width, ground.height]).toEqual([map.width, map.height]);
  expect(ground.data.every(gid => gid > 0)).toBe(true);
  for (const gid of new Set(map.layers.filter(l => l.name !== 'collision').flatMap(l => l.data))) {
    if (!gid) continue;
    const rect = tileSrcRect(tsj, firstgid, gid);
    expect(rect).not.toBeNull();
    expect(rect!.sx + rect!.sw).toBeLessThanOrEqual(tsj.imagewidth);
    expect(rect!.sy + rect!.sh).toBeLessThanOrEqual(tsj.imageheight);
  }
});

it('emploie les tuiles extérieures dans les zones de rencontre de la Route 01', () => {
  const map = parseTmj(read(join(maps, 'aventure.tmj')));
  const zone = map.objects.find(o => o.type === 'zone')!;
  expect(map.tilesetSources[0].source).toBe('tilesets/overworld.tsj');
  const g = map.layers.find(l => l.name === 'ground')!;
  const tile = (x: number, y: number) => g.data[y * g.width + x];
  expect(tile(zone.x / map.tileW, zone.y / map.tileH)).toBe(13);
  expect(tile(4, 10)).toBe(31);
  expect(tile(3, 3)).not.toBe(31);
});
