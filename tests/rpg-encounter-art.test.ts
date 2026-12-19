import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ADVENTURE_MAPS } from '../src/shared/adventure';
import { parseManifest, frameAt } from '../src/shared/spritesManifest';
import { parseTmj } from '../src/shared/world/tmj';
import { FIGHTER_MANIFEST_SHEET } from '../src/engine/spriteSheetLoader';
import type { FighterId } from '../src/types/game';

it('associe une pose monde distincte à chaque rencontre fixe sans remplacer les atlas de combat', () => {
  const dir = 'public/assets/sprites/rpg_rencontres/';
  const atlas = parseManifest(JSON.parse(readFileSync(dir + 'rpg_rencontres.json', 'utf8')));
  const png = readFileSync(dir + atlas.image);
  expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([560, 80, 6]);
  const seen = new Set<number>();
  const roster = new Set<string>();
  for (const { file } of Object.values(ADVENTURE_MAPS)) {
    const map = parseTmj(JSON.parse(readFileSync('public/assets/maps/' + file, 'utf8')));
    for (const o of map.objects.filter(o => o.type === 'trainer' || o.type === 'boss')) {
      const id = String(o.properties.fighterId) as FighterId;
      roster.add(id);
      const tag = atlas.tags[id];
      expect(tag).toBeDefined();
      expect(tag.from).toBe(tag.to);
      expect(seen.has(tag.from)).toBe(false);
      seen.add(tag.from);
      expect(frameAt(atlas, tag.from)).toMatchObject({ w: 80, h: 80 });
      expect(FIGHTER_MANIFEST_SHEET[id]).toBe(id + '_atlas');
    }
  }
  expect([...roster].sort()).toEqual(Object.keys(atlas.tags).sort());
  expect(seen.size).toBe(7);
});
