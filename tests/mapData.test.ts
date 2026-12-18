import fs from 'fs';
// Tests D3 : lecture des cartes Tiled réelles (public/assets/maps) + validation.
import { describe, expect, it } from 'vitest';
import path from 'path';
import {
  isBlocked,
  isBlockedPx,
  loadAllMaps,
  loadMap,
  validateMaps,
} from '../server/world/mapData.ts';

const MAPS_DIR = path.resolve(import.meta.dirname, '../public/assets/maps');

describe('cartes de démo (E1)', () => {
  it('hall.tmj et linux_lab.tmj se chargent', () => {
    const hall = loadMap('hall', MAPS_DIR);
    const lab = loadMap('linux_lab', MAPS_DIR);
    expect(hall.width).toBe(36);
    expect(hall.height).toBe(24);
    expect(lab.width).toBe(30);
    expect(lab.height).toBe(20);
    expect(hall.displayName).toBe("Hall d'accueil");
  });

  it('case mur = bloquée, case centre = libre', () => {
    const hall = loadMap('hall', MAPS_DIR);
    expect(isBlocked(hall, 0, 0)).toBe(true); // coin = mur
    expect(isBlocked(hall, 18, 12)).toBe(false); // centre = libre
    expect(isBlocked(hall, -1, 5)).toBe(true); // hors limites = bloqué
    expect(isBlockedPx(hall, 5, 5)).toBe(true);
    expect(isBlockedPx(hall, 18 * 32 + 4, 12 * 32 + 4)).toBe(false);
  });

  it('les portes relient les deux salles avec le bon spawn', () => {
    const hall = loadMap('hall', MAPS_DIR);
    const lab = loadMap('linux_lab', MAPS_DIR);
    expect(hall.doors.length).toBeGreaterThanOrEqual(2);
    const hallSouth = hall.doors.find((d) => d.doorId === 'hall_south')!;
    expect(hallSouth.targetRoom).toBe('linux_lab');
    expect(hallSouth.targetSpawn).toBe('from_hall');
    expect(hall.doors.some((d) => d.doorId === 'hall_east' && d.targetRoom === 'park')).toBe(true);
    expect(lab.doors[0].targetRoom).toBe('hall');
    expect(lab.doors[0].targetSpawn).toBe('default');
    expect(lab.spawns.some((s) => s.spawnId === 'from_hall')).toBe(true);
    expect(hall.spawns.some((s) => s.spawnId === 'default')).toBe(true);
  });

  it('linux_lab a 2 tables, chacune avec 2 sièges et un écran', () => {
    const lab = loadMap('linux_lab', MAPS_DIR);
    expect(lab.tables).toHaveLength(2);
    for (const t of lab.tables) {
      expect(t.seats).toHaveLength(2);
      expect(t.seats.map((s) => s.side).sort()).toEqual([1, 2]);
      expect(t.screen).not.toBeNull();
      expect(t.kind).toBe('free');
    }
    expect(lab.tables.map((t) => t.tableId).sort()).toEqual(['linux_lab:1', 'linux_lab:2']);
  });

  it('hall a le PNJ guide et le panneau live_matches', () => {
    const hall = loadMap('hall', MAPS_DIR);
    expect(hall.npcs.some((n) => n.npcId === 'guide')).toBe(true);
    expect(hall.boards.some((b) => b.board === 'live_matches')).toBe(true);
  });

  it('garde le Parc et ouvre le campus puis la mine sans trou au seuil nord', () => {
    const hall = loadMap('hall', MAPS_DIR);
    const parvis = loadMap('parvis', MAPS_DIR);
    const mine = loadMap('mine', MAPS_DIR);
    expect(hall.doors.find((door) => door.doorId === 'hall_parvis')).toMatchObject({
      targetRoom: 'parvis', targetSpawn: 'from_hall',
    });
    expect(parvis.doors.map((door) => [door.doorId, door.targetRoom, door.targetSpawn])).toEqual([
      ['parvis_mine', 'mine', 'from_campus'],
      ['parvis_hall', 'hall', 'from_parvis'],
      ['parvis_route_nord', 'route_nord', 'from_parvis'],
      ['parvis_route_ouest', 'route_ouest', 'from_parvis'],
    ]);
    expect(mine.doors).toMatchObject([{ doorId: 'mine_parvis', targetRoom: 'parvis', targetSpawn: 'from_mine' }]);
    for (const [room, id] of [[hall, 'hall_parvis'], [parvis, 'parvis_hall']] as const) {
      const door = room.doors.find((entry) => entry.doorId === id)!;
      for (let x = door.rect.x; x < door.rect.x + door.rect.w; x += room.tileW) {
        expect(isBlockedPx(room, x + room.tileW / 2, door.rect.y + room.tileH / 2)).toBe(false);
      }
    }
  });

  it('validation des 2 cartes : aucune erreur', () => {
    const maps = loadAllMaps(MAPS_DIR);
    expect(maps.size).toBe(fs.readdirSync(path.resolve(__dirname, '..', 'public', 'assets', 'maps')).filter((f) => f.endsWith('.tmj')).length);
    expect(validateMaps(maps)).toEqual([]);
  });
});

describe('validation : une carte mal faite donne une erreur claire', () => {
  it('porte vers salle inconnue + table sans siège + spawn sur mur', () => {
    const maps = loadAllMaps(MAPS_DIR);
    // on clone hall et on le casse volontairement
    const hall = loadMap('hall', MAPS_DIR);
    const broken = structuredClone(hall);
    broken.doors.push({ doorId: 'x', rect: { x: 0, y: 0, w: 32, h: 32 }, targetRoom: 'nowhere', targetSpawn: 'default' });
    broken.tables.push({ tableId: 'hall:9', kind: 'free', rect: { x: 0, y: 0, w: 64, h: 64 }, seats: [], screen: null });
    broken.spawns.push({ spawnId: 'bad', x: 2, y: 2 }); // case (0,0) = mur
    const all = new Map(maps);
    all.set('hall', broken);
    const errors = validateMaps(all);
    expect(errors.some((e) => e.includes('salle inconnue "nowhere"'))).toBe(true);
    expect(errors.some((e) => e.includes('hall:9') && e.includes('0 siège'))).toBe(true);
    expect(errors.some((e) => e.includes('spawn "bad" sur une case bloquée'))).toBe(true);
    expect(errors.some((e) => e.includes('sans table_screen'))).toBe(true);
  });

  it('tableId en double dans le monde', () => {
    const maps = loadAllMaps(MAPS_DIR);
    const lab = loadMap('linux_lab', MAPS_DIR);
    const broken = structuredClone(lab);
    broken.tables[1].tableId = broken.tables[0].tableId;
    const all = new Map(maps);
    all.set('linux_lab', broken);
    expect(validateMaps(all).some((e) => e.includes('en double'))).toBe(true);
  });

  it('carte introuvable -> erreur claire', () => {
    expect(() => loadMap('salle_qui_existe_pas', MAPS_DIR)).toThrow(/Carte introuvable/);
  });
});
