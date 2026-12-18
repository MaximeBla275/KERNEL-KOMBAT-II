// Tests d'intégration D4 : deux vrais clients WebSocket contre le serveur (port éphémère).
// Vérifie : visibilité dans la même salle, deltas, correction (mur/vitesse), porte (un seul
// joueur déplacé), isolation des salles, déconnexion -> room:leave. Pas de chat (DENIED).
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import http from 'http';

// DATA_DIR isolé AVANT d'importer la config du serveur
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'kk2-d4-'));
process.env.SESSION_SECRET = 'test-secret-d4';
process.env.NPC_LLM_ENABLED = 'false';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import { WebSocket } from 'ws';
import crypto from 'crypto';

const { initUsers, getUsers, signToken, hashPassword } = await import('../server/store/users.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { resetWorldStateForTests } = await import('../server/net/worldWs.ts');
const { World } = await import('../server/world/world.ts');
const { loadAllMaps } = await import('../server/world/mapData.ts');
const { getWorld } = await import('../server/world/world.ts');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol/version.ts');
const { isBlockedPx } = await import('../server/world/mapData.ts');

let server: http.Server;
let port: number;
const dataDir = process.env.DATA_DIR;

function makeUser(username: string) {
  const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
  getUsers().push({
    id,
    username,
    passwordHash: hashPassword('motdepasse8'),
    avatarId: 'linus',
    title: 'Sysadmin',
    bio: '',
    color: '#fff',
    preferredShell: 'linux',
    wins: 0,
    losses: 0,
    commandsRun: 0,
    createdAt: Date.now(),
  });
  return { id, token: signToken(id) };
}

class TestClient {
  ws: WebSocket;
  msgs: Array<{ t: string; d: unknown }> = [];
  constructor(port: number) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.ws.on('message', (d) => {
      try { this.msgs.push(JSON.parse(d.toString())); } catch { /* ignore */ }
    });
  }
  open(): Promise<void> {
    return new Promise((res, rej) => {
      this.ws.once('open', () => res());
      this.ws.once('error', rej);
    });
  }
  send(t: string, d: unknown): void {
    this.ws.send(JSON.stringify({ t, d }));
  }
  hello(token: string): void {
    this.send('hello', { token, protocol: PROTOCOL_VERSION, resume: false });
  }
  async waitFor(pred: (m: { t: string; d: any }) => boolean, timeoutMs = 10000): Promise<{ t: string; d: any }> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const found = this.msgs.find(pred);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 40));
    }
    throw new Error('waitFor timeout. messages reçus: ' + JSON.stringify(this.msgs.map((m) => m.t)));
  }
  close(): void {
    this.ws.close();
  }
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

