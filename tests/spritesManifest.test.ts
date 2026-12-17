// Tests du pipeline de découpage (H1) : module pur + validation des manifestes générés sur disque.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { frameAt, frameCount, parseManifest, tagFrames, worldAvatarFrame } from '../src/shared/spritesManifest.ts';

function pngSize(file: string): { w: number; h: number } {
  const buf = fs.readFileSync(file);
  // IHDR : largeur/hauteur en big-endian aux offsets 16 et 20
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const SPRITES_DIR = path.resolve(__dirname, '..', 'public', 'assets', 'sprites');

function generatedManifests(): string[] {
  return fs
    .readdirSync(SPRITES_DIR)
    .filter((d) => fs.existsSync(path.join(SPRITES_DIR, d, `${d}.json`)));
}

describe('parseManifest (pur)', () => {
  const valid = {
    name: 'x', image: 'sheet.png', frameW: 10, frameH: 10, cols: 2, rows: 2,
    frames: [
      { i: 0, x: 0, y: 0, w: 10, h: 10 },
      { i: 1, x: 10, y: 0, w: 10, h: 10 },
      { i: 2, x: 0, y: 10, w: 10, h: 10 },
      { i: 3, x: 10, y: 10, w: 10, h: 10 },
    ],
    tags: { row0: { from: 0, to: 1 } },
  };
  it('accepte un manifeste valide', () => {
    expect(parseManifest(valid).name).toBe('x');
  });
  it('rejette frames != cols*rows', () => {
    expect(() => parseManifest({ ...valid, frames: valid.frames.slice(0, 3) })).toThrow();
  });
  it('rejette une frame hors limites', () => {
    const bad = { ...valid, frames: valid.frames.map((f) => ({ ...f, w: 99 })) };
    expect(() => parseManifest(bad)).toThrow();
  });
  it('rejette un tag hors limites', () => {
    expect(() => parseManifest({ ...valid, tags: { x: { from: 0, to: 99 } } })).toThrow();
  });
  it('rejette un JSON invalide', () => {
    expect(() => parseManifest({ hello: 'world' })).toThrow();
    expect(() => parseManifest(null)).toThrow();
  });
});

describe('frameAt / tagFrames / frameCount', () => {
  const m = parseManifest({
    name: 'x', image: 'sheet.png', frameW: 10, frameH: 10, cols: 2, rows: 2,
    frames: [
      { i: 0, x: 0, y: 0, w: 10, h: 10 },
      { i: 1, x: 10, y: 0, w: 10, h: 10 },
      { i: 2, x: 0, y: 10, w: 10, h: 10 },
      { i: 3, x: 10, y: 10, w: 10, h: 10 },
    ],
    tags: { down: { from: 2, to: 3 } },
  });
  it('frameCount', () => expect(frameCount(m)).toBe(4));
  it('frameAt clamp', () => {
    expect(frameAt(m, 99).i).toBe(3);
    expect(frameAt(m, -5).i).toBe(0);
  });
  it('tagFrames retourne la plage du tag, [] si inconnu', () => {
    expect(tagFrames(m, 'down').map((f) => f.i)).toEqual([2, 3]);
    expect(tagFrames(m, 'up')).toEqual([]);
  });
});

describe('atlas H2 pilote tux_mage (128 px, tools/build_fighter_atlas.py)', () => {
  const dir = path.join(SPRITES_DIR, 'tux_mage');
  const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, 'tux_mage.json'), 'utf-8')));
  it('cases 128x128, PNG 896x896', () => {
    expect(manifest.frameW).toBe(128);
    expect(manifest.frameH).toBe(128);
    const img = pngSize(path.join(dir, manifest.image));
    expect(img.w).toBe(manifest.frameW * manifest.cols);
    expect(img.h).toBe(manifest.frameH * manifest.rows);
  });
  it('les 7 poses de l’arène sont présentes (idle/jab/attack/shield/hit/ko/victory)', () => {
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) {
      expect(tagFrames(manifest, tag).length).toBeGreaterThan(0);
    }
  });
});

