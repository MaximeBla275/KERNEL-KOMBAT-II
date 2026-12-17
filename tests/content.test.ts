// Test J1 : chaque clé t('...') utilisée dans le code existe dans fr.json,
// et fr.json couvre les sections de docs/TEXTES.md.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { allKeys, t } from '../src/shared/content/i18n.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const keys = new Set(allKeys());

function* fichiersCode(dir: string): Generator<string> {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'dist' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* fichiersCode(p);
    else if (/\.(ts|tsx)$/.test(e.name) && !p.includes(`${path.sep}tests${path.sep}`)) yield p;
  }
}

describe('fr.json — couverture des sections de TEXTES.md', () => {
  it('tutoriel : 12 étapes + bouton Passer', () => {
    for (let i = 1; i <= 12; i++) expect(keys.has(`tuto.step_${i}`)).toBe(true);
    expect(keys.has('tuto.skip')).toBe(true);
  });

  it('PNJ : guide, janitor, barista, tips, noc, trophies, cat', () => {
    for (const npc of ['guide', 'janitor', 'barista', 'tips_a', 'tips_b', 'noc', 'trophies', 'cat']) {
      expect([...keys].some((k) => k.startsWith(`npc.${npc}.`))).toBe(true);
    }
  });

  it('panneaux : 6 signaux', () => {
    for (const s of ['to_arcade', 'to_noc', 'linux_lab', 'openspace', 'cafeteria', 'trophies']) {
      expect(keys.has(`sign.${s}`)).toBe(true);
    }
  });

  it('32 astuces', () => {
    for (let i = 1; i <= 32; i++) expect(keys.has(`tips.tip_${i}`)).toBe(true);
  });

  it('12 combattants : intro + 3 victoires + défaite', () => {
    for (const f of ['linus', 'tux', 'stallman', 'redhat', 'arch', 'debian', 'ballmer', 'clippy', 'bsod', 'explorer', 'cortana', 'gates']) {
      expect(keys.has(`fighter.${f}.intro`)).toBe(true);
      expect(keys.has(`fighter.${f}.victory_1`)).toBe(true);
      expect(keys.has(`fighter.${f}.victory_2`)).toBe(true);
      expect(keys.has(`fighter.${f}.victory_3`)).toBe(true);
      expect(keys.has(`fighter.${f}.defeat`)).toBe(true);
    }
  });

  it('rivalités + messages système', () => {
    expect(keys.has('rivalry.mirror.0')).toBe(true);
    expect(keys.has('rivalry.linus_vs_gates.0')).toBe(true);
    for (const k of ['table.free', 'battle.ko', 'world.enter', 'net.reconnecting', 'auth.bad_login', 'mod.muted', 'maintenance', 'error.generic']) {
      expect(keys.has(k)).toBe(true);
    }
  });
});

describe('fonction t()', () => {
  it('remplace les variables {nom}', () => {
    expect(t('table.countdown', { n: 3 })).toBe('Combat dans 3…');
    expect(t('battle.syntax', { raison: 'inconnue' })).toBe('SYNTAX ERR — inconnue');
  });

  it('clé inconnue -> [clé] (visible en dev)', () => {
    expect(t('nimporte.quoi')).toBe('[nimporte.quoi]');
  });

  it('sans variables, renvoie le brut', () => {
    expect(t('battle.ko')).toBe('K.O.!');
  });
});

describe('chaque t() du code existe dans fr.json', () => {
  it('scan de src/ et server/', () => {
    const utilisés = new Set<string>();
    const re = /\bt\(\s*'([a-z0-9_.]+)'/g;
    for (const f of [...fichiersCode(path.join(ROOT, 'src')), ...fichiersCode(path.join(ROOT, 'server'))]) {
      const src = fs.readFileSync(f, 'utf-8');
      for (const m of src.matchAll(re)) utilisés.add(m[1]);
    }
    for (const k of utilisés) {
      expect(keys.has(k), `clé utilisée mais absente de fr.json: ${k}`).toBe(true);
    }
  });
});
