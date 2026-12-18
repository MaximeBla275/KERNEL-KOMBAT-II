import fs from 'node:fs';
import { AVATAR_FRAMING, cropAvatarPortrait } from '../src/components/PlayerAvatarPicker.tsx';
import { PLAYER_AVATARS } from '../src/shared/playerAvatars.ts';
import { parseManifest } from '../src/shared/spritesManifest.ts';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { PlayerSheet } from '../src/components/world/PlayerSheet.tsx';
import type { UserProfile } from '../src/types/multiplayer.ts';

it('affiche l’identité et les performances sans exposer le jeton', () => {
  const user = {
    id: 'test-user', username: 'EnzoTest', displayName: 'Enzo des bornes', playerAvatarId: 'enzo', title: 'Joueur', bio: '<b>Présentation</b>',
    wins: 9, losses: 4, commandsRun: 32,
  } as UserProfile;
  const html = renderToStaticMarkup(createElement(PlayerSheet, { token: 'jeton-prive-test', user, onClose: () => {} }));
  expect(html).toContain('<dialog');
  expect(html).toContain('Ma fiche');
  expect(html).toContain('Enzo des bornes');
  expect(html).toContain('Nom du personnage');
  expect(html).toContain('Avatar du salon');
  expect(html).toContain('aria-pressed="true"');
  expect(html).toContain('Galerie horizontale des avatars');
  expect(html).toContain('overflow-x-auto overflow-y-hidden');
  expect(html).toContain('Avatar précédent');
  expect(html).toContain('Avatar suivant');
  expect(html).not.toContain('EnzoTest');
  for (const [label, value] of [['Victoires', 9], ['Défaites', 4], ['Commandes réussies', 32]]) {
    expect(html).toContain(label);
    expect(html).toContain(`>${value}</dd>`);
  }
  expect(html).toContain('&lt;b&gt;Présentation&lt;/b&gt;');
  expect(html).not.toContain('jeton-prive-test');
});

it.each(PLAYER_AVATARS)('le cadrage de $name reste dans la bonne case de sa planche', (avatar) => {
  const framing = AVATAR_FRAMING[avatar.id];
  expect(framing).toBeDefined();
  const path = new URL(`../public/assets/sprites/${avatar.portraitSheet}/${avatar.portraitSheet}.json`, import.meta.url);
  const manifest = parseManifest(JSON.parse(fs.readFileSync(path, 'utf8')));
  const frame = manifest.frames[framing[0]];
  expect(frame).toBeDefined();
  const crop = cropAvatarPortrait(frame, framing);
  expect(crop.x).toBeGreaterThanOrEqual(frame.x);
  expect(crop.y).toBeGreaterThanOrEqual(frame.y);
  expect(crop.x + crop.w).toBeLessThanOrEqual(frame.x + frame.w);
  expect(crop.y + crop.h).toBeLessThanOrEqual(frame.y + frame.h);
  expect(Math.min(crop.w, crop.h)).toBeGreaterThan(0);
  if (avatar.id === 'nino') {
    expect(framing[0]).toBe(5);
    expect(crop.y - frame.y).toBeGreaterThanOrEqual(140);
  }
});
