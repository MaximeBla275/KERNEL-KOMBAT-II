import express from 'express';
import { mkdtempSync, readFileSync, rmSync, renameSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { expect, it } from 'vitest';
import { MASTERS, HUNT_CREATURES } from '../src/shared/world/grades';
import { FOOD, applyFood, foodTile, nearFood, resalePrice, startFood } from '../src/shared/world/food';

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

it('reprend les objets à un prix inférieur au prix d’achat et interdit de vendre une pile vide', () => {
  const shop = { kind: 'comptoir', id: 'cafe-comptoir', x: 208, y: 720 } as const;
  const pickup = { kind: 'ramassage', id: 'parc-pomme', x: 0, y: 0, item: 'pomme' } as const;
  const state = { credits: 7, items: { ramen: 1 }, claimed: [pickup.id] };
  const sale = { kind: 'vendre', item: 'ramen', point: shop.id } as const;
  for (const id of Object.keys(FOOD) as (keyof typeof FOOD)[]) {
    expect(resalePrice(id)).toBeGreaterThan(0);
    expect(resalePrice(id)).toBeLessThan(FOOD[id].price);
  }
  expect(applyFood(startFood(), shop, sale)).toMatch(/pas cet objet/);
  expect(applyFood(state, pickup, { ...sale, point: pickup.id })).toMatch(/comptoir/);
  expect(applyFood(state, shop, sale)).toEqual({ credits: 11, items: {}, claimed: [pickup.id] });
  expect(state.items.ramen).toBe(1);
});

it('relie les produits à l’atlas transparent 8×6 du jeu', () => {
  const png = readFileSync('public/assets/sprites/root-cafe-food.png');
  expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([512, 384, 6]);
  const cells = Object.keys(FOOD).map(id => foodTile(id as keyof typeof FOOD));
  expect(new Set(cells.map(c => c.join(':'))).size).toBe(cells.length);
  expect(foodTile('pomme')).toEqual([2, 5]);
});

// Ce parcours couvre aussi les cinq grades, sur plusieurs centaines de requêtes HTTP locales et écritures disque.
it('relie achats, cueillette et combat de route, sans doubler les crédits', { timeout: 20_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kk-food-api-'));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = 'test-local-food';
  const users = await import('../server/store/users.ts');
  const { getWorld } = await import('../server/world/world.ts');
  const { registerAuthRoutes } = await import('../server/http/auth.ts');
  const { registerFoodRoutes } = await import('../server/http/food.ts');
  const { registerHuntRoutes } = await import('../server/http/hunt.ts');
  let clock = 1_000_000;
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
  expect(ids).toHaveLength(21);
  expect(new Set(ids).size).toBe(ids.length);
  for (const room of ['route_nord', 'route_est', 'route_sud', 'route_ouest'] as const) {
    expect(world.mapOf(room).food?.filter(f => f.kind === 'monstre')).toHaveLength(2);
  }

  const app = express(); app.use(express.json()); registerAuthRoutes(app); registerFoodRoutes(app); registerHuntRoutes(app, () => clock, () => 0);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/food`;
  const call = (token?: string, action?: unknown) => fetch(base, {
    method: action ? 'POST' : 'GET', body: action ? JSON.stringify(action) : undefined,
    headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}), 'Content-Type': 'application/json' },
  });
  const hunt = (action: object, token = a) => fetch(base.replace('/food', '/hunt'), {
    method: 'POST', body: JSON.stringify(action),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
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
    const enemy = world.mapOf('park').food!.find(f => f.kind === 'monstre')!;
    const start = { kind: 'start', point: enemy.id };
    Object.assign(p, { x: 900, y: 272 });
    expect((await hunt(start)).status).toBe(409); // joueur trop loin
    Object.assign(p, { x: enemy.x, y: enemy.y });
    expect((await hunt({ ...start, reward: 999 })).status).toBe(400);
    expect((await hunt(start, b)).status).toBe(409);
    let fight = await (await hunt(start)).json();
    expect(fight.battle.p2.name).toBe('Fantôme BSOD');
    const battle = fight.battle.battleId;
    expect((await hunt({ kind: 'poll', battle }, b)).status).toBe(409);
    const commands = ['ls -la', 'df -h', 'pwd', 'ps aux', 'ls -l', 'cat /etc/os-release'];
    for (let i=0; i<20; i++){
      const text = commands[i % commands.length];
      clock = Math.max(clock + 450, (fight.battle.p1.overheatUntil ?? 0) + 10);
      fight = await (await hunt({ kind: 'exec', battle, text })).json();
      if (fight.battle.phase !== 'FIGHT') break;
    }
    expect(fight.battle.p2.hp).toBe(0);
    clock += 3000;
    const paid = await Promise.all([hunt({ kind: 'poll', battle }), hunt({ kind: 'poll', battle })]);
    expect(await paid[0].json()).toMatchObject({ outcome: 'won', reward: 6, inventory: { credits: 14 } });
    expect(await paid[1].json()).toMatchObject({ outcome: 'won', inventory: { credits: 14 } });
    expect((await hunt(start)).status).toBe(409);
    Object.assign(p, { roomId: 'central_hall', x: place.x, y: place.y });
    expect((await call(a, buy)).status).toBe(200); // le même solde paie le ramen
    users.initUsers();
    expect(await (await call(a)).json()).toEqual({ credits: 5, items: { ramen: 3 }, claimed: ['parc-pomme'], hp: 43 });
    expect(await (await call(b)).json()).toEqual(startFood());
    Object.assign(p, { roomId: 'park', x: enemy.x, y: enemy.y });
    clock += 60_001;
    const retry = await (await hunt(start)).json();
    expect(retry.battle.battleId).not.toBe(battle);
    // la bannière de début de manche s'efface après 1,5 s, comme en duel
    const banner = async () => (await (await hunt({ kind: 'poll', battle: retry.battle.battleId })).json()).battle.banner;
    clock += 1499;
    expect(await banner()).toMatch(/^ROUND 1/);
    clock += 1;
    expect(await banner()).toBeNull();
    await hunt({ kind: 'leave', battle: retry.battle.battleId });
    expect((await hunt({ kind: 'poll', battle: retry.battle.battleId })).status).toBe(409);
    expect((await call(a, { kind: 'accepter-livraison', point: place.id })).status).toBe(400);
    expect((await (await call(a)).json()).credits).toBe(5);
    const timed = await (await hunt(start)).json();
    clock += 320;
    await hunt({ kind: 'exec', battle: timed.battle.battleId, text: 'ls -la' });
    clock += 45_001;
    await hunt({ kind: 'poll', battle: timed.battle.battleId });
    clock += 3000;
    expect(await (await hunt({ kind: 'poll', battle: timed.battle.battleId })).json())
      .toMatchObject({ outcome: 'lost', reward: 0, inventory: { credits: 5 }, progress: { completed: 0, kills: { 'fantome-bsod': 1 } } });
    const grade = () => fetch(base.replace('/food', '/hunt'), { headers: { Authorization: 'Bearer ' + a } });
    expect(await (await grade()).json()).toMatchObject({ completed: 0, kills: { 'fantome-bsod': 1 } });
    const first = world.mapOf('temple_linux').food!.find(f => f.id === 'master-linux')!;
    const second = world.mapOf('temple_windows').food!.find(f => f.id === 'master-windows')!;
    Object.assign(p, { roomId: 'temple_linux', x: first.x, y: first.y });
    expect((await hunt({ kind: 'start', point: first.id })).status).toBe(409); // quête incomplète
    Object.assign(p, { roomId: 'temple_windows', x: second.x, y: second.y });
    expect((await hunt({ kind: 'start', point: second.id })).status).toBe(409); // ordre imposé
    // Le parcours des cinq grades teste la progression, avec une réserve de soins
    // de recette : le nouveau système de vie ne doit pas fausser les soldes attendus.
    const stocked = users.getUsers().find(u => u.id === 'a')!;
    stocked.food = { ...stocked.food!, items: { ramen: 99 } };
    expect(users.saveUsersToDisk()).toBe(true);
    async function win(point: string) {
      while (((await (await call(a)).json()).hp ?? 52) < 52) {
        expect((await call(a, {kind:'consommer',item:'ramen'})).status).toBe(200);
      }
      let state = await (await hunt({ kind: 'start', point })).json();
      const battle = state.battle.battleId;
      for (let i=0; i<20; i++){
        clock = Math.max(clock + 450, (state.battle.p1.overheatUntil ?? 0) + 10);
        state = await (await hunt({ kind: 'exec', battle, text: commands[i % commands.length] })).json();
        if (state.battle.phase !== 'FIGHT') break;
      }
      expect(state.battle.p2.hp).toBe(0);
      clock += 3000;
      const result = await (await hunt({ kind: 'poll', battle })).json();
      expect(result.outcome).toBe('won');
      return { battle, result };
    }
    clock += 60_001;
    Object.assign(p, { roomId: 'park', x: enemy.x, y: enemy.y });
    await win(enemy.id);
    expect(await (await grade()).json()).toMatchObject({ completed: 0, kills: { 'fantome-bsod': 2 } });
    Object.assign(p, { roomId: 'temple_linux', x: first.x, y: first.y });
    const mastery = await win(first.id);
    expect(mastery.result).toMatchObject({ reward: 10, inventory: { credits: 21 }, progress: { completed: 1, kills: { 'fantome-bsod': 0, 'golem-rouille': 0 } } });
    expect(await (await hunt({ kind: 'poll', battle: mastery.battle })).json()).toMatchObject({ inventory: { credits: 21 }, progress: { completed: 1 } });
    expect((await hunt({ kind: 'start', point: first.id })).status).toBe(409); // aucun grade doublé
    users.initUsers();
    expect(await (await grade()).json()).toMatchObject({ completed: 1 });
    Object.assign(p, { roomId: 'temple_windows', x: second.x, y: second.y });
    expect(await (await hunt({ kind: 'start', point: second.id })).json()).toMatchObject({ error: expect.stringContaining('Quête à terminer') });
    const golem = world.mapOf('parvis').food!.find(f => f.kind === 'monstre' && f.monster === 'golem-rouille')!;
    const rooms = ['temple_windows', 'cathedrale_linux', 'cathedrale_windows', 'sanctuaire'] as const;
    for (const [i, roomId] of rooms.entries()) {
      const master = MASTERS[i + 1];
      for (const creature of HUNT_CREATURES) {
        const mob = creature === 'fantome-bsod' ? enemy : golem;
        const mobRoom = creature === 'fantome-bsod' ? 'park' : 'parvis';
        for (let j = 0; j < master.required[creature]; j++) {
          clock += 60_001;
          Object.assign(p, { roomId: mobRoom, x: mob.x, y: mob.y });
          await win(mob.id);
        }
      }
      const target = world.mapOf(roomId).food!.find(f => f.id === master.id)!;
      Object.assign(p, { roomId, x: target.x, y: target.y });
      const result = await win(target.id);
      expect(result.result.progress).toEqual({ completed: i + 2, kills: { 'fantome-bsod': 0, 'golem-rouille': 0 } });
      expect((await hunt({ kind: 'start', point: target.id })).status).toBe(409);
      users.initUsers();
      expect(await (await grade()).json()).toMatchObject({ completed: i + 2 });
    }
    expect(await (await grade()).json()).toEqual({ completed: 5, kills: { 'fantome-bsod': 0, 'golem-rouille': 0 } });
    // Vie et réglages persistés, même après relecture du fichier des comptes.
    const current = users.getUsers().find(u => u.id === 'a')!;
    current.food = { ...current.food!, hp: 12, items: { ramen: 1 } };
    expect(users.saveUsersToDisk()).toBe(true);
    clock += 60_001;
    Object.assign(p, { roomId:'park', x:enemy.x, y:enemy.y });
    const injured = await (await hunt(start)).json();
    expect(injured.battle.p1.hp).toBe(12);
    expect((await call(a, {kind:'consommer',item:'ramen'})).status).toBe(409);
    await hunt({kind:'leave',battle:injured.battle.battleId});
    const healed = await Promise.all([call(a,{kind:'consommer',item:'ramen'}),call(a,{kind:'consommer',item:'ramen'})]);
    expect(healed.map(r=>r.status).sort()).toEqual([200,409]);
    const { DEFAULT_SETTINGS } = await import('../src/data/fightersAndStages');
    const preferences = { settings: {...DEFAULT_SETTINGS,musicVolume:0.23}, audioEnabled:false };
    const put = await fetch(base.replace('/food','/account/settings'),{method:'PUT',headers:{Authorization:'Bearer '+a,'Content-Type':'application/json'},body:JSON.stringify(preferences)});
    expect(put.status).toBe(200);
    users.initUsers();
    expect(await (await call(a)).json()).toMatchObject({hp:40,items:{}});
    const me = await fetch(base.replace('/food','/auth/me'),{headers:{Authorization:'Bearer '+a}});
    expect(await me.json()).toMatchObject({user:{accountSettings:preferences}});
    expect(users.toPublicProfile(users.getUsers().find(u=>u.id==='a')!)).not.toHaveProperty('accountSettings');
  } finally {
    server.closeAllConnections();
    await new Promise<void>(resolve => server.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
  }
});
