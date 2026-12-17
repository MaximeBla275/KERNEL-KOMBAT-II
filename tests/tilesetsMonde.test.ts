// Tilesets & props du monde 16/12 (outdoor/bâtiments) : fichiers servis + sources SHA-256.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { parseManifest } from '../src/shared/spritesManifest.ts';

const ROOT = path.resolve(__dirname, '..');
const TS_DIR = path.join(ROOT, 'public', 'assets', 'maps', 'tilesets');
const SP_DIR = path.join(ROOT, 'public', 'assets', 'sprites');

function pngSize(file: string): { w: number; h: number } {
  const buf = fs.readFileSync(file);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

const TILESETS = ['park', 'central_building', 'cathedrale', 'eau_quai'];
const PROPS = ['props_monde', 'props_parc'];

describe('tilesets monde 16/12', () => {
  it.each(TILESETS)('%s : .png 1536x1024 + .tsj 48x32 tuiles 32px cohérent', (theme) => {
    const png = path.join(TS_DIR, `${theme}.png`);
    const tsj = JSON.parse(fs.readFileSync(path.join(TS_DIR, `${theme}.tsj`), 'utf-8'));
    expect(pngSize(png)).toEqual({ w: 1536, h: 1024 });
    expect(tsj.name).toBe(theme);
    expect(tsj.tilewidth).toBe(32);
    expect(tsj.tileheight).toBe(32);
    expect(tsj.columns).toBe(48);
    expect(tsj.tilecount).toBe(48 * 32);
    expect(tsj.image).toBe(`${theme}.png`);
    expect(tsj.tiles.length).toBe(tsj.tilecount);
  });
});

describe('props monde 16/12', () => {
  it.each(PROPS)('%s : manifeste 6x4 @256 valide + emprise.json (24 tags)', (name) => {
    const dir = path.join(SP_DIR, name);
    const m = parseManifest(JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), 'utf-8')));
    expect(m.cols).toBe(6);
    expect(m.rows).toBe(4);
    expect(m.frameW).toBe(256);
    expect(Object.keys(m.tags).length).toBe(24);
    const emprise = JSON.parse(fs.readFileSync(path.join(dir, `${name}.emprise.json`), 'utf-8'));
    expect(Object.keys(emprise).length).toBe(24);
    for (const e of Object.values(emprise) as { tuiles: number[]; z: string }[]) {
      expect(e.tuiles.length).toBe(2);
      expect(e.tuiles[0]).toBeGreaterThanOrEqual(1);
      expect(['y-sort', 'front', 'back']).toContain(e.z);
    }
    expect(fs.existsSync(path.join(dir, 'sheet.png'))).toBe(true);
  });
});

describe('sources GAMMA (SHA-256)', () => {
  it('le log tools/planches_16dec_sources.json correspond aux fichiers importés', () => {
    const log = JSON.parse(
      fs.readFileSync(path.join(ROOT, 'tools', 'planches_16dec_sources.json'), 'utf-8')
    ) as { zone: string; nom: string; sha256: string; fichier?: string }[];
    // suppressions volontaires : remplacées par une version propre de BIBLIOTHEQUE-PROPRE-V2
    // (sauvegarde Drive + copie GAMMA) — listées dans tools/suppressions_bibliotheque_v2.json
    const suppPath = path.join(ROOT, 'tools', 'suppressions_bibliotheque_v2.json');
    const supp = new Set(
      fs.existsSync(suppPath)
        ? (JSON.parse(fs.readFileSync(suppPath, 'utf-8')) as { fichiers: { fichier: string }[] }).fichiers.map((f) => f.fichier)
        : []
    );
        const BS = String.fromCharCode(92); // backslash (chemins Windows dans les logs)
    const monde = log.filter((e) => e.zone === 'monde' && e.fichier && /\.(png|jpe?g)$/i.test(e.nom) && !supp.has(e.fichier!.split(BS).join('/')));
    expect(monde.length).toBeGreaterThanOrEqual(1); // la plupart des sources 16dec ont été remplacées par BIBLIOTHEQUE-PROPRE-V2
    for (const e of monde) {
      const file = path.join(ROOT, e.fichier!);
      const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      expect(sha, e.nom).toBe(e.sha256);
    }
  });
});