describe('atlas H2 clippy (128 px, tools/build_fighter_atlas.py)', () => {
  const dir = path.join(SPRITES_DIR, 'clippy_atlas');
  const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, 'clippy_atlas.json'), 'utf-8')));
  it('cases 128x128, PNG 896x896', () => {
    expect(manifest.frameW).toBe(128);
    expect(manifest.frameH).toBe(128);
    const img = pngSize(path.join(dir, manifest.image));
    expect(img.w).toBe(manifest.frameW * manifest.cols);
    expect(img.h).toBe(manifest.frameH * manifest.rows);
  });
  it('les 7 poses de l’arène sont présentes (idle/jab/attack/shield/hit/ko/victory)', () => {
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) {
      expect(tagFrames(manifest, tag).length).toBeGreaterThan(0);
    }
  });
});

describe('planche monde clippy_world (H3)', () => {
  const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'clippy_world', 'clippy_world.json'), 'utf-8')));
  it('tags 4 directions (poses réelles distinctes) + pose assise fixe par côté', () => {
    const dirs = ['down', 'up', 'left', 'right'] as const;
    for (const d of dirs) {
      expect(m.tags[d]).toBeDefined();
      expect(m.tags[d].to - m.tags[d].from).toBe(5); // 6 frames de marche par direction
    }
    // 4 directions = 4 plages de frames distinctes (vraies vues face/dos/gauche/droite)
    const ranges = dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to);
    expect(new Set(ranges).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to); // 1 image fixe
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from); // 2 poses distinctes
  });
  it('pose assise fixe : worldAvatarFrame identique à tout instant, pour les deux côtés', () => {
    for (const facing of ['left', 'right'] as const) {
      const frames = new Set([0, 120, 1000, 5000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now })));
      expect(frames.size).toBe(1);
    }
  });
});

describe('atlas H2 linus (128 px, planches violettes 15/12)', () => {
  const dir = path.join(SPRITES_DIR, 'linus_atlas');
  const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, 'linus_atlas.json'), 'utf-8')));
  it('cases 128x128, PNG 896x896, 7 poses arène', () => {
    expect(manifest.frameW).toBe(128);
    expect(manifest.frameH).toBe(128);
    const img = pngSize(path.join(dir, manifest.image));
    expect(img.w).toBe(manifest.frameW * manifest.cols);
    expect(img.h).toBe(manifest.frameH * manifest.rows);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) {
      expect(tagFrames(manifest, tag).length).toBeGreaterThan(0);
    }
  });
});

describe('planche monde linus_world (H3 : vraies 4 directions + assise fixe)', () => {
  const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'linus_world', 'linus_world.json'), 'utf-8')));
  it('4 directions = 4 plages distinctes de 6 frames ; assise = 1 image fixe par côté', () => {
    const dirs = ['down', 'up', 'left', 'right'] as const;
    const ranges = dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to);
    expect(new Set(ranges).size).toBe(4);
    for (const d of dirs) expect(m.tags[d].to - m.tags[d].from).toBe(5);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
  });
  it('pose assise fixe à tout instant, pour les deux côtés', () => {
    for (const facing of ['left', 'right'] as const) {
      const frames = new Set([0, 120, 1000, 5000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now })));
      expect(frames.size).toBe(1);
    }
  });
});

describe('atlas H2 stallman (128 px, planches violettes 15/12)', () => {
  const dir = path.join(SPRITES_DIR, 'stallman_atlas');
  const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, 'stallman_atlas.json'), 'utf-8')));
  it('cases 128x128, PNG 896x896, 7 poses arène', () => {
    expect(manifest.frameW).toBe(128);
    expect(manifest.frameH).toBe(128);
    const img = pngSize(path.join(dir, manifest.image));
    expect(img.w).toBe(manifest.frameW * manifest.cols);
    expect(img.h).toBe(manifest.frameH * manifest.rows);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) {
      expect(tagFrames(manifest, tag).length).toBeGreaterThan(0);
    }
  });
});

describe('planche monde stallman_world (H3 : 4 directions + assise fixe)', () => {
  const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'stallman_world', 'stallman_world.json'), 'utf-8')));
  it('4 directions distinctes de 6 frames ; assise 1 image fixe par côté', () => {
    const dirs = ['down', 'up', 'left', 'right'] as const;
    const ranges = dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to);
    expect(new Set(ranges).size).toBe(4);
    for (const d of dirs) expect(m.tags[d].to - m.tags[d].from).toBe(5);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
  });
  it('pose assise fixe à tout instant, pour les deux côtés', () => {
    for (const facing of ['left', 'right'] as const) {
      const frames = new Set([0, 120, 1000, 5000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now })));
      expect(frames.size).toBe(1);
    }
  });
});

