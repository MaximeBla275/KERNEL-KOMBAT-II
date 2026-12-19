import { expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { World } from '../server/world/world.ts';
import { loadMap, loadAllMaps, isTileBlockedPx } from '../server/world/mapData.ts';
import { parseTmj, parseTsj, clientCollision, clientWalkable } from '../src/shared/world/tmj.ts';

const dir = path.join(process.cwd(), 'public/assets/maps');
const map = parseTmj(JSON.parse(fs.readFileSync(path.join(dir, 'central_hall.tmj'), 'utf8')));
const tsj = parseTsj(JSON.parse(fs.readFileSync(path.join(dir, map.tilesetSources[0].source), 'utf8')));
const collision = clientCollision(map, tsj.collides);

it('Root Café : le client et le serveur utilisent les mêmes obstacles', () => {
  const server = loadMap('central_hall');
  expect(collision).toEqual(server.collision);
  expect(map.furniture).toEqual(server.furniture);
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
  expect(visited.size).toBe(collision.filter((_v, i) => clientWalkable(map, collision,
    (i % map.width) * 32 + 16, Math.floor(i / map.width) * 32 + 16)).length);
  expect(map.objects.filter(o => o.type === 'door')).toHaveLength(2);
});

it('le mobilier est cadré sur sa silhouette et la collision suit les emprises au sol', () => {
  const decor = map.objects.filter(o => o.type === 'decor');
  const byTag = (tag: string) => decor.filter(o => o.properties.tag === tag);
  expect(byTag('arcade_double').map(o => o.properties.renderWidth)).toEqual([128, 128, 128]);
  expect(byTag('fauteuil_mur_gauche').map(o => o.properties.renderWidth)).toEqual([47]);
  expect(byTag('fauteuil_mur_droit').map(o => o.properties.renderWidth)).toEqual([47]);
  expect(byTag('lanterne_murale').map(o => o.properties.renderWidth)).toEqual([16, 16, 16, 16]);
  for (const o of decor) {
    const { sheet, tag, renderCrop, solidWidth, solidDepth } = o.properties;
    const spriteDir = path.join(process.cwd(), 'public/assets/sprites', String(sheet));
    const atlas = JSON.parse(fs.readFileSync(path.join(spriteDir, sheet + '.json'), 'utf8'));
    const f = atlas.frames[atlas.tags[tag as string].from];
    const [x, y, w, h] = String(renderCrop).split(',').map(Number);
    expect(x + w, String(tag)).toBeLessThanOrEqual(f.w);
    expect(y + h, String(tag)).toBeLessThanOrEqual(f.h);
    expect(w * h, String(tag)).toBeGreaterThan(0);
    if (!solidWidth || !solidDepth) continue;
    const footprint = { left: o.x - Number(solidWidth) / 2, right: o.x + Number(solidWidth) / 2,
      top: o.y - Number(solidDepth), bottom: o.y };
    expect(map.furniture, String(tag)).toContainEqual(footprint);
    expect(clientWalkable(map, collision, o.x, o.y - Number(solidDepth) / 2), String(tag)).toBe(false);
  }
  expect(clientWalkable(map, collision, 1344, 848), 'le tapis de détente reste praticable').toBe(true);
});

it('les trois bornes gardent deux accès depuis l’allée et une façade solide', () => {
  const tables = map.objects.filter(o => o.type === 'table');
  expect(tables).toHaveLength(3);
  for (const table of tables) {
    const seats = map.objects.filter(o => o.type === 'seat' && o.properties.tableId === table.properties.tableId);
    expect(seats.map(o => Number(o.properties.side)).sort()).toEqual([1, 2]);
    for (const seat of seats) expect(clientWalkable(map, collision, seat.x, seat.y)).toBe(true);
    expect(clientWalkable(map, collision, table.x + table.width / 2, table.y + table.height - 18)).toBe(false);
  }
  // Rangée ouverte du passage en dessous des deux premières tables.
  for (let x = 432; x <= 784; x += 16) expect(clientWalkable(map, collision, x, 432), String(x)).toBe(true);
});


it('les pots du Café bloquent sous leur silhouette, pas sur toute la case voisine', () => {
  const cafe = loadMap('central_hall');
  expect(isTileBlockedPx(cafe,112,272)).toBe(false);
  expect(clientWalkable(map, collision,112,243)).toBe(false); // rayon touche le haut, à 9 px
  expect(clientWalkable(map, collision,112,291)).toBe(true); // marge de 11 px devant le pot
  expect(clientWalkable(map, collision,136,288)).toBe(true); // coin : 8 px en X et Y, hors du rayon
  expect(clientWalkable(map, collision,135,287)).toBe(false); // à 7 px sur chaque axe, vrai contact

  const world = new World(loadAllMaps());
  const p = world.addPlayer({ id: 'testing-pot', name: 'Test', avatar: 'tux', color: '#fff', title: '' }, 'central_hall', 0);
  p.x = 112; p.y = 232;
  expect(world.movePlayer(p.user.id, 112, 300, 'down', false, 2000).status).toBe('corrected');
  p.x = 148; p.y = 291;
  expect(world.movePlayer(p.user.id, 112, 291, 'left', false, 3000).status).toBe('ok');
});

it('les planches d’une autre salle restent sur les collisions à tuiles', () => {
  expect(loadMap('linux_lab').furniture).toBeUndefined();
});
