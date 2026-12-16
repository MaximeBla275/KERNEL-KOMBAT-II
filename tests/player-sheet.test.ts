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
  expect(html).not.toContain('EnzoTest');
  for (const [label, value] of [['Victoires', 9], ['Défaites', 4], ['Commandes réussies', 32]]) {
    expect(html).toContain(label);
    expect(html).toContain(`>${value}</dd>`);
  }
  expect(html).toContain('&lt;b&gt;Présentation&lt;/b&gt;');
  expect(html).not.toContain('jeton-prive-test');
});
