import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { PLAYER_AVATARS, expeditionAvatarSheets, playerAvatarSheet } from '../src/shared/playerAvatars';
import { parseManifest, worldAvatarFrame } from '../src/shared/spritesManifest';

const rpgIds = ['enzo', 'nino', 'sana', 'mika', 'yann_loic', 'jordy', 'julien', 'pauline', 'touria', 'nora'];
const genericIds = ['arcade', 'chibi'];

it('couvre tous les profils nommés, sans confondre les feuilles de l’Expédition et du salon', () => {
  expect([...rpgIds, ...genericIds].sort()).toEqual(PLAYER_AVATARS.map(a => a.id).sort());
  for (const id of rpgIds) {
    expect(expeditionAvatarSheets(id)).toEqual(['rpg_' + id, playerAvatarSheet(id), 'avatar_chibi']);
  }
  expect(playerAvatarSheet('yann_loic')).toBe('player_yann_loic');
  expect(expeditionAvatarSheets('arcade')).toEqual(['salon_arcade', 'avatar_chibi']);
  expect(expeditionAvatarSheets('chibi')).toEqual(['avatar_chibi']);
  expect(expeditionAvatarSheets('inconnu')).toEqual(['avatar_chibi']);
});

it.each(rpgIds)('%s : repos fixe et quatre poses de marche par direction, sur une vraie image RGBA', id => {
  const dir = 'public/assets/sprites/rpg_' + id + '/';
  const atlas = parseManifest(JSON.parse(readFileSync(dir + 'rpg_' + id + '.json', 'utf8')));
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
