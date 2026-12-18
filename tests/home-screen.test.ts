import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { HomeScreen } from '../src/components/HomeScreen';

afterEach(() => vi.unstubAllGlobals());

it.each([null, { pseudo: 'RecetteSolo', fighterId: 'tux' as const, createdAt: 1 }])(
  'accueil simplifié : 2 modes + atelier + install + réglages, plus d\'aventure (profil : %j)',
  (profile) => {
    vi.stubGlobal('window', {});
    const html = renderToStaticMarkup(createElement(HomeScreen, {
      profile, onPlaySolo: () => {}, onAccount: () => {}, onTraining: () => {}, onOpenSettings: () => {},
    }));
    // Solo et jeu en ligne restent accessibles indépendamment de l’atelier.
    expect(html.match(/<button\b/g)).toHaveLength(5);
    for (const label of ['SOLO RAPIDE', 'JOUER EN LIGNE', 'INSTALLER LE JEU', 'RÉGLAGES', 'Atelier de commandes']) {
      expect(html).toContain(label);
    }
    // plus de mode aventure exposé
    expect(html).not.toMatch(/AVENTURE/i);
    expect(html).not.toMatch(/CRÉER MON COMBATTANT|Modifier mon combattant/i);
    expect(html).toContain('href="/mentions-legales.html"');
    if (profile) expect(html).not.toContain('RecetteSolo ·');
  },
);
