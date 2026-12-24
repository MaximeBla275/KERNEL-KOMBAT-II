// /api/health doit voir les joueurs du monde v2 et leurs duels, pas seulement le salon v1.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk2-live-'));
process.env.DATA_DIR = dataDir;
process.env.SESSION_SECRET = 'test-secret-live';

import express from 'express';
import WebSocket from 'ws';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const { getUsers, initUsers, signToken } = await import('../server/store/users.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { resetWorldStateForTests } = await import('../server/net/worldWs.ts');
const { registerHealthRoute } = await import('../server/http/health.ts');
const { readLiveState } = await import('../server/net/live.ts');
const { getWorld } = await import('../server/world/world.ts');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol/version.ts');

let server: http.Server;
let base: string;
const sockets: WebSocket[] = [];

beforeAll(async () => {
  initUsers();
  resetWorldStateForTests({ countdownMs: 50 });
  const app = express();
  registerHealthRoute(app, readLiveState);
  server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = '127.0.0.1:' + (server.address() as { port: number }).port;
});
afterAll(async () => {
  for (const ws of sockets) ws.terminate();
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

const health = async () => (await fetch(`http://${base}/api/health`)).json();

async function connect(n: number, first: (token: string) => unknown, ready: string) {
  const id = `usr_${String(n).padStart(16, '0')}`;
  if (!getUsers().some((u) => u.id === id)) {
    getUsers().push({ id, username: `Joueur${n}`, passwordHash: 'x:y', avatarId: 'linus', title: '', bio: '', color: '#fff',
      preferredShell: 'linux', wins: 0, losses: 0, commandsRun: 0, createdAt: 0 });
  }
  const ws = new WebSocket(`ws://${base}/ws`);
  sockets.push(ws);
  await new Promise<void>((resolve, reject) => {
    ws.on('error', reject);
    ws.on('open', () => ws.send(JSON.stringify(first(signToken(id)))));
    ws.on('message', (raw) => { const m = JSON.parse(String(raw)); if ((m.t ?? m.event) === ready) resolve(); });
  });
  return { id, ws, send: (t: string, d: unknown) => ws.send(JSON.stringify({ t, d })) };
}
const v2 = (n: number) => connect(n, (token) => ({ t: 'hello', d: { token, protocol: PROTOCOL_VERSION, resume: false } }), 'welcome');
const v1 = (n: number) => connect(n, (token) => ({ event: 'auth', data: { token } }), 'auth:ok');

it('compte chaque joueur une fois, signale le duel et redescend au départ', async () => {
  expect(await health()).toMatchObject({ onlinePlayers: 0, matchActive: false });
  const a = await v2(1);
  const b = await v2(2);
  expect(await health()).toMatchObject({ onlinePlayers: 2, matchActive: false });
  await v1(1); // même compte dans l'ancien salon
  await v1(3);
  expect(await health()).toMatchObject({ onlinePlayers: 3, matchActive: false });

  const world = getWorld();
  const table = world.maps.get('central_hall')!.tables[0];
  for (const [player, side] of [[a, 1], [b, 2]] as const) {
    const seat = table.seats.find((s) => s.side === side)!;
    Object.assign(world.getPlayer(player.id)!, { x: seat.x, y: seat.y });
    player.send('table:sit', { tableId: table.tableId, side });
  }
  await vi.waitFor(async () => expect(await health()).toMatchObject({ matchActive: true }), { timeout: 3000 });

  b.ws.close();
  await vi.waitFor(async () => expect(await health()).toMatchObject({ onlinePlayers: 2 }), { timeout: 3000 });
});
