// Cartes du monde « Parc » (16/12) : 7 nouvelles salles valides + graphe des portes.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { parseTmj } from '../src/shared/world/tmj.ts';
import { readFloorFootprint } from '../src/shared/world/floorCollision.ts';
import { loadAllMaps, validateMaps } from '../server/world/mapData.ts';
import { RoomId } from '../src/shared/protocol/messages.ts';

const MAPS = path.resolve(__dirname, '..', 'public', 'assets', 'maps');
const NEW_ROOMS = ['park', 'central_hall', 'arena', 'temple_linux', 'temple_windows', 'cathedrale_linux', 'cathedrale_windows'];

describe('cartes du monde Parc', () => {
  it('les 7 salles existent et sont dans RoomId', () => {
    for (const r of NEW_ROOMS) {
      expect(RoomId.options).toContain(r);
      expect(fs.existsSync(path.join(MAPS, `${r}.tmj`))).toBe(true);
    }
  });
  it('validateMaps ne remonte aucune erreur sur toutes les salles', () => {
    const maps = loadAllMaps(MAPS);
    expect(maps.size).toBe(fs.readdirSync(MAPS).filter((f) => f.endsWith('.tmj')).length);
    expect(validateMaps(maps)).toEqual([]);
  });
  it('hall a une porte vers park et park un spawn from_hall', () => {
    const hall = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, 'hall.tmj'), 'utf-8')));
    const d = hall.objects.find((o) => o.type === 'door' && o.properties.doorId === 'hall_east');
    expect(d).toBeDefined();
    expect(d!.properties.targetRoom).toBe('park');
    const park = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, 'park.tmj'), 'utf-8')));
    expect(park.objects.some((o) => o.type === 'spawn' && o.properties.spawnId === 'from_hall')).toBe(true);
  });
  it('central_hall et arena ont leurs tables avec sièges + écran', () => {
    for (const [room, tid] of [['central_hall', 'central_hall:1'], ['arena', 'arena:1']] as const) {
      const m = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, `${room}.tmj`), 'utf-8')));
      const table = m.objects.find((o) => o.type === 'table' && o.properties.tableId === tid);
      expect(table).toBeDefined();
      const seats = m.objects.filter((o) => o.type === 'seat' && o.properties.tableId === tid);
      expect(seats.length).toBe(2);
      expect(m.objects.some((o) => o.type === 'table_screen' && o.properties.tableId === tid)).toBe(true);
    }
  });

  it('régression : chaque table a bien un siège side 1 et un side 2 (le TMJ stocke "2" en string)', () => {
    const maps = loadAllMaps(MAPS);
    for (const [roomId, map] of maps) {
      for (const t of map.tables) {
        const sides = t.seats.map((s) => s.side).sort();
        expect(sides, `${roomId}/${t.tableId}`).toEqual([1, 2]);
      }
    }
  });
});

describe('décors des cartes du monde (17/12)', () => {

  it('chaque objet decor a une emprise seule valide ou référence un sprite servi', () => {
    const SPR = path.resolve(__dirname, '..', 'public', 'assets', 'sprites');
    for (const f of fs.readdirSync(MAPS).filter((x) => x.endsWith('.tmj'))) {
      const map = parseTmj(JSON.parse(fs.readFileSync(path.join(MAPS, f), 'utf-8')));
      for (const o of map.objects.filter((x) => x.type === 'decor')) {
        if (o.properties.sheet === undefined && o.properties.tag === undefined) {
          expect(readFloorFootprint(o.type, o.x, o.y, o.properties), f).not.toBeNull();
          continue;
        }
        const sheet = String(o.properties.sheet);
        const tag = String(o.properties.tag);
        const dir = path.join(SPR, sheet);
        expect(fs.existsSync(path.join(dir, 'sheet.png')), `${f}: sheet ${sheet}`).toBe(true);
        const man = JSON.parse(fs.readFileSync(path.join(dir, `${sheet}.json`), 'utf-8'));
        expect(man.tags[tag], `${f}: tag ${tag} dans ${sheet}`).toBeDefined();
        expect(fs.existsSync(path.join(dir, `${sheet}.emprise.json`)), `${f}: emprise ${sheet}`).toBe(true);
      }
    }
  });
});