describe('H2/H3 redhat (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'redhat_atlas', 'redhat_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions distinctes + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'redhat_world', 'redhat_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});









describe('salon 16/12 — exports prêts à brancher (non câblés)', () => {
  it('avatar_chibi : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'avatar_chibi', 'avatar_chibi.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
  it('pnj_salon : 4 PNJ x 6 frames', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'pnj_salon', 'pnj_salon.json'), 'utf-8')));
    for (const t of ['pnj_dev', 'pnj_employe', 'pnj_tech', 'pnj_barista']) expect(tagFrames(m, t).length).toBe(6);
  });
  it('pnj_campus / spectateurs_salon : 4 persos x 6 frames', () => {
    for (const [name, tags] of [['pnj_campus', ['pnj_etudiante', 'pnj_savant', 'pnj_hacker', 'pnj_robot']], ['spectateurs_salon', ['spec_vert', 'spec_orange', 'spec_bleu', 'spec_violet']]] as const) {
      const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, name, name + '.json'), 'utf-8')));
      for (const t of tags) expect(tagFrames(m, t).length).toBe(6);
    }
  });
  it('avatar_chibi_emotes : 30 tags 1 frame', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'avatar_chibi_emotes', 'avatar_chibi_emotes.json'), 'utf-8')));
    expect(Object.keys(m.tags).length).toBe(30);
    for (const t of Object.values(m.tags)) expect(t.from).toBe(t.to);
  });
  it('machines_salon : 24 tags nommés', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'machines_salon', 'machines_salon.json'), 'utf-8')));
    expect(Object.keys(m.tags).length).toBe(24);
  });
  it('objets_arcade + mobilier_salon : tags nommés 1 objet/case', () => {
    for (const name of ['objets_arcade', 'mobilier_salon']) {
      const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, name, name + '.json'), 'utf-8')));
      expect(Object.keys(m.tags).length).toBe(24);
      for (const t of Object.values(m.tags)) expect(t.from).toBe(t.to);
    }
    const b = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'borne_arcade', 'borne_arcade.json'), 'utf-8')));
    expect(b.tags.idle.from).toBe(0);
    const meta = JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'borne_arcade', 'borne_arcade.meta.json'), 'utf-8'));
    expect(meta.emprise.ancre).toBe('bas-centre');
    expect(meta.emprise.largeur_tuiles).toBe(1);
    expect(meta.emprise.hauteur_tuiles).toBe(1);
  });
});

