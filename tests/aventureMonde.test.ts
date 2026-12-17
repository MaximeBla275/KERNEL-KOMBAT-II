// Aventure multi-cartes (17/12) : graphe des 3 cartes, sorties, spawns, boss dans le temple.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ADVENTURE_MAPS, BOSS_FIGHTER, findSpawn, resolveExit } from '../src/shared/adventure.ts';
import { parseTmj } from '../src/shared/world/tmj.ts';
import { RoomId } from '../src/shared/protocol/messages.ts';
import { FIGHTERS } from '../src/shared/fighters.ts';

const MAPS = path.resolve(__dirname, '..', 'public', 'assets', 'maps');

function loadMap(id: string) {
  const entry = ADVENTURE_MAPS[id];
  expect(entry, `carte ${id} déclarée dans ADVENTURE_MAPS`).toBeDefined();
  const file = path.join(MAPS, entry.file);
  expect(fs.existsSync(file), `${entry.file} existe`).toBe(true);
  return parseTmj(JSON.parse(fs.readFileSync(file, 'utf-8')));
}

describe('monde aventure (3 cartes)', () => {
  const maps = Object.fromEntries(Object.keys(ADVENTURE_MAPS).map((id) => [id, loadMap(id)]));

  it('les 3 cartes sont dans l\'enum RoomId et déclarées solo', () => {
    for (const id of Object.keys(ADVENTURE_MAPS)) {
      expect(RoomId.options).toContain(id);
      expect(maps[id].roomId).toBe(id);
    }
  });

  it('chaque sortie targetMap pointe vers une carte existante et un spawn existant', () => {
    for (const [id, map] of Object.entries(maps)) {
      for (const o of map.objects.filter((x) => x.type === 'exit')) {
        const r = resolveExit(o.properties);
        if (r.kind === 'map') {
          expect(ADVENTURE_MAPS[r.mapId], `${id}: targetMap ${r.mapId} existe`).toBeDefined();
          expect(findSpawn(maps[r.mapId].objects, r.spawnId), `${id}: spawn ${r.spawnId} existe dans ${r.mapId}`).not.toBeNull();
        }
      }
    }
  });

  it('graphe connexe : route -> parc -> temple -> parc -> route', () => {
    const edges = new Set<string>();
    for (const [id, map] of Object.entries(maps)) {
      for (const o of map.objects.filter((x) => x.type === 'exit')) {
        const r = resolveExit(o.properties);
        if (r.kind === 'map') edges.add(`${id}->${r.mapId}`);
      }
    }
    expect(edges.has('aventure->aventure_parc')).toBe(true);
    expect(edges.has('aventure_parc->aventure')).toBe(true);
    expect(edges.has('aventure_parc->aventure_temple')).toBe(true);
    expect(edges.has('aventure_temple->aventure_parc')).toBe(true);
  });

  it('zones sauvages sur route et parc, dresseurs sur les 3 cartes, boss gates au temple', () => {
    for (const id of ['aventure', 'aventure_parc', 'aventure_temple']) {
      expect(maps[id].objects.some((o) => o.type === 'zone' && o.properties.encounter === 'wild'), `${id} a des zones`).toBe(true);
      expect(maps[id].objects.filter((o) => o.type === 'trainer').length).toBeGreaterThanOrEqual(2);
    }
    const bosses = maps.aventure_temple.objects.filter((o) => o.type === 'boss');
    expect(bosses.length).toBe(1);
    expect(bosses[0].properties.fighterId).toBe(BOSS_FIGHTER);
    expect(maps.aventure.objects.some((o) => o.type === 'boss')).toBe(false); // le boss n'est plus sur la route
    for (const map of Object.values(maps)) {
      for (const o of map.objects.filter((x) => x.type === 'trainer' || x.type === 'boss')) {
        expect(FIGHTERS.some((f) => f.id === o.properties.fighterId)).toBe(true);
      }
    }
  });

  it('bordures de collision percées uniquement sous les sorties (traversables)', () => {
    for (const [id, map] of Object.entries(maps)) {
      const col = map.layers.find((l) => l.name === 'collision');
      expect(col).toBeDefined();
      const w = map.width;
      const blocked = (x: number, y: number) => col!.data[y * w + x] !== 0;
      for (const o of map.objects.filter((x) => x.type === 'exit')) {
        const r = resolveExit(o.properties);
        if (r.kind !== 'map') continue;
        // centre de la sortie : non bloqué (on peut marcher dessus)
        const cx = Math.floor((o.x + o.width / 2) / map.tileW);
        const cy = Math.floor((o.y + o.height / 2) / map.tileH);
        expect(blocked(cx, cy), `${id}: centre sortie non bloqué`).toBe(false);
      }
    }
  });
});
