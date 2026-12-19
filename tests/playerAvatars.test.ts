// Tests mission avatars joueurs du salon : catalogue pur + normalisation + manifestes générés.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  DEFAULT_PLAYER_AVATAR_ID,
  DISPLAY_NAME_MAX,
  PLAYER_AVATARS,
  getPlayerAvatar,
  isPlayerAvatarId,
  normalizeDisplayName,
  normalizePlayerAvatarId,
  playerAvatarSheet,
} from '../src/shared/playerAvatars.ts';
import { parseManifest, worldAvatarFrame } from '../src/shared/spritesManifest.ts';

const SPRITES_DIR = path.resolve(__dirname, '..', 'public', 'assets', 'sprites');

describe('catalogue PLAYER_AVATARS (pur)', () => {
  it('contient chibi (défaut) + les avatars 16/12, ids uniques', () => {
    const ids = PLAYER_AVATARS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(DEFAULT_PLAYER_AVATAR_ID);
    for (const want of ['nino', 'sana', 'mika', 'enzo', 'yann_loic', 'arcade']) {
      expect(ids).toContain(want);
    }
  });
  it('chaque avatar a un nom d’origine et des feuilles distinctes existantes', () => {
    for (const a of PLAYER_AVATARS) {
      expect(a.name.length).toBeGreaterThan(0);
      for (const sheet of [a.sheet, a.portraitSheet]) {
        expect(fs.existsSync(path.join(SPRITES_DIR, sheet, 'sheet.png'))).toBe(true);
        expect(fs.existsSync(path.join(SPRITES_DIR, sheet, `${sheet}.json`))).toBe(true);
      }
    }
  });
  it('normalizePlayerAvatarId : valide conservé, inconnu -> chibi', () => {
    expect(normalizePlayerAvatarId('nino')).toBe('nino');
    expect(normalizePlayerAvatarId('root_archmage')).toBe(DEFAULT_PLAYER_AVATAR_ID);
    expect(normalizePlayerAvatarId(undefined)).toBe(DEFAULT_PLAYER_AVATAR_ID);
    expect(normalizePlayerAvatarId(42)).toBe(DEFAULT_PLAYER_AVATAR_ID);
    expect(isPlayerAvatarId('sana')).toBe(true);
    expect(isPlayerAvatarId('tux')).toBe(false); // combattant d'arène != avatar de salon
  });
  it('playerAvatarSheet : repli chibi si inconnu', () => {
    expect(playerAvatarSheet('mika')).toBe('player_mika');
    expect(playerAvatarSheet('inconnu')).toBe(getPlayerAvatar(DEFAULT_PLAYER_AVATAR_ID).sheet);
    expect(playerAvatarSheet(undefined)).toBe(getPlayerAvatar(DEFAULT_PLAYER_AVATAR_ID).sheet);
  });
});

describe('normalizeDisplayName (pur)', () => {
  it('accepte accents, espaces, traits d’union', () => {
    expect(normalizeDisplayName('Yann-Loïc 2ème', 'fallback')).toBe('Yann-Loïc 2ème');
    expect(normalizeDisplayName('  Sana Étoile  ', 'fb')).toBe('Sana Étoile');
  });
  it('retire les caractères de contrôle et normalise NFC', () => {
    expect(normalizeDisplayName('a\u0000b\u007fc', 'fb')).toBe('abc');
    expect(normalizeDisplayName('éclair', 'fb')).toBe('éclair'); // NFC
  });
  it('vide ou non-string -> fallback (jamais vide)', () => {
    expect(normalizeDisplayName('', 'root')).toBe('root');
    expect(normalizeDisplayName('   ', 'root')).toBe('root');
    expect(normalizeDisplayName(null, 'root')).toBe('root');
    expect(normalizeDisplayName(undefined, 'root')).toBe('root');
  });
  it('borné à DISPLAY_NAME_MAX', () => {
    const long = 'x'.repeat(100);
    expect(normalizeDisplayName(long, 'fb').length).toBe(DISPLAY_NAME_MAX);
  });
});

describe('manifestes des avatars de salon (disque)', () => {
  const worldSheets = PLAYER_AVATARS.filter(a => a.id !== 'chibi').map(a => a.sheet);
  it.each(worldSheets)('%s : atlas complet de marche, repos, assise et arcade, sans partage de case', (name) => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, name, `${name}.json`), 'utf-8')));
    expect([m.frameW, m.frameH]).toEqual([96, 104]);
    const used = new Set<number>();
    for (const [mode, tags, count] of [
      ['marche', ['down', 'up', 'left', 'right'], 4],
      ['repos', ['idle_down', 'idle_up', 'idle_left', 'idle_right'], 1],
      ['assis', ['sit_left', 'sit_right'], 1],
      ['arcade', ['arcade_left', 'arcade_right'], 6],
    ] as const) {
      for (const name of tags) {
        const tag = m.tags[name];
        expect(tag, `${mode} : ${name}`).toBeDefined();
        expect(tag.to - tag.from + 1).toBe(count);
        for (let i = tag.from; i <= tag.to; i++) {
          expect(used.has(i), `case partagée : ${name}`).toBe(false);
          used.add(i);
        }
      }
    }
    expect(used.size).toBe(34);
  });
  it('ne réutilise plus le générique pour Yann-Loïc', () => {
    expect(playerAvatarSheet('yann_loic')).toBe('player_yann_loic');
    expect(playerAvatarSheet('arcade')).toBe('salon_arcade');
  });
  it.each(PLAYER_AVATARS.filter(a => a.id !== 'chibi').map(a => a.portraitSheet))('%s : tag portrait présent', (name) => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, name, `${name}.json`), 'utf-8')));
    expect(m.tags.portrait).toBeDefined();
  });
  it('worldAvatarFrame : assis = frame fixe indépendante du temps ; type = tag arcade animé', () => {
    const m = parseManifest(
      JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'player_nino', 'player_nino.json'), 'utf-8'))
    );
    const a = worldAvatarFrame(m, { dir: 'down', anim: 'sit', facing: 'left', now: 0 });
    const b = worldAvatarFrame(m, { dir: 'down', anim: 'sit', facing: 'left', now: 99999 });
    expect(a).toBe(b); // pose fixe
    expect(a).toBe(m.tags.sit_left.from);
    const t0 = worldAvatarFrame(m, { dir: 'up', anim: 'type', now: 0 });
    const t1 = worldAvatarFrame(m, { dir: 'up', anim: 'type', now: 240 });
    expect(t0).toBe(m.tags.arcade_right.from);
    expect(t1).toBe(m.tags.arcade_right.from + 2); // 120 ms/frame
    const tl = worldAvatarFrame(m, { dir: 'left', anim: 'type', now: 0 });
    expect(tl).toBe(m.tags.arcade_left.from);
  });
});
