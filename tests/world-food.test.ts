import express from 'express';
import { mkdtempSync, readFileSync, rmSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { DELIVERY_PICKUP, DELIVERY_REWARD, FOOD, applyFood, deliveryStage, foodTile, nearFood, resalePrice, startFood, type FoodInventory } from '../src/shared/world/food';

it('calcule le prix côté serveur, sans modifier l’état initial', () => {
  const before = startFood();
  const shop = { kind: 'comptoir', id: 'cafe-comptoir', x: 208, y: 720 } as const;
  expect(nearFood({ x: 208, y: 780 }, shop)).toBe(true);
  expect(nearFood({ x: 208, y: 810 }, shop)).toBe(false);
  expect(applyFood(before, shop, { kind: 'acheter', item: 'cafe', point: shop.id }, 0))
    .toEqual({ credits: 21, items: { cafe: 1 }, claimed: [] });
  expect(before).toEqual(startFood());
  expect(applyFood({ ...before, credits: 0 }, shop, { kind: 'acheter', item: 'cafe', point: shop.id }, 0))
    .toMatch(/Pas assez/);
});

it('reprend les objets à un prix inférieur au prix d’achat et interdit de vendre une pile vide', () => {
  const shop = { kind: 'comptoir', id: 'cafe-comptoir', x: 208, y: 720 } as const;
  const pickup = { kind: 'ramassage', id: 'parc-pomme', x: 0, y: 0, item: 'pomme' } as const;
  const state = { credits: 7, items: { ramen: 1 }, claimed: [pickup.id] };
  const sale = { kind: 'vendre', item: 'ramen', point: shop.id } as const;
  for (const id of Object.keys(FOOD) as (keyof typeof FOOD)[]) {
    expect(resalePrice(id)).toBeGreaterThan(0);
    expect(resalePrice(id)).toBeLessThan(FOOD[id].price);
  }
  expect(applyFood(startFood(), shop, sale, 0)).toMatch(/pas cet objet/);
  expect(applyFood(state, pickup, { ...sale, point: pickup.id }, 0)).toMatch(/comptoir/);
  expect(applyFood(state, shop, sale, 0)).toEqual({ credits: 11, items: {}, claimed: [pickup.id] });
  expect(state.items.ramen).toBe(1);
});

it('réinitialise la livraison au jour UTC suivant, sans perdre les crédits ni le sac', () => {
  const t = Date.UTC(2026, 11, 18);
  const c = { kind: 'comptoir', id: 'cafe-comptoir', x: 208, y: 720 } as const;
  const parcel = { kind: 'colis', id: DELIVERY_PICKUP, x: 640, y: 208 } as const;
  const doAction = (s: FoodInventory, kind: 'accepter-livraison' | 'prendre-colis' | 'rendre-colis', now = t) =>
    applyFood(s, kind === 'prendre-colis' ? parcel : c, { kind, point: kind === 'prendre-colis' ? parcel.id : c.id }, now);
  const started = doAction(startFood(), 'accepter-livraison') as FoodInventory;
  expect(deliveryStage(started, t)).toBe('cherche');
  expect(doAction(started, 'rendre-colis')).toMatch(/pas disponible/);
  const carried = doAction(started, 'prendre-colis') as FoodInventory;
  const delivered = doAction(carried, 'rendre-colis') as FoodInventory;
  expect(delivered.credits).toBe(25 + DELIVERY_REWARD);
  expect(delivered.items).toEqual({});
  expect(doAction(delivered, 'rendre-colis')).toMatch(/pas disponible/);
  expect(deliveryStage(delivered, t + 86_399_999)).toBe('terminee');
  expect(doAction(carried, 'rendre-colis', t + 86_400_000)).toMatch(/pas disponible/);
  const next = doAction(delivered, 'accepter-livraison', t + 86_400_000) as FoodInventory;
  expect(next.credits).toBe(delivered.credits);
  expect(deliveryStage(next, t + 86_400_000)).toBe('cherche');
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
  expect(new Set(ids).size).toBe(7);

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
    const sell = { kind: 'vendre', item: 'pomme', point: place.id };
    expect((await call(a, sell)).status).toBe(409);
    Object.assign(p, { roomId: 'central_hall', x: place.x, y: place.y });
    expect((await call(a, { ...sell, price: 999 })).status).toBe(400);
    renameSync(dir, dir + '-backup');
    writeFileSync(dir, 'bloque le répertoire');
    try {
      expect((await call(a, sell)).status).toBe(503);
      expect(await (await call(a)).json()).toEqual({ credits: 7, items: { ramen: 2, pomme: 1 }, claimed: ['parc-pomme'] });
    } finally { rmSync(dir); renameSync(dir + '-backup', dir); }
    const sales = await Promise.all([call(a, sell), call(a, sell)]);
    expect(sales.map(r => r.status).sort()).toEqual([200, 409]);
    Object.assign(p, { roomId: 'park', x: pickup.x, y: pickup.y });
    expect((await call(a, take)).status).toBe(409);
    expect(await (await call(b)).json()).toEqual(startFood());
    expect(JSON.parse(readFileSync(USERS_FILE, 'utf8'))[0].wins).toBe(3);
    users.initUsers();
    expect(await (await call(a)).json()).toEqual({ credits: 8, items: { ramen: 2 }, claimed: ['parc-pomme'] });
    const parcel = world.mapOf('park').food!.find(f => f.id === DELIVERY_PICKUP)!;
    const accept = { kind: 'accepter-livraison', point: place.id };
    const collect = { kind: 'prendre-colis', point: parcel.id };
    const deliver = { kind: 'rendre-colis', point: place.id };
    Object.assign(p, { roomId: 'park', x: parcel.x, y: parcel.y });
    expect((await call(a, collect)).status).toBe(409);
    Object.assign(p, { roomId: 'central_hall', x: place.x, y: place.y });
    expect((await call(a, accept)).status).toBe(200);
    expect((await call(a, deliver)).status).toBe(409);
    Object.assign(p, { roomId: 'park', x: pickup.x + 120, y: pickup.y });
    expect((await call(a, collect)).status).toBe(409);
    Object.assign(p, { x: parcel.x, y: parcel.y });
    expect((await call(a, collect)).status).toBe(200);
    expect((await call(a, collect)).status).toBe(409);
    users.initUsers();
    expect(deliveryStage(await (await call(a)).json(), Date.now())).toBe('rapporte');
    Object.assign(p, { roomId: 'central_hall', x: place.x, y: place.y });
    expect((await call(a, { ...deliver, credits: 500 })).status).toBe(400);
    const paid = await Promise.all([call(a, deliver), call(a, deliver)]);
    expect(paid.map(r => r.status).sort()).toEqual([200, 409]);
    users.initUsers();
    const after = await (await call(a)).json();
    expect(deliveryStage(after, Date.now())).toBe('terminee');
    expect(after.credits).toBe(8 + DELIVERY_REWARD);
    expect(after.items).toEqual({ ramen: 2 });
    expect(await (await call(b)).json()).toEqual(startFood());
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
  }
});