describe('lot 3 (16/12) — HUD / annonces / VFX prêts à brancher (non câblés)', () => {
  const load = (name: string) =>
    parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, name, `${name}.json`), 'utf-8')));

  it('annonces_combat : ko/double_ko/time_over/perfect, 4 frames par annonce (grille 4x4)', () => {
    const m = load('annonces_combat');
    expect(m.frameW).toBe(384);
    expect(m.frameH).toBe(256);
    for (const t of ['ko', 'double_ko', 'time_over', 'perfect']) expect(tagFrames(m, t).length).toBe(4);
    const sheet = pngSize(path.join(SPRITES_DIR, 'annonces_combat', 'sheet.png'));
    expect(sheet.w).toBe(4 * 384);
    expect(sheet.h).toBe(4 * 256);
  });

  it('annonces_match : you_win/you_lose/draw/new_record, 4 frames', () => {
    const m = load('annonces_match');
    for (const t of ['you_win', 'you_lose', 'draw', 'new_record']) expect(tagFrames(m, t).length).toBe(4);
  });

  it('annonces_round : round1/round2/final/fight, 4 frames (planche irrégulière recentrée)', () => {
    const m = load('annonces_round');
    expect(m.cols).toBe(4);
    expect(m.rows).toBe(4);
    for (const t of ['round1', 'round2', 'final', 'fight']) expect(tagFrames(m, t).length).toBe(4);
  });

  it('chiffres_retro : d0..d9 + d0_rouge..d9_rouge, 1 frame par chiffre', () => {
    const m = load('chiffres_retro');
    expect(Object.keys(m.tags).length).toBe(20);
    for (let i = 0; i < 10; i++) {
      expect(tagFrames(m, `d${i}`).length).toBe(1);
      expect(tagFrames(m, `d${i}_rouge`).length).toBe(1);
    }
  });

  it('hud_elements : 18 éléments nommés, 1 frame chacun (barres, MAX, flammes, icônes, boucliers)', () => {
    const m = load('hud_elements');
    const names = ['barre_cadre_jaune_g', 'barre_cadre_jaune_d', 'barre_vert', 'barre_rouge', 'barre_vide',
      'barre_cadre_bleu_g', 'barre_cyan', 'max', 'max_flash', 'barre_cadre_orange_g', 'barre_orange',
      'flamme', 'flamme_flash', 'icone_rond', 'icone_piece', 'icone_etoile', 'bouclier_vide', 'bouclier_plein'];
    expect(Object.keys(m.tags)).toEqual(names);
    for (const t of Object.values(m.tags)) expect(t.from).toBe(t.to);
    const meta = JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'hud_elements', 'hud_elements.meta.json'), 'utf-8'));
    expect(meta.ancre).toBe('centre');
  });

  it('vfx_* : 6 frames par rangée nommée (flammes, projectiles, météo, runes, éclairs, glitch, eclair_vs)', () => {
    const specs: Array<[string, string[]]> = [
      ['vfx_flammes', ['poing_feu', 'pilier_feu', 'anneau_feu', 'feu_sol']],
      ['vfx_projectiles', ['mail', 'boule_feu', 'shuriken', 'onde']],
      ['vfx_meteo', ['pluie', 'splash', 'eclair_bleu', 'confettis']],
      ['vfx_runes', ['rune_cercle', 'rayon_chip', 'rune_bouclier', 'portail_glace']],
      ['vfx_eclairs', ['eclair_cyan', 'flash_etoile']],
      ['vfx_glitch', ['glitch', 'visee']],
      ['vfx_eclair_vs', ['eclair_hero', 'vs']],
      ['vfx_combat', ['etincelle', 'explosion', 'orbe_glace', 'anneau_etoiles']],
      ['vfx_magie_doree', ['taureau_charge', 'eclair_dore', 'portail_dore', 'baton_magie']],
      ['vfx_emeraude', ['sceau_vert', 'laser_vert', 'bouclier_vert', 'vortex_vert']],
      ['vfx_arcade', ['feu_follet', 'eclair_rampant', 'nuage_fumee', 'feu_sol']],
      ['vfx_cyan', ['sceau_cyan', 'slash_cyan', 'fleche_cyan', 'triangle_glace']],
      ['vfx_shadow', ['vortex_rouge', 'faux_rouge', 'dash_ombre', 'bouclier_cadenas']],
    ];
    for (const [name, tags] of specs) {
      const m = load(name);
      for (const t of tags) expect(tagFrames(m, t).length).toBe(6);
    }
  });

  it('lot UI 16/12 : 4 planches d icônes 6x4 avec 24 tags nommés chacune', () => {
    for (const name of ['icons_combat', 'icons_arcade', 'icons_progression', 'icons_sociales']) {
      const m = load(name);
      expect(m.cols).toBe(6);
      expect(m.rows).toBe(4);
      expect(Object.keys(m.tags).length).toBe(24);
      for (const t of Object.values(m.tags)) expect(t.from).toBe(t.to);
    }
    const c = load('icons_combat');
    for (const t of ['mail', 'flamme', 'radar', 'terminal', 'etoile_3', 'bouclier_plein', 'barre_rouge', 'badge_linux', 'cpu']) {
      expect(tagFrames(c, t).length).toBe(1);
    }
  });

  it('lot UI 16/12 : kits UI par composantes (ui_01.. 1 frame chacun) + logo + scène', () => {
    for (const [name, n] of [['kit_ui_cyber', 17], ['kit_ui_terminal', 14]] as const) {
      const m = load(name);
      expect(Object.keys(m.tags).length).toBe(n);
      const meta = JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, name, `${name}.meta.json`), 'utf-8'));
      expect(meta.positions.length).toBe(n);
    }
    const logo = fs.readFileSync(path.join(SPRITES_DIR, '..', 'screens', 'logo_retro.png'));
    expect(logo.readUInt32BE(16)).toBeGreaterThan(1000); // largeur PNG
    // décors de réserve NON embarqués dans public/ (source conservée dans assets-src)
    expect(fs.existsSync(path.join(SPRITES_DIR, '..', '..', '..', 'assets-src', 'decors-reserve', 'salle_ouverte_serveurs.jpg'))).toBe(true);
    expect(fs.existsSync(path.join(SPRITES_DIR, '..', 'decors'))).toBe(false);
  });

  it('collection 16/12 : avatar_chibi_emotes2 (24 tags emote2_NN) + réserve indexée', () => {
    const m = load('avatar_chibi_emotes2');
    expect(m.cols).toBe(6);
    expect(m.rows).toBe(4);
    expect(Object.keys(m.tags).length).toBe(24);
    expect(tagFrames(m, 'emote2_01').length).toBe(1);
    const idx = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'assets-src', 'reserve', 'INDEX.json'), 'utf-8'));
    expect(idx.entries.length).toBeGreaterThanOrEqual(14);
    // le pingouin à auréole (Root Tux secret) est en réserve, jamais sous public/ comme avatar sélectionnable
    const secret = idx.entries.find((e: any) => e.file.includes('pingouins'));
    expect(secret).toBeTruthy();
    expect(secret.file.startsWith('reserve/')).toBe(true);
  });

  it('lot salon++ 16/12 : 5 planches objets 6x4 (24 tags r{r}c{c}), 3 portraits 4x3 (12 expr), boutons/bordures', () => {
    for (const name of ['hall_trophees', 'machines_industrielles', 'station_gaming', 'ecrans_borne_arcade', 'ambiance_tech']) {
      const m = load(name);
      expect(m.cols).toBe(6);
      expect(m.rows).toBe(4);
      expect(Object.keys(m.tags).length).toBe(24);
    }
    for (const name of ['portrait_gnu', 'portrait_zen', 'portrait_espion']) {
      const m = load(name);
      expect(m.cols).toBe(4);
      expect(m.rows).toBe(3);
      expect(Object.keys(m.tags).length).toBe(12);
      expect(tagFrames(m, 'expr_01').length).toBe(1);
      expect(tagFrames(m, 'expr_12').length).toBe(1);
    }
    for (const [name, n] of [['boutons_arcade', 20], ['bordures_disquette', 16]] as const) {
      const m = load(name);
      expect(Object.keys(m.tags).length).toBe(n);
    }
    for (const f of ['arcade_cyber_1.jpg', 'arcade_cyber_2.jpg', 'arcade_cyber_3.jpg', 'arcade_cyber_4.jpg',
                     'bureau_ville_couchant.jpg']) {
      expect(fs.existsSync(path.join(SPRITES_DIR, '..', '..', '..', 'assets-src', 'decors-reserve', f))).toBe(true);
    }
    expect(fs.existsSync(path.join(SPRITES_DIR, '..', '..', '..', 'assets-src', 'decors-reserve', 'hall_campus_matchs.png'))).toBe(true);
    for (const f of ['stage_cathedrale_cyber.jpg', 'stage_apres_defaite.jpg']) {
      expect(fs.existsSync(path.join(SPRITES_DIR, '..', 'stages', f))).toBe(true);
    }
    expect(fs.existsSync(path.join(SPRITES_DIR, '..', 'screens', 'ecran_victoire_cyber_retro.jpg'))).toBe(true);
  });
});

