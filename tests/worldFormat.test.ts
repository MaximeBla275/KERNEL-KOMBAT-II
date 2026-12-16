// Format du monde « Parc » (docs/FORMAT-MONDE-PARC-2026-12-16.md) :
// - RoomId (protocole) contient les 7 nouvelles salles
// - les cartes servies (public/assets/maps) passent validateMaps (règles CARTES.md)
// - chaque carte a roomId/displayName/music cohérents avec son nom de fichier
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { RoomId } from '../src/shared/protocol/messages.ts';
import { loadAllMaps, validateMaps } from '../server/world/mapData.ts';

const MAPS_DIR = path.resolve(__dirname, '..', 'public', 'assets', 'maps');

const NEW_ROOMS = [
  'park',
  'central_hall',
  'arena',
  'temple_linux',
  'temple_windows',
  'cathedrale_linux',
  'cathedrale_windows',
] as const;

describe('RoomId (protocole) — monde Parc', () => {
  it('contient les 7 nouvelles salles', () => {
    for (const r of NEW_ROOMS) {
      expect(RoomId.options).toContain(r);
    }
  });
  it('conserve les salles historiques', () => {
    for (const r of ['hall', 'linux_lab', 'redmond_office', 'noc', 'arcade', 'cafeteria', 'trophies']) {
      expect(RoomId.options).toContain(r);
    }
  });
});

describe('cartes servies (public/assets/maps)', () => {
  it('passent validateMaps sans erreur', () => {
    const maps = loadAllMaps(MAPS_DIR);
    expect(maps.size).toBeGreaterThanOrEqual(2);
    expect(validateMaps(maps)).toEqual([]);
  });
  it('chaque .tmj a roomId/displayName/music cohérents', () => {
    for (const f of fs.readdirSync(MAPS_DIR).filter((f) => f.endsWith('.tmj'))) {
      const raw = JSON.parse(fs.readFileSync(path.join(MAPS_DIR, f), 'utf-8'));
      const props = Object.fromEntries(
        (raw.properties ?? []).map((p: { name: string; value: unknown }) => [p.name, p.value])
      );
      expect(props.roomId, f).toBe(f.replace(/\.tmj$/, ''));
      expect(typeof props.displayName, f).toBe('string');
      expect(typeof props.music, f).toBe('string');
    }
  });
});
