import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { AuthScreen } from '../src/components/AuthScreen.tsx';

vi.mock('../src/engine/soundEngine', () => ({ soundEngine: {} }));

it.each([
  { mode: 'login', heading: 'Connexion', autocomplete: 'current-password' },
  { mode: 'register', heading: 'Créer un compte', autocomplete: 'new-password' },
] as const)('le parcours $mode affiche les champs adaptés au mode', ({ mode, heading, autocomplete }) => {
  const html = renderToStaticMarkup(React.createElement(AuthScreen, { initialMode: mode, onAuthenticated: () => {}, onBack: () => {} }));
  expect(html).toContain(`<h1 id="account-title"`);
  expect(html).toContain(`>${heading}</h1>`);
  expect(html).toContain('for="account-username"');
  expect(html).toContain('for="account-password"');
  expect(html).toContain(`autoComplete="${autocomplete}"`);
  expect(html.match(/<input\b/g)).toHaveLength(mode === 'register' ? 4 : 2);
  // Règles de conduite et case obligatoire, à l'inscription seulement
  expect(/<input[^>]*type="checkbox"[^>]*required/.test(html)).toBe(mode === 'register');
  expect(html.includes('Règles de conduite')).toBe(mode === 'register');
  expect(html.includes('Choisir un avatar de salon')).toBe(mode === 'register');
  expect(html.includes('account-display-name')).toBe(mode === 'register');
  expect(html).not.toMatch(/CRÉER MON COMBATTANT|Camp &amp; Avatar|Pack Turbo/);
  expect(html).toContain('Retour à l’accueil');
});
