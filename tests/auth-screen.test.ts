import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthScreen } from '../src/components/AuthScreen';
import { FIGHTERS } from '../src/data/fightersAndStages';
import { PLAYER_AVATARS } from '../src/shared/playerAvatars';

afterEach(() => vi.unstubAllGlobals());

it('création de compte : portrait + flèches, aucun combattant d\'arène dans la liste', () => {
  vi.stubGlobal('window', {});
  const html = renderToStaticMarkup(createElement(AuthScreen, { onAuthenticated: () => {} }));
  // onglets connexion + création visibles
  expect(html).toContain('Connexion');
  expect(html).toContain('Créer un compte');
  // flèches autour du portrait de profil
  expect(html).toContain('Avatar précédent');
  expect(html).toContain('Avatar suivant');
  // aucun combattant d'arène proposé à la création de compte
  for (const f of FIGHTERS) {
    expect(html).not.toContain(f.name);
    expect(html).not.toContain(f.fullName);
  }
  expect(html).not.toMatch(/combattant d'arène/i);
  // les avatars de salon sont bien là (c'est la liste qui défile)
  expect(html).toContain(PLAYER_AVATARS[0].name);
});