describe('H2/H3 persos secrets (casting) — assets prêts, NON câblés (pas de fighterId)', () => {
  for (const [atlas, world] of [['root_tux_atlas', 'root_tux_world'], ['root_archmage_atlas', 'root_archmage_world']] as const) {
    it(`${atlas} : atlas 128 px + 7 poses`, () => {
      const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, atlas, atlas + '.json'), 'utf-8')));
      expect(m.frameW).toBe(128);
      for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
    });
    it(`${world} : 4 directions + assise fixe par côté`, () => {
      const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, world, world + '.json'), 'utf-8')));
      const dirs = ['down', 'up', 'left', 'right'] as const;
      expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
      expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
      expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
      expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
      for (const facing of ['left', 'right'] as const) {
        expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
      }
    });
  }
});

describe('H2/H3 gates (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'gates_atlas', 'gates_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'gates_world', 'gates_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('H2/H3 cortana (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'cortana_atlas', 'cortana_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'cortana_world', 'cortana_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('H2/H3 explorer (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'explorer_atlas', 'explorer_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'explorer_world', 'explorer_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('H2/H3 bsod (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'bsod_atlas', 'bsod_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'bsod_world', 'bsod_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('H2/H3 ballmer (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'ballmer_atlas', 'ballmer_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'ballmer_world', 'ballmer_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('H2/H3 debian (casting, planches violettes 15/12)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'debian_atlas', 'debian_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'debian_world', 'debian_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('H2/H3 arch (casting)', () => {
  it('atlas 128 px + 7 poses', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'arch_atlas', 'arch_atlas.json'), 'utf-8')));
    expect(m.frameW).toBe(128);
    for (const tag of ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']) expect(tagFrames(m, tag).length).toBeGreaterThan(0);
  });
  it('monde : 4 directions + assise fixe par côté', () => {
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'arch_world', 'arch_world.json'), 'utf-8')));
    const dirs = ['down', 'up', 'left', 'right'] as const;
    expect(new Set(dirs.map((d) => m.tags[d].from + '-' + m.tags[d].to)).size).toBe(4);
    expect(m.tags.sit_left.from).toBe(m.tags.sit_left.to);
    expect(m.tags.sit_right.from).toBe(m.tags.sit_right.to);
    expect(m.tags.sit_left.from).not.toBe(m.tags.sit_right.from);
    for (const facing of ['left', 'right'] as const) {
      expect(new Set([0, 120, 1000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now }))).size).toBe(1);
    }
  });
});

