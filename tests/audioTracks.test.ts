// Tests pistes MP3 du 16/12 : fichiers servis + table MP3_TRACKS + empreintes consignées.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { MP3_TRACKS, MP3_TRACKS_B, type MusicTrack } from '../src/engine/soundEngine.ts';

const AUDIO_DIR = path.resolve(__dirname, '..', 'public', 'assets', 'audio');

describe('pistes MP3 16/12', () => {
  it('chaque piste MP3_TRACKS existe sur disque et est servie sous /assets/audio/', () => {
    const tracks = Object.entries(MP3_TRACKS) as [MusicTrack, string][];
    expect(tracks.length).toBeGreaterThanOrEqual(4);
    for (const [, url] of tracks) {
      expect(url.startsWith('/assets/audio/')).toBe(true);
      const file = path.join(AUDIO_DIR, path.basename(url));
      expect(fs.existsSync(file), file).toBe(true);
      expect(fs.statSync(file).size).toBeGreaterThan(100_000); // vrai MP3, pas un placeholder
    }
  });
  it('chaque piste a une variante B servie (_b.mp3)', () => {
    for (const [track, url] of Object.entries(MP3_TRACKS) as [MusicTrack, string][]) {
      const b = MP3_TRACKS_B[track];
      expect(b, `variante B de ${track}`).toBe(url.replace('.mp3', '_b.mp3'));
      expect(fs.existsSync(path.join(AUDIO_DIR, path.basename(b!)))).toBe(true);
    }
  });
  it('les empreintes A et B du log correspondent aux fichiers servis', () => {
    const log = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '..', 'tools', 'audio_16dec_sources.json'), 'utf-8')
    ) as { fichier: string; sha256: string; variante_b?: { fichier: string; sha256: string } }[];
    expect(log.length).toBe(4);
    for (const e of log) {
      for (const v of [e, e.variante_b!]) {
        const file = path.resolve(__dirname, '..', v.fichier);
        const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        expect(sha).toBe(v.sha256);
      }
      // A et B sont bien deux versions distinctes
      expect(e.sha256).not.toBe(e.variante_b!.sha256);
    }
  });
});
