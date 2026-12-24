import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const previous = { data: process.env.DATA_DIR, secret: process.env.SESSION_SECRET };
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk2-accounts-'));
process.env.DATA_DIR = dataDir;
process.env.SESSION_SECRET = 'local-test-session-secret';
const { registerAuthRoutes } = await import('../server/http/auth.ts');
const { initUsers, getUsers } = await import('../server/store/users.ts');
const accounts = path.join(dataDir, 'users.json');
let server: http.Server;
let base: string;

async function start() {
  initUsers();
  const app = express();
  app.use(express.json());
  registerAuthRoutes(app);
  server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = 'http://127.0.0.1:' + (server.address() as { port: number }).port;
}

async function stop() {
  if (server?.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
}

async function json(url: string, method: string, body?: unknown, token?: string) {
  return fetch(base + url, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const player = { username: 'CompteRecette', password: 'mot-de-passe-de-test', avatarId: 'tux', title: 'Recette', rulesAccepted: true };

beforeAll(start);
afterAll(async () => {
  await stop();
  fs.rmSync(dataDir, { recursive: true, force: true });
  for (const [k,v] of [['DATA_DIR', previous.data], ['SESSION_SECRET', previous.secret]] as const) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

it('inscrit sur disque, refuse si le disque échoue, et reprend le profil après redémarrage', async () => {
  const errLog = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const failRename = () => vi.spyOn(fs, 'renameSync').mockImplementationOnce(() => {
      throw Object.assign(new Error('Échec simulé du stockage'), { code: 'ENOSPC' });
    });
    let rename = failRename();
    try {
      expect((await json('/api/auth/register', 'POST', player)).status).toBe(503);
    } finally { rename.mockRestore(); }
    expect(getUsers()).toHaveLength(0);
    expect(fs.readdirSync(dataDir)).toEqual([]);
    expect((await json('/api/auth/login', 'POST', player)).status).toBe(401);

    const created = await json('/api/auth/register', 'POST', player);
    expect(created.status).toBe(201);
    const { user, token } = await created.json();
    const guided = { cardId: 'atelier:macos-version', intent: 'example' };
    expect((await json('/api/commande-dex/expliquer', 'POST', guided)).status).toBe(401);
    expect((await json('/api/commande-dex/expliquer', 'POST', { ...guided, raw: 'texte non accepté' }, token)).status).toBe(400);
    const localGuide = await json('/api/commande-dex/expliquer', 'POST', guided, token);
    expect(localGuide.status).toBe(200);
    expect(await localGuide.json()).toMatchObject({ generated: false, text: expect.stringContaining('sw_vers -productVersion') });
    expect(user.avatarId).toBe('tux');
    expect(user.trainingSystems).toEqual([]);
    expect(user).not.toHaveProperty('passwordHash');
    const before = fs.readFileSync(accounts, 'utf8');
    expect(before).not.toContain(player.password);

    rename = failRename();
    try {
      expect((await json('/api/profile', 'PATCH', { avatarId: 'clippy' }, token)).status).toBe(503);
    } finally { rename.mockRestore(); }
    expect((await (await json('/api/auth/me', 'GET', undefined, token)).json()).user.avatarId).toBe('tux');
    expect(fs.readFileSync(accounts, 'utf8')).toBe(before);
    expect(fs.readdirSync(dataDir)).toEqual(['users.json']);
    expect((await json('/api/profile', 'PATCH', { avatarId: 'arch', trainingSystems: ['omarchy', 'macos', 'macos'] }, token)).status).toBe(200);
    expect((await json('/api/profile', 'PATCH', { trainingSystems: ['inconnu'] }, token)).status).toBe(400);

    await stop();
    getUsers().length = 0;
    await start();
    expect((await json('/api/auth/login', 'POST', { ...player, password: 'faux-mot-de-passe' })).status).toBe(401);
    const login = await json('/api/auth/login', 'POST', player);
    expect(login.status).toBe(200);
    expect((await login.json()).user).toMatchObject({ id: user.id, avatarId: 'arch', title: 'Recette', trainingSystems: ['macos', 'omarchy'] });
    expect((await json('/api/auth/me', 'GET', undefined, token)).status).toBe(200);
  } finally { errLog.mockRestore(); }
});

it.each(['{JSON cassé', '{}', '[{}]'])('ne démarre pas avec une base illisible sans modifier le fichier : %s', (bad) => {
  const previous = fs.existsSync(accounts) ? fs.readFileSync(accounts) : null;
  const cached = getUsers().length;
  try {
    fs.writeFileSync(accounts, bad);
    expect(() => initUsers()).toThrow('démarrage arrêté');
    expect(fs.readFileSync(accounts, 'utf8')).toBe(bad);
    expect(getUsers()).toHaveLength(cached);
  } finally {
    if (previous) fs.writeFileSync(accounts, previous);
    else fs.unlinkSync(accounts);
  }
});
