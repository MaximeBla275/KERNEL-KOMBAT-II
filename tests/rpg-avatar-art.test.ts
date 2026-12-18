import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { expeditionAvatarSheets, playerAvatarSheet } from '../src/shared/playerAvatars';
import { parseManifest, worldAvatarFrame } from '../src/shared/spritesManifest';

it('donne sa planche RPG à Enzo sans changer son atlas du salon', () => {
  expect(expeditionAvatarSheets('enzo')).toEqual(['rpg_enzo', 'player_enzo', 'avatar_chibi']);
  expect(playerAvatarSheet('enzo')).toBe('player_enzo');
  expect(expeditionAvatarSheets('nino')).toEqual(['player_nino', 'avatar_chibi']);
  expect(expeditionAvatarSheets('inconnu')).toEqual(['avatar_chibi']);
});

it('garde un repos fixe et quatre poses de marche par direction, sur une vraie image RGBA', () => {
  const dir = 'public/assets/sprites/rpg_enzo/';
  const atlas = parseManifest(JSON.parse(readFileSync(dir + 'rpg_enzo.json', 'utf8')));
  const png = readFileSync(dir + atlas.image);
  expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([400, 320, 6]);
  (['down', 'up', 'left', 'right'] as const).forEach((dir, row) => {
    for (const now of [0, 120, 480, 1_000]) {
      expect(worldAvatarFrame(atlas, { dir, anim: 'idle', now })).toBe(row * 5);
    }
    const walk = [0, 120, 240, 360].map(now => worldAvatarFrame(atlas, { dir, anim: 'walk', now }));
    expect(walk).toEqual([1, 2, 3, 4].map(f => f + row * 5));
  });
});
