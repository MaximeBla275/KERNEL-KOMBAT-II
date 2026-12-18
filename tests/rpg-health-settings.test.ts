import { expect, it } from 'vitest';
import { consumeFood, startFood, rpgHp, withRpgHp, applyFood, RPG_MAX_HP } from '../src/shared/world/food';
import { parseAccountSettings } from '../src/shared/accountSettings';
import { DEFAULT_SETTINGS } from '../src/data/fightersAndStages';

it('les aliments restaurent la vie sans dépasser le maximum ni consommer à vie pleine', () => {
  const start = {...startFood(), items: { ramen: 2 }};
  expect(rpgHp(start)).toBe(RPG_MAX_HP);
  expect(consumeFood(start, 'ramen')).toMatch(/maximum/);
  const hurt = withRpgHp(start, 12);
  const fed = consumeFood(hurt, 'ramen');
  expect(fed).toMatchObject({ hp: 40, items: { ramen: 1 } });
  if (typeof fed === 'string') throw Error(fed);
  expect(consumeFood(fed, 'ramen')).toEqual({ ...startFood(), items: {} });
  expect(consumeFood(hurt, 'pomme')).toMatch(/pas cet objet/);
  expect(hurt.items.ramen).toBe(2);
  expect(applyFood(hurt, {id:'test',kind:'comptoir',x:0,y:0}, {kind:'acheter',point:'test',item:'eau'})).toMatchObject({ hp:12 });
});
it('valide uniquement les réglages déclarés, avec des volumes bornés', () => {
  const settings = { ...DEFAULT_SETTINGS, musicVolume: 0.2 };
  expect(parseAccountSettings({ settings, audioEnabled: false })).toMatchObject({ settings: { musicVolume: 0.2 }, audioEnabled: false });
  expect(parseAccountSettings({ settings: {...settings, musicVolume: 2}, audioEnabled: true })).toBeUndefined();
  expect(parseAccountSettings({ settings, audioEnabled: true, credits: 999 })).toBeUndefined();
});
