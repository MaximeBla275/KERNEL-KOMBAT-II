import express from 'express';
import { mkdtempSync, readFileSync, rmSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { FOOD, applyFood, foodTile, nearFood, startFood } from '../src/shared/world/food';

it('calcule le prix côté serveur, sans modifier l’état initial', () => {
  const before = startFood();
  const shop = { kind: 'comptoir', id: 'cafe-comptoir', x: 208, y: 720 } as const;
  expect(nearFood({ x: 208, y: 780 }, shop)).toBe(true);
  expect(nearFood({ x: 208, y: 810 }, shop)).toBe(false);
  expect(applyFood(before, shop, { kind: 'acheter', item: 'cafe', point: shop.id }))
    .toEqual({ credits: 21, items: { cafe: 1 }, claimed: [] });
  expect(before).toEqual(startFood());
  expect(applyFood({ ...before, credits: 0 }, shop, { kind: 'acheter', item: 'cafe', point: shop.id }))
    .toMatch(/Pas assez/);
});

it('relie les produits à l’atlas transparent 8×6 du jeu', () => {
  const png = readFileSync('public/assets/sprites/root-cafe-food.png');
  expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([512, 384, 6]);
  const cells = Object.keys(FOOD).map(id => foodTile(id as keyof typeof FOOD));
  expect(new Set(cells.map(c => c.join(':'))).size).toBe(cells.length);
  expect(foodTile('pomme')).toEqual([2, 5]);
});

it('achète et ramasse dans le même compte, rejette les doubles gains et relit le disque', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kk-food-api-'));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = 'test-local-food';
  const users = await import('../server/store/users.ts');
  const { getWorld } = await import('../server/world/world.ts');
  const { registerFoodRoutes } = await import('../server/http/food.ts');
  const { USERS_FILE } = await import('../server/config.ts');
  users.initUsers();
  for (const id of ['a', 'b']) users.getUsers().push({
    id, username: id, avatarId: 'tux', passwordHash: 'ancien-compte-test', createdAt: 0,
    title: '', bio: '', color: '#fff', preferredShell: 'linux', wins: 3, losses: 0, commandsRun: 6,
  });
  const a = users.signToken('a'), b = users.signToken('b');
  const world = getWorld();
  const p = world.addPlayer({ id: 'a', name: 'a', avatar: 'tux', color: '#fff', title: '' }, 'central_hall', Date.now());
  const place = world.mapOf('central_hall').food![0];
  const pickup = world.mapOf('park').food!.find(f => f.id === 'parc-pomme')!;
  const ids = [...world.maps.values()].flatMap(m => (m.food ?? []).map(f => {
    expect(m.collision[Math.floor(f.y / m.tileH) * m.width + Math.floor(f.x / m.tileW)]).toBe(0);
    return f.id;
  }));
  expect(new Set(ids).size).toBe(6);

  const app = express(); app.use(express.json()); registerFoodRoutes(app);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/food`;
  const call = (token?: string, action?: unknown) => fetch(base, {
    method: action ? 'POST' : 'GET', body: action ? JSON.stringify(action) : undefined,
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' },
  });
  const buy = { kind: 'acheter', point: place.id, item: 'ramen' };
  const take = { kind: 'ramasser', point: pickup.id };
  try {
    expect((await call()).status).toBe(401);
    expect(await (await call(a)).json()).toEqual(startFood());
    expect((await call(a, buy)).status).toBe(409);
    Object.assign(p, { x: place.x, y: place.y });
    expect((await call(a, { ...buy, price: 0 })).status).toBe(400);
    expect((await call(a, { ...buy, item: 'constructor' })).status).toBe(400);
    expect((await call(a, take)).status).toBe(409);
    expect((await call(a, buy)).status).toBe(200);
    expect((await call(a, buy)).status).toBe(200);
    expect((await call(a, buy)).status).toBe(409);

    // Refus du disque : le cache et le solde restent inchangés.
    renameSync(dir, dir + '-backup');
    writeFileSync(dir, 'bloque le répertoire');
    try {
      expect((await call(a, { ...buy, item: 'eau' })).status).toBe(503);
      expect(await (await call(a)).json()).toEqual({ credits: 7, items: { ramen: 2 }, claimed: [] });
    } finally { rmSync(dir); renameSync(dir + '-backup', dir); }
    Object.assign(p, { roomId: 'park', x: pickup.x, y: pickup.y });
    const results = await Promise.all([call(a, take), call(a, take)]);
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    expect(await (await call(b)).json()).toEqual(startFood());
    expect(JSON.parse(readFileSync(USERS_FILE, 'utf8'))[0].wins).toBe(3);
    users.initUsers();
    expect(await (await call(a)).json()).toEqual({ credits: 7, items: { ramen: 2, pomme: 1 }, claimed: ['parc-pomme'] });
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
  }
});
