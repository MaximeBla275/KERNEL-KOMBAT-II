import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { World } from '../server/world/world.ts';
import { loadMap, loadAllMaps } from '../server/world/mapData.ts';
import { parseTmj, parseTsj, clientCollision, clientWalkable } from '../src/shared/world/tmj.ts';

const dir = path.join(process.cwd(), 'public/assets/maps');
const map = parseTmj(JSON.parse(fs.readFileSync(path.join(dir, 'central_hall.tmj'), 'utf8')));
const tsj = parseTsj(JSON.parse(fs.readFileSync(path.join(dir, map.tilesetSources[0].source), 'utf8')));
const collision = clientCollision(map, tsj.collides);

it('Root Café : le client et le serveur utilisent les mêmes obstacles', () => {
  const server = loadMap('central_hall');
  expect(collision).toEqual(server.collision);
  const props = ['pouf', 'comptoir', 'arcade_double', 'imprimante_3d', 'table_basse'];
  for (const tag of props) {
    for (const o of map.objects.filter(o => o.properties.tag === tag)) {
      expect(clientWalkable(map, collision, o.x, o.y - 20), tag).toBe(false);
    }
  }
  for (const o of map.objects.filter(o => ['spawn', 'seat', 'npc', 'food_shop'].includes(o.type))) {
    expect(clientWalkable(map, collision, o.x, o.y), String(o.properties.tableId ?? o.properties.spawnId ?? o.properties.npcId)).toBe(true);
  }
  // Passage principal du nord au sud, avec le rayon du joueur.
  for (let y = 16; y < 1024; y += 16) expect(clientWalkable(map, collision, 592, Math.min(y, 1008))).toBe(true);
});

it('le serveur refuse un saut à travers une table après une pause réseau', () => {
  const world = new World(loadAllMaps());
  const p = world.addPlayer({ id: 'salon-test', name: 'Test', avatar: 'tux', color: '#fff', title: '' }, 'central_hall', 0);
  p.x = 352; p.y = 432;
  expect(world.movePlayer(p.user.id, 352, 320, 'up', true, 2000).status).toBe('corrected');
});
