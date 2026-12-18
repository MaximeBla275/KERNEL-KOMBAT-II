import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { HealthBar } from '../src/components/battle/HealthBar';

it('affiche les PV sans attendre un atlas et garde une trace des dégâts', () => {
  const html = renderToStaticMarkup(createElement(HealthBar, {
    hp: 24, maxHp: 120, pct: 20, trailPct: 60, side: 'left', showValue: true,
  }));
  expect(html).toContain('role="meter"');
  expect(html).toContain('aria-valuenow="24"');
  expect(html).toContain('aria-valuemax="120"');
  expect(html).toContain('24/120');
  expect(html).toContain('width:20%');
  expect(html).toContain('width:60%');
  expect(html).toContain('right-0');
  expect(html).not.toMatch(/<canvas|<img/);
});

it('conserve la jauge de droite et affiche zéro au K.O.', () => {
  const html = renderToStaticMarkup(createElement(HealthBar, {
    hp: 0, maxHp: 100, pct: 0, trailPct: 15, side: 'right', rack: true,
  }));
  expect(html).toContain('aria-label="Vie du rack bonus"');
  expect(html).toContain('aria-valuenow="0"');
  expect(html).toContain('width:0%');
  expect(html).toContain('left-0');
});
