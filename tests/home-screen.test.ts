import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { HomeScreen } from '../src/components/HomeScreen';

afterEach(() => vi.unstubAllGlobals());

it('garde les 4 entrées sans lien vers le créateur local ni portrait de combattant', () => {
  vi.stubGlobal('window', {});
  const html = renderToStaticMarkup(createElement(HomeScreen, {
    onPlaySolo: () => {}, onAccount: () => {},
  }));
  expect(html.match(/<button\b/g)).toHaveLength(4);
  for (const label of ['CRÉER UN COMPTE ET JOUER', 'SE CONNECTER', 'SOLO RAPIDE', 'INSTALLER LE JEU']) {
    expect(html).toContain(label);
  }
  expect(html).not.toMatch(/CRÉER MON COMBATTANT|Modifier mon combattant|sauvegardé localement pour le solo/i);
  expect(html).toContain('href="/mentions-legales.html"');
  expect(html).toContain('Mentions légales');
});
