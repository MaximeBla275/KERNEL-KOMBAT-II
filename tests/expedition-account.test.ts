import { mkdtempSync, renameSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { expect, it } from 'vitest';
import { adventureSaveSchema, DEFAULT_ADVENTURE_SAVE, resumeAdventure } from '../src/shared/adventure';
import { RPG_RECOVERY_HP } from '../src/shared/world/food';

it('reprend les dégâts ou récupère après un K.O. sans rendre tous les PV', () => {
  expect(resumeAdventure({ ...DEFAULT_ADVENTURE_SAVE, hp: 19 }).hp).toBe(19);
  expect(resumeAdventure({ ...DEFAULT_ADVENTURE_SAVE, hp: 0 }).hp).toBe(RPG_RECOVERY_HP);
  for (const extra of [{ hp: 53 }, { x: 990 }, { mapId: 'constructor' }, { credits: 500 }, { defeated: ['trainer:arch', 'trainer:arch'] }]) {
    expect(adventureSaveSchema.safeParse({ ...DEFAULT_ADVENTURE_SAVE, ...extra }).success).toBe(false);
  }
});

it('sauve dans le compte et refuse un conflit ou une écriture disque ratée', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kk-expedition-'));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = 'expedition-test-only';
  const users = await import('../server/store/users.ts');
  const { USERS_FILE } = await import('../server/config.ts');
  const { registerExpeditionRoutes } = await import('../server/http/expedition.ts');
  users.initUsers();
  for (const id of ['a', 'b']) users.getUsers().push({
    id, username: id, avatarId: 'tux', passwordHash: 'test', createdAt: 0,
    title: '', bio: '', color: '#fff', preferredShell: 'linux', wins: 3, losses: 0, commandsRun: 6,
  });
  const a = users.signToken('a'), b = users.signToken('b');
  const app = express(); app.use(express.json()); registerExpeditionRoutes(app);
  const srv = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => srv.once('listening', resolve));
  const url = 'http://127.0.0.1:' + (srv.address() as AddressInfo).port + '/api/account/expedition';
  const get = (token?: string) => fetch(url, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  const put = (token: string, revision: number, save: unknown) => fetch(url, { method: 'PUT',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ revision, save }) });
  try {
    expect((await get()).status).toBe(401);
    expect(await (await get(a)).json()).toEqual({ revision: 0, save: null });
    const save = { ...DEFAULT_ADVENTURE_SAVE, hp: 19, mapId: 'aventure_parc', x: 144, y: 272, battlesWon: 2, defeated: ['trainer:arch'] };
    expect((await put(a, 0, { ...save, credits: 500 })).status).toBe(400);
    expect(await (await put(a, 0, save)).json()).toEqual({ revision: 1, save });
    expect(await (await put(a, 0, save)).json()).toEqual({ revision: 1, save });
    expect((await put(a, 0, { ...save, hp: 17 })).status).toBe(409);
    expect(await (await get(b)).json()).toEqual({ revision: 0, save: null });
    renameSync(USERS_FILE, USERS_FILE + '.bak');
    mkdirSync(USERS_FILE);
    expect((await put(a, 1, { ...save, hp: 15 })).status).toBe(503);
    expect(await (await get(a)).json()).toEqual({ revision: 1, save });
    rmSync(USERS_FILE, { recursive: true });
    renameSync(USERS_FILE + '.bak', USERS_FILE);
    users.initUsers();
    expect(await (await get(a)).json()).toEqual({ revision: 1, save });
    expect(users.getUsers().find(u => u.id === 'a')).toMatchObject({ wins: 3, commandsRun: 6 });
  } finally {
    await new Promise<void>(resolve => srv.close(() => resolve()));
    rmSync(dir, { recursive: true, force: true });
    delete process.env.DATA_DIR;
    delete process.env.SESSION_SECRET;
  }
});