describe('planches intermédiaires hors public/ (build allégé)', () => {
  const SRC = path.resolve(__dirname, '..', 'assets-src', 'sprites');
  it('tux_mage_a/b/e sont dans assets-src, pas dans public/assets/sprites', () => {
    for (const n of ['tux_mage_a', 'tux_mage_b', 'tux_mage_e']) {
      expect(fs.existsSync(path.join(SRC, n, `${n}.json`))).toBe(true);
      expect(fs.existsSync(path.join(SPRITES_DIR, n))).toBe(false);
    }
  });
  it('l’atlas final tux_mage reste servi depuis public/', () => {
    expect(fs.existsSync(path.join(SPRITES_DIR, 'tux_mage', 'tux_mage.json'))).toBe(true);
  });
});

describe('worldAvatarFrame (H3 : pose assise FIXE, 1 image par orientation)', () => {
  const m = parseManifest(JSON.parse(fs.readFileSync(path.join(SPRITES_DIR, 'tux_mage_world', 'tux_mage_world.json'), 'utf-8')));
  it('assis : la même image à différents instants, pour les deux côtés', () => {
    for (const facing of ['left', 'right'] as const) {
      const tag = facing === 'left' ? m.tags.sit_left : m.tags.sit_right;
      const frames = new Set([0, 120, 1000, 5000, 999999].map((now) => worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now })));
      expect(frames.size).toBe(1); // une seule image, quel que soit l'instant
      const fi = worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing, now: 0 });
      expect(fi).toBeGreaterThanOrEqual(tag.from);
      expect(fi).toBeLessThanOrEqual(tag.to);
    }
    // les deux côtés utilisent bien des poses différentes (gauche vs droite)
    const l = worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing: 'left', now: 0 });
    const r = worldAvatarFrame(m, { dir: 'down', anim: 'idle', facing: 'right', now: 0 });
    expect(l).not.toBe(r);
  });
  it('debout : la marche reste animée (dépend du temps), le repos reste fixe', () => {
    const w0 = worldAvatarFrame(m, { dir: 'down', anim: 'walk', now: 0 });
    const w1 = worldAvatarFrame(m, { dir: 'down', anim: 'walk', now: 480 });
    expect(w1).not.toBe(w0); // le cycle de marche continue
    const i0 = worldAvatarFrame(m, { dir: 'up', anim: 'idle', now: 0 });
    const i1 = worldAvatarFrame(m, { dir: 'up', anim: 'idle', now: 99999 });
    expect(i0).toBe(i1);
    expect(i0).toBe(m.tags.up.from);
  });
});

describe('manifestes générés sur disque (tools/cut_sprites.py)', () => {
  const names = generatedManifests();
  it('au moins 3 planches découpées', () => {
    expect(names.length).toBeGreaterThanOrEqual(3);
  });
  it.each(names.map((n) => [n] as const))('%s : manifeste valide et planche cohérente', (name) => {
    const dir = path.join(SPRITES_DIR, name);
    const manifest = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf-8')));
    expect(manifest.frames.length).toBe(manifest.cols * manifest.rows);
    // feuilles monde : 1 tag/rangée ; planches d'objets (mobilier/arcade) : 1 tag par case
    expect(Object.keys(manifest.tags).length).toBeGreaterThanOrEqual(manifest.rows);
    const img = pngSize(path.join(dir, manifest.image));
    expect(img.w).toBeGreaterThanOrEqual(manifest.frameW * manifest.cols);
    expect(img.h).toBeGreaterThanOrEqual(manifest.frameH * manifest.rows);
  });
});
