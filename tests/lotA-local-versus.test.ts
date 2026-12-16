// Lot A — duel local 2P : keymap reconfigurable + frappes en direct simultanées.
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LOCAL_KEYMAP,
  keyToSide,
  loadLocalKeymap,
  normalizeKeymap,
  parseKeymapInput,
  saveLocalKeymap,
  serializeKeymap,
} from '../src/shared/controls/localKeymap';
import { applyDirectHit, createBattle } from '../src/shared/combat/rules';
import { BATTLE } from '../src/shared/combat/constants';

describe('lot A — localKeymap', () => {
  it('défaut : J1 = 26 lettres, J2 = 4 flèches + 10 pavés', () => {
    expect(DEFAULT_LOCAL_KEYMAP.p1).toHaveLength(26);
    expect(DEFAULT_LOCAL_KEYMAP.p1[0]).toBe('KeyA');
    expect(DEFAULT_LOCAL_KEYMAP.p2).toEqual(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Numpad0', 'Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7', 'Numpad8', 'Numpad9']);
  });

  it('parse/serialize : virgules, espaces, doublons et codes invalides filtrés', () => {
    expect(parseKeymapInput('KeyA, KeyB KeyA bogus !! Numpad5')).toEqual(['KeyA', 'KeyB', 'Numpad5']);
    expect(serializeKeymap(['KeyA', 'KeyB'])).toBe('KeyA, KeyB');
    expect(parseKeymapInput('')).toEqual([]);
  });

  it('normalizeKeymap : un code n’appartient qu’à un seul groupe (J2 perd ce que J1 a pris)', () => {
    const m = normalizeKeymap({ p1: ['KeyA', 'ArrowLeft'], p2: ['ArrowLeft', 'Numpad1'] });
    expect(m.p1).toContain('ArrowLeft');
    expect(m.p2).not.toContain('ArrowLeft');
    expect(m.p2).toContain('Numpad1');
  });

  it('normalizeKeymap : entrée invalide -> défauts ; groupe vide -> défaut', () => {
    expect(normalizeKeymap(null)).toEqual(DEFAULT_LOCAL_KEYMAP);
    expect(normalizeKeymap({ p1: 'x', p2: [] }).p2.length).toBeGreaterThan(0);
    expect(normalizeKeymap({ p1: ['not-a-code'] }).p1[0]).toBe('KeyA');
  });

  it('persistance localStorage (load/save) avec merge des défauts', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveLocalKeymap({ p1: ['KeyJ'], p2: ['Numpad5'] }, storage);
    const loaded = loadLocalKeymap(storage);
    expect(loaded.p1).toEqual(['KeyJ']);
    expect(loaded.p2).toEqual(['Numpad5']);
    store.set('kk2.localKeymap.v1', '{cassé');
    expect(loadLocalKeymap(storage)).toEqual(DEFAULT_LOCAL_KEYMAP);
  });

  it('keyToSide : routage pur des groupes', () => {
    const m = DEFAULT_LOCAL_KEYMAP;
    expect(keyToSide('KeyA', m, false)).toBe('p1');
    expect(keyToSide('KeyA', m, true)).toBeNull(); // focus dans le terminal J1 : la saisie gère la lettre
    expect(keyToSide('ArrowLeft', m, false)).toBe('p2');
    expect(keyToSide('Numpad5', m, true)).toBe('p2'); // J2 frappe même si J1 tape
    expect(keyToSide('Escape', m, false)).toBeNull();
  });
});

describe('lot A — applyDirectHit (règles pures)', () => {
  const mk = () =>
    createBattle(
      { fighterId: 'linus', shell: 'linux' },
      { fighterId: 'ballmer', shell: 'windows' },
      { now: 0, baseHp: 140, roundTimeSec: 99 }
    ); // phase 'FIGHT' par défaut

  it('phase FIGHT : inflige le chip du jab (jamais K.O.)', () => {
    const st = mk();
    const before = st.p2.hp;
    const res = applyDirectHit(st, 'p1', 1000);
    expect(st.p2.hp).toBe(before - BATTLE.JAB_DMG);
    expect(res.events.some((e) => e.k === 'jab' && e.side === 'p1')).toBe(true);
    st.p2.hp = BATTLE.JAB_MIN_HP;
    applyDirectHit(st, 'p1', 1001);
    expect(st.p2.hp).toBe(BATTLE.JAB_MIN_HP); // un jab ne met jamais K.O.
  });

  it('respecte la surchauffe', () => {
    const st = mk();
    st.p1.overheatUntil = 5000;
    const before = st.p2.hp;
    const res = applyDirectHit(st, 'p1', 1000);
    expect(st.p2.hp).toBe(before);
    expect(res.events).toHaveLength(0);
  });

  it('hors phase FIGHT : aucun effet', () => {
    const st = mk();
    st.phase = 'COUNTDOWN';
    const before = st.p2.hp;
    applyDirectHit(st, 'p1', 1000);
    expect(st.p2.hp).toBe(before);
  });

  it('les deux côtés peuvent frapper dans le même tick (simultanéité)', () => {
    const st = mk();
    const h1 = st.p1.hp;
    const h2 = st.p2.hp;
    applyDirectHit(st, 'p1', 1000);
    applyDirectHit(st, 'p2', 1000);
    expect(st.p2.hp).toBe(h2 - BATTLE.JAB_DMG);
    expect(st.p1.hp).toBe(h1 - BATTLE.JAB_DMG_BALLMER); // p2 = ballmer
  });
});
