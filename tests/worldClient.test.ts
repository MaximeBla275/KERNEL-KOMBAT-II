// Test d'intégration du client monde v2 (src/client/net/socket.ts) contre le vrai serveur :
// 2 clients WorldSocket, hello, snapshot, déplacement (delta), porte, déconnexion.
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import http from 'http';

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'kk2-e2e3-'));
process.env.SESSION_SECRET = 'test-secret-e2e3';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import crypto from 'crypto';

const { initUsers, getUsers, signToken, hashPassword } = await import('../server/store/users.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { resetWorldStateForTests } = await import('../server/net/worldWs.ts');
const { getWorld } = await import('../server/world/world.ts');
const { WorldSocket, worldCloseMessage } = await import('../src/client/net/socket.ts');

let server: http.Server;
let port: number;
const dataDir = process.env.DATA_DIR;

function makeUser(username: string) {
  const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
  getUsers().push({
    id, username, passwordHash: hashPassword('motdepasse8'), avatarId: 'tux', title: 't', bio: '',
    color: '#fff', preferredShell: 'linux', wins: 0, losses: 0, commandsRun: 0, createdAt: Date.now(),
  });
  return { id, token: signToken(id) };
}

function wait(ms: number) { return new Promise((r) => setTimeout(r, ms)); }
async function waitFor(predicate: () => boolean) {
  const deadline = Date.now() + 10000;
  while (!predicate() && Date.now() < deadline) await wait(40);
  expect(predicate()).toBe(true);
}

beforeAll(async () => {
  initUsers();
  resetWorldStateForTests();
  const app = express();
  app.use(express.json());
  server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()));
  port = (server.address() as { port: number }).port;
}, 30000);

afterAll(async () => {
  // ferme les connexions encore ouvertes (sinon server.close() attend indéfiniment)
  (server as unknown as { closeAllConnections?: () => void }).closeAllConnections?.();
  await new Promise((r) => server.close(r));
  rmSync(dataDir, { recursive: true, force: true });
}, 30000);

describe('client WorldSocket vs serveur D4', () => {
  it('ne retente pas une session remplacée, invalide ou incompatible', () => {
    for (const code of [4000, 4001, 4002, 4003]) expect(worldCloseMessage(code)).toBeTruthy();
    for (const code of [1006, 1011, 1012, 4029]) expect(worldCloseMessage(code)).toBeNull();
  });

  it('remplacement du même compte : reçoit uniquement le vrai code 4003, le nouvel onglet reste connecté', async () => {
    const user = makeUser('Onglets');
    const codes: number[] = [];
    const url = `ws://127.0.0.1:${port}/ws`;
    const A = new WorldSocket(url, user.token, { onClose: code => codes.push(code) });
    const B = new WorldSocket(url, user.token, {});
    try {
      A.connect();
      await waitFor(() => A.userId === user.id);
      B.connect();
      await waitFor(() => codes.length > 0 && B.userId === user.id);
      expect(codes).toEqual([4003]);
      expect(worldCloseMessage(codes[0])).toMatch(/autre onglet/);
      expect(getWorld().getPlayer(user.id)).not.toBeNull();
    } finally { A.close(); B.close(); }
  }, 15000);

  it('jeton refusé : reçoit un seul code définitif 4001', async () => {
    const codes: number[] = [];
    const A = new WorldSocket(`ws://127.0.0.1:${port}/ws`, 'invalid-token-test', { onClose: code => codes.push(code) });
    try {
      A.connect();
      await waitFor(() => codes.length > 0);
      expect(codes).toEqual([4001]);
      expect(worldCloseMessage(codes[0])).toMatch(/Session invalide/);
    } finally { A.close(); }
  }, 15000);

  it('hello -> welcome+snapshot, move -> delta chez l’autre, porte, leave à la déconnexion', async () => {
    const uA = makeUser('MondeA');
    const uB = makeUser('MondeB');

    const A = new WorldSocket(`ws://127.0.0.1:${port}/ws`, uA.token, {});
    const B = new WorldSocket(`ws://127.0.0.1:${port}/ws`, uB.token, {});
    try {
      A.connect();
      B.connect();
      await waitFor(() => A.players.has(uB.id) && B.players.has(uA.id));
      expect(A.userId).toBe(uA.id);
      expect(B.userId).toBe(uB.id);
      expect(A.roomId).toBe('central_hall');
      // les deux se voient
      expect(A.players.has(uB.id)).toBe(true);
      expect(B.players.has(uA.id)).toBe(true);

      // A bouge (position connue côté serveur, lastMoveAt remis en arrière)
      const world = getWorld();
      const pA = world.getPlayer(uA.id)!;
      pA.lastMoveAt = Date.now() - 2000;
      const x0 = pA.x;
      A.sendMove(x0 + 40, pA.y, 'right', false);
      await waitFor(() => B.players.get(uA.id)?.x === x0 + 40);
      expect(B.players.get(uA.id)?.x).toBe(x0 + 40);

      // A prend la porte -> A dans linux_lab, B reçoit leave
      const door = world.mapOf('central_hall').doors.find((d) => d.doorId === 'central_north')!;
      pA.x = door.rect.x + door.rect.w / 2;
      pA.y = door.rect.y + door.rect.h / 2;
      A.sendDoor('central_north');
      await waitFor(() => A.roomId === 'arena' && !B.players.has(uA.id));
      expect(A.roomId).toBe('arena');
      expect(B.players.has(uA.id)).toBe(false);

      // déconnexion de B -> retiré du monde
      B.close();
      await waitFor(() => world.getPlayer(uB.id) === null);
      expect(world.getPlayer(uB.id)).toBeNull();
    } finally { A.close(); B.close(); }
  }, 45000);
});