describe('D4 — monde multi-salles sur /ws (2 vrais clients)', () => {
  it('deux joueurs se voient au Root Café, deltas, porte, isolation, déconnexion', async () => {
    const uA = makeUser('AliceD4');
    const uB = makeUser('BobD4');
    const A = new TestClient(port);
    const B = new TestClient(port);
    await Promise.all([A.open(), B.open()]);
    A.hello(uA.token);
    B.hello(uB.token);

    // welcome + snapshot hall pour les deux
    const wA = await A.waitFor((m) => m.t === 'welcome');
    expect(wA.d.roomId).toBe('central_hall');
    const snapA = await A.waitFor((m) => m.t === 'room:snapshot');
    expect(snapA.d.roomId).toBe('central_hall');
    // B reçoit un room:enter (son arrivée ou celle de A selon la course au hello)
    await B.waitFor((m) => m.t === 'room:enter');
    await B.waitFor((m) => m.t === 'room:snapshot');

    const world = getWorld();
    // les deux sont bien au Root Café côté serveur
    expect(world.snapshot('central_hall').players.map((p) => p.id).sort()).toEqual([uA.id, uB.id].sort());
    const pA = world.getPlayer(uA.id)!;

    // 1) A bouge -> B reçoit un room:delta contenant A
    const x0 = pA.x;
    pA.lastMoveAt = Date.now() - 2000; // white-box : laisse le temps au serveur (90 px/s)
    A.send('room:move', { x: pA.x + 40, y: pA.y, dir: 'right', run: false });
    // attend le delta où A est à la NOUVELLE position (un delta antérieur peut contenir l'ancienne)
    const delta = await B.waitFor((m) => m.t === 'room:delta' && m.d.p.some((e: unknown[]) => e[0] === uA.id && e[1] === x0 + 40));
    const entry = delta.d.p.find((e: unknown[]) => e[0] === uA.id);
    expect(entry[1]).toBe(x0 + 40);

    // 2) téléportation -> room:correct pour A
    A.send('room:move', { x: pA.x + 800, y: pA.y, dir: 'right', run: true });
    const corr = await A.waitFor((m) => m.t === 'room:correct');
    expect(corr.d.x).toBe(x0 + 40);

    // 3) mur -> room:correct (place A à côté d'un mur en white-box, puis move dans le mur)
    const map = world.mapOf('central_hall');
    let wall: { x: number; y: number } | null = null;
    let free: { x: number; y: number } | null = null;
    outer: for (let ty = 0; ty < map.height && !wall; ty++) {
      for (let tx = 0; tx < map.width && !wall; tx++) {
        if (map.collision[ty * map.width + tx] !== 1) continue;
        const wx = tx * map.tileW + 16;
        const wy = ty * map.tileH + 16;
        for (const [dx, dy] of [[-32, 0], [32, 0], [0, -32], [0, 32]] as const) {
          if (!isBlockedPx(map, wx + dx, wy + dy)) {
            wall = { x: wx, y: wy };
            free = { x: wx + dx, y: wy + dy };
            break outer;
          }
        }
      }
    }
    expect(wall).not.toBeNull();
    expect(free).not.toBeNull();
    pA.x = free!.x; pA.y = free!.y; pA.lastMoveAt = Date.now() - 2000;
    A.send('room:move', { x: wall!.x, y: wall!.y, dir: 'right', run: false });
    await A.waitFor((m) => m.t === 'room:correct' && m.d.x === free!.x);

    // 4) porte : A sur la zone de la porte -> A passe dans arena, B reçoit room:leave
    const door = map.doors.find((d) => d.doorId === 'central_north')!;
    pA.x = door.rect.x + door.rect.w / 2;
    pA.y = door.rect.y + door.rect.h / 2;
    A.send('room:door', { doorId: 'central_north' });
    const snapLab = await A.waitFor((m) => m.t === 'room:snapshot' && m.d.roomId === 'arena');
    expect(snapLab.d.tables.length).toBe(1);
    await B.waitFor((m) => m.t === 'room:leave' && m.d.id === uA.id);

    // 5) isolation : A bouge dans arena -> B (hall) ne reçoit aucun delta de A
    const bCountBefore = B.msgs.filter((m) => m.t === 'room:delta').length;
    const pA2 = world.getPlayer(uA.id)!;
    pA2.lastMoveAt = Date.now() - 2000;
    A.send('room:move', { x: pA2.x, y: pA2.y + 30, dir: 'down', run: false });
    await new Promise((r) => setTimeout(r, 500));
    const bDeltasAfter = B.msgs.filter((m) => m.t === 'room:delta').length;
    expect(bDeltasAfter).toBe(bCountBefore); // aucun delta reçu par B
    // A reçoit bien son propre delta (elle est dans arena)
    await A.waitFor((m) => m.t === 'room:delta' && m.d.p.some((e: unknown[]) => e[0] === uA.id));

    // 6) déconnexion : B se déconnecte -> un 3e client au Root Café reçoit room:leave de B
    const uC = makeUser('CarolD4');
    const C = new TestClient(port);
    await C.open();
    C.hello(uC.token);
    await C.waitFor((m) => m.t === 'room:snapshot' && m.d.players.some((p: { id: string }) => p.id === uB.id));
    B.close();
    await C.waitFor((m) => m.t === 'room:leave' && m.d.id === uB.id);

    // 7) chat de salle : C (hall) envoie un message -> C le reçoit (écho salle)
    C.send('room:chat', { text: 'salut le hall' });
    const chatEcho = await C.waitFor((m) => m.t === 'room:chat' && m.d.text === 'salut le hall');
    expect(chatEcho.d.username).toBe('CarolD4');
    // isolation : A est dans arena, elle envoie un message -> C (hall) ne le reçoit PAS
    const cChatCount = C.msgs.filter((m) => m.t === 'room:chat').length;
    const pA3 = world.getPlayer(uA.id)!;
    pA3.lastMoveAt = Date.now() - 2000;
    A.send('room:chat', { text: 'message du labo' });
    await new Promise((r) => setTimeout(r, 400));
    expect(C.msgs.filter((m) => m.t === 'room:chat').length).toBe(cChatCount);
    // et A le reçoit bien dans sa salle
    await A.waitFor((m) => m.t === 'room:chat' && m.d.text === 'message du labo');
    // avis de déconnexion : B s'est déconnecté plus tôt -> C a reçu world:notice
    await C.waitFor((m) => m.t === 'world:notice' && /déconnecté/.test(m.d.text));

    A.close();
    C.close();
  }, 45000);

  it('hello avec mauvais protocole ou mauvais token est refusé', async () => {
    const bad = new TestClient(port);
    await bad.open();
    bad.send('hello', { token: 'x'.repeat(40), protocol: 999, resume: false });
    const err = await bad.waitFor((m) => m.t === 'error');
    expect(['PROTOCOL', 'AUTH']).toContain(err.d.code);
    bad.close();
  });
  it('un PNJ du salon répond en privé à proximité, sans API externe', async () => {
    const uA = makeUser('NpcRecetteA');
    const uB = makeUser('NpcRecetteB');
    const A = new TestClient(port);
    const B = new TestClient(port);
    try {
      await Promise.all([A.open(), B.open()]);
      A.hello(uA.token);
      B.hello(uB.token);
      await Promise.all([A.waitFor((m) => m.t === 'welcome'), B.waitFor((m) => m.t === 'welcome')]);
      A.send('npc:talk', { npcId: 'tux', text: 'Où est la borne ?' });
      await A.waitFor((m) => m.t === 'error' && m.d.code === 'DENIED');
      const world = getWorld();
      const p = world.getPlayer(uA.id)!;
      const tux = world.mapOf(p.roomId).npcs.find((npc) => npc.npcId === 'tux')!;
      p.x = tux.x + 10;
      p.y = tux.y;
      A.send('npc:talk', { npcId: 'tux', text: 'Où est la borne ?' });
      const reply = await A.waitFor((m) => m.t === 'npc:say');
      expect(reply.d).toMatchObject({ npcId: 'tux', generated: false });
      expect(reply.d.text).toMatch(/borne/i);
      expect(B.msgs.some((m) => m.t === 'npc:say')).toBe(false);
    } finally {
      A.close();
      B.close();
    }
  });

});

