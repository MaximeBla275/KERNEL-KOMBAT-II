import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { WorldHudActions, WorldInventory, WorldRoomMap, WorldSettings } from '../src/components/world/WorldHud';
import { parseTmj } from '../src/shared/world/tmj';
import { DEFAULT_SETTINGS } from '../src/data/fightersAndStages';
import type { UserProfile } from '../src/types/multiplayer';

const noop = () => {};

it('expose les trois panneaux de jeu sans deuxième accès aux réglages', () => {
  const html = renderToStaticMarkup(createElement(WorldHudActions, { setPanel: noop }));
  expect(html).toContain('Raccourcis du monde');
  for (const name of ['Carte', 'Inventaire', 'Réglages du jeu']) expect(html).toContain(name);
  expect(html.match(/aria-haspopup="dialog"/g)).toHaveLength(3);
});

it('affiche la vraie salle, ses portes et le repère du joueur', () => {
  const map = parseTmj(JSON.parse(readFileSync('public/assets/maps/central_hall.tmj', 'utf8')));
  const html = renderToStaticMarkup(createElement(WorldRoomMap, { map, position: { x: 288, y: 120 } }));
  expect(html).toContain(map.displayName);
  expect(html).toContain('data-player-marker="true" cx="288" cy="120"');
  expect(html).toContain('Parc des Daemons');
  expect(html).toContain('Carte du monde');
});

it('montre le vrai avatar et ne prétend pas disposer d’objets hors jeu', () => {
  const user = { id: 'test', username: 'test', displayName: 'Recette', playerAvatarId: 'nino' } as UserProfile;
  const html = renderToStaticMarkup(createElement(WorldInventory, { user, token: 'test-ne-doit-pas-sortir' }));
  expect(html).toContain('Nino');
  expect(html).toContain('Ouvrir le KernelDex');
  expect(html).toContain('0 commandes et 0 créatures');
  expect(html).not.toContain('test-ne-doit-pas-sortir');
});

it('affiche la difficulté choisie et la sépare du PvP', () => {
  const html = renderToStaticMarkup(createElement(WorldSettings, {
    settings: { ...DEFAULT_SETTINGS, difficulty: 'guru' }, audioEnabled: true, onChange: noop, onToggleAudio: noop,
  }));
  expect(html).toContain('<option value="guru" selected="">Kernel Guru');
  expect(html).toContain('Volume musique');
  expect(html).toContain('Aucun effet sur les duels en ligne');
});
