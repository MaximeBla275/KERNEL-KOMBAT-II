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

it('le plan du café a des murs solides et tous les espaces praticables sont reliés', () => {
  const walls = map.layers.find(l => l.name === 'architecture')!;
  expect(walls.data.filter(Boolean).length).toBeGreaterThan(100);
  walls.data.forEach((gid, i) => { if (gid) expect(collision[i], 'mur '+i).toBe(1); });
  const start = 20 * map.width + 18;
  const visited = new Set([start]), queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i], x = cell % map.width, y = Math.floor(cell / map.width);
    for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
      const col = x+dx, row = y+dy, next = row * map.width + col;
      if (col < 0 || col >= map.width || row < 0 || row >= map.height || visited.has(next)) continue;
      if (!clientWalkable(map, collision, col*32+16, row*32+16)) continue;
      visited.add(next); queue.push(next);
    }
  }
  expect(visited.size).toBe(collision.filter(v => v === 0).length);
  expect(map.objects.filter(o => o.type === 'door')).toHaveLength(2);
});