describe('sweepIdle — anti marche dans le vide', () => {
  it('passe un joueur walk à idle après 1,5 s sans mouvement, pas un joueur assis', () => {
    const w = new World(loadAllMaps());
    const u = { id: 'usr_test1', name: 't', avatar: 'linus' as const, color: '#fff', title: '' };
    w.addPlayer(u, 'hall', 1000);
    const sp = w.spawnPoint('hall', 'default');
    w.movePlayer(u.id, sp.x + 10, sp.y, 'right', false, 1100); // dt=0,1s -> anim walk, lastMoveAt=1100
    expect(w.getPlayer(u.id)?.anim).toBe('walk');
    w.sweepIdle(2100); // 1000 ms écoulées -> encore walk
    expect(w.getPlayer(u.id)?.anim).toBe('walk');
    w.sweepIdle(2601); // > 1500 ms -> idle
    expect(w.getPlayer(u.id)?.anim).toBe('idle');
    // assis : jamais touché par le sweep, même avec anim=walk résiduel
    w.sitPlayer(u.id, 'central_hall:1', 1);
    const seated = w.getPlayer(u.id)!;
    seated.anim = 'walk';
    w.sweepIdle(99000);
    expect(w.getPlayer(u.id)?.anim).toBe('walk');
    expect(w.getPlayer(u.id)?.seat).toEqual({ tableId: 'central_hall:1', side: 1 });
    // debout : le sweep repasse à idle
    w.standPlayer(u.id);
    w.sweepIdle(100000);
    expect(w.getPlayer(u.id)?.anim).toBe('idle');
  });
});
