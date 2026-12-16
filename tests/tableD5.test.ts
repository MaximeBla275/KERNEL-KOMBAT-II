// Tests d'intégration D5/E5 (lot 1) : deux vrais clients WebSocket v2 contre le serveur
// (port éphémère) : s'asseoir à une table double -> compte à rebours -> duel v2 complet
// -> résultat -> retour au salon -> revanche. + annulation si on se lève avant le départ.
// La v1 (lobby ?mode=net) reste routée à part : test de cohabitation en fin de fichier.
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import http from 'http';

// DATA_DIR isolé AVANT d'importer la config du serveur
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'kk2-d5-'));
process.env.SESSION_SECRET = 'test-secret-d5';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import express from 'express';
import { WebSocket } from 'ws';
import crypto from 'crypto';

const { registerAuthRoutes } = await import('../server/http/auth.ts');
const { initUsers, getUsers, signToken, hashPassword } = await import('../server/store/users.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { resetWorldStateForTests } = await import('../server/net/worldWs.ts');
const { getWorld } = await import('../server/world/world.ts');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol/version.ts');

let server: http.Server;
let port: number;
const dataDir = process.env.DATA_DIR;

// compte à rebours court + combat court pour le test (HP 40, 1 round à gagner)
const TEST_OPTS = {
  countdownMs: 1200,
  resultMs: 6000,
  battleOptions: { baseHp: 30, roundTimeSec: 30, roundsToWin: 1, maxRounds: 1 },
};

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
  msgs: Array<{ t: string; d: any }> = [];
  constructor(port: number) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    this.ws.on('message', (d) => {
      try {
        const m = JSON.parse(d.toString());
        if (m && typeof m.t === 'string') this.msgs.push(m);
        else this.msgs.push({ t: `v1:${m?.event ?? '?'}`, d: m?.data });
      } catch { /* ignore */ }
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
  sendRaw(raw: unknown): void {
    this.ws.send(JSON.stringify(raw));
  }
  hello(token: string): void {
    this.send('hello', { token, protocol: PROTOCOL_VERSION, resume: false });
  }
  async waitFor(pred: (m: { t: string; d: any }) => boolean, timeoutMs = 10000, label = ''): Promise<{ t: string; d: any }> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const found = this.msgs.find(pred);
      if (found) return found;
      await new Promise((r) => setTimeout(r, 40));
    }
    throw new Error(`waitFor timeout ${label}. messages: ` + JSON.stringify(this.msgs.map((m) => m.t)));
  }
  close(): void {
    this.ws.close();
  }
}

/** Déplace white-box un joueur sur la porte hall_south puis passe la porte. */
async function goToLab(client: TestClient, userId: string): Promise<void> {
  const world = getWorld();
  const map = world.mapOf('hall');
  const door = map.doors.find((d) => d.doorId === 'hall_south')!;
  const p = world.getPlayer(userId)!;
  p.x = door.rect.x + door.rect.w / 2;
  p.y = door.rect.y + door.rect.h / 2;
  client.send('room:door', { doorId: 'hall_south' });
  await client.waitFor((m) => m.t === 'room:snapshot' && m.d.roomId === 'linux_lab', 8000, 'snapshot linux_lab');
}

/** Place white-box un joueur sur un siège de linux_lab. */
function placeAtSeat(userId: string, tableId: string, side: 1 | 2): void {
  const world = getWorld();
  const t = world.mapOf('linux_lab').tables.find((x) => x.tableId === tableId)!;
  const seat = t.seats.find((s) => s.side === side)!;
  const p = world.getPlayer(userId)!;
  p.x = seat.x;
  p.y = seat.y;
}

beforeAll(async () => {
  initUsers();
  resetWorldStateForTests(TEST_OPTS);
  const app = express();
  app.use(express.json());
  registerAuthRoutes(app);
  server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()));
  port = (server.address() as { port: number }).port;
}, 30000);

afterAll(async () => {
  (server as unknown as { closeAllConnections?: () => void }).closeAllConnections?.();
  await new Promise((r) => server.close(r));
  rmSync(dataDir, { recursive: true, force: true });
}, 30000);

describe('D5/E5 lot 1 — table double v2 sur /ws (vrais clients)', () => {
  it('se lever avant le départ annule le compte à rebours et libère la place', async () => {
    const uC = makeUser('CarolD5');
    const uD = makeUser('DaveD5');
    const C = new TestClient(port);
    const D = new TestClient(port);
    await Promise.all([C.open(), D.open()]);
    C.hello(uC.token);
    D.hello(uD.token);
    await C.waitFor((m) => m.t === 'welcome');
    await D.waitFor((m) => m.t === 'welcome');
    await goToLab(C, uC.id);
    await goToLab(D, uD.id);

    placeAtSeat(uC.id, 'linux_lab:2', 1);
    placeAtSeat(uD.id, 'linux_lab:2', 2);
    C.send('table:sit', { tableId: 'linux_lab:2', side: 1 });
    const upd1 = await C.waitFor(
      (m) => m.t === 'table:update' && m.d.id === 'linux_lab:2' && m.d.phase === 'WAITING' && m.d.seats[0]?.id === uC.id,
      8000, 'WAITING C assis'
    );
    expect(upd1.d.seats[1]).toBeNull();
    // siège 1 déjà pris : D ne peut pas le prendre (DENIED)
    D.send('table:sit', { tableId: 'linux_lab:2', side: 1 });
    const err = await D.waitFor((m) => m.t === 'error' && m.d.code === 'DENIED', 8000, 'DENIED siège pris');
    expect(err.d.msg).toMatch(/occupé/);

    D.send('table:sit', { tableId: 'linux_lab:2', side: 2 });
    await C.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:2' && m.d.phase === 'COUNTDOWN', 8000, 'COUNTDOWN');
    // C se lève avant le départ : annulation
    C.send('table:stand', {});
    const upd2 = await C.waitFor(
      (m) => m.t === 'table:update' && m.d.id === 'linux_lab:2' && m.d.phase === 'WAITING' && m.d.seats[0] === null,
      8000, 'annulation -> WAITING, siège libéré'
    );
    expect(upd2.d.seats[1]?.id).toBe(uD.id);
    // aucun combat ne démarre ensuite
    const nStart = C.msgs.filter((m) => m.t === 'battle:start').length;
    await new Promise((r) => setTimeout(r, 2000));
    expect(C.msgs.filter((m) => m.t === 'battle:start').length).toBe(nStart);
    expect(D.msgs.filter((m) => m.t === 'battle:start').length).toBe(0);
    // D se lève à son tour -> table FREE
    D.send('table:stand', {});
    await D.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:2' && m.d.phase === 'FREE', 8000, 'FREE');
    C.close();
    D.close();
  }, 30000);

  it('duel v2 complet depuis la table : sièges -> countdown -> combat -> résultat -> salon -> revanche -> forfait', async () => {
    const uA = makeUser('AliceD5');
    const uB = makeUser('BobD5');
    const A = new TestClient(port);
    const B = new TestClient(port);
    await Promise.all([A.open(), B.open()]);
    A.hello(uA.token);
    B.hello(uB.token);
    const wA = await A.waitFor((m) => m.t === 'welcome');
    expect(wA.d.roomId).toBe('hall');
    expect(wA.d.battle).toBeNull();
    await B.waitFor((m) => m.t === 'welcome');
    await goToLab(A, uA.id);
    await goToLab(B, uB.id);
    const snap = await A.waitFor((m) => m.t === 'room:snapshot' && m.d.roomId === 'linux_lab');
    expect(snap.d.tables.map((t: any) => t.id).sort()).toEqual(['linux_lab:1', 'linux_lab:2']);
    expect(snap.d.tables[0].phase).toBe('FREE');

    // Le choix dans Ma fiche ne remplace ni l'identifiant ni le combattant d'arène.
    const renamed = await fetch(`http://127.0.0.1:${port}/api/profile`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${uA.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Alice Étoile', playerAvatarId: 'nino' }),
    });
    expect(renamed.status).toBe(200);
    expect((await renamed.json()).user).toMatchObject({
      username: 'AliceD5', displayName: 'Alice Étoile', playerAvatarId: 'nino', avatarId: 'linus',
    });
    await B.waitFor((m) => m.t === 'room:snapshot' && m.d.roomId === 'linux_lab'
      && m.d.players.some((player: { id: string; displayName?: string; playerAvatar?: string }) =>
        player.id === uA.id && player.displayName === 'Alice Étoile' && player.playerAvatar === 'nino'),
    8000, 'le nom et l’avatar mis à jour arrivent chez B');

    // les deux s'assoient (sièges 1 et 2)
    placeAtSeat(uA.id, 'linux_lab:1', 1);
    placeAtSeat(uB.id, 'linux_lab:1', 2);
    A.send('table:sit', { tableId: 'linux_lab:1', side: 1 });
    await A.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'WAITING', 8000, 'A assis');
    B.send('table:sit', { tableId: 'linux_lab:1', side: 2 });
    await A.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'COUNTDOWN', 8000, 'COUNTDOWN');

    // compte à rebours -> battle:start pour les deux combattants
    const startA = await A.waitFor((m) => m.t === 'battle:start', 8000, 'battle:start A');
    const startB = await B.waitFor((m) => m.t === 'battle:start', 8000, 'battle:start B');
    expect(startA.d.battleId).toBe(startB.d.battleId);
    expect(startA.d.tableId).toBe('linux_lab:1');
    expect(startA.d.phase).toBe('FIGHT');
    expect(startA.d.p1.userId).toBe(uA.id);
    expect(startA.d.p1.name).toBe('Alice Étoile');
    expect(startA.d.p1.avatar).toBe('linus');
    expect(startA.d.p2.userId).toBe(uB.id);
    expect(startA.d.p1.hp).toBe(30);
    // la table passe en FIGHT (écran au-dessus de la table)
    await A.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'FIGHT', 8000, 'table FIGHT');

    // le chrono tourne (battle:state à 1 Hz)
    await A.waitFor((m) => m.t === 'battle:state' && m.d.timer < 30, 8000, 'chrono tick');

    // A exécute une commande valide (41 dmg > 40 HP) -> hit + K.O. + battle:end
    A.send('battle:exec', { text: 'ls | grep secret' });
    const hitB = await B.waitFor((m) => m.t === 'battle:event' && m.d.k === 'hit' && m.d.side === 1, 8000, 'hit reçu par B');
    expect(hitB.d.dmg).toBeGreaterThanOrEqual(30);
    const endA = await A.waitFor((m) => m.t === 'battle:end', 10000, 'battle:end A');
    expect(endA.d.winner).toBe(1);
    expect(endA.d.reason).toBe('KO');
    const endB = await B.waitFor((m) => m.t === 'battle:end' && m.d.winner === 1, 10000, 'battle:end B');
    expect(endB.d.battleId).toBe(startA.d.battleId);
    // retour au salon : table en RESULT, sièges conservés (revanche possible)
    const res = await A.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'RESULT', 8000, 'RESULT');
    expect(res.d.seats[0]?.id).toBe(uA.id);
    expect(res.d.seats[1]?.id).toBe(uB.id);
    expect(res.d.score).toEqual({ p1Rounds: 1, p2Rounds: 0 });

    // revanche demandée par les deux -> nouveau compte à rebours -> nouveau combat
    A.send('battle:rematch', { want: true });
    B.send('battle:rematch', { want: true });
    await A.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'COUNTDOWN', 8000, 'revanche COUNTDOWN');
    const start2 = await A.waitFor(
      (m) => m.t === 'battle:start' && m.d.battleId !== startA.d.battleId,
      8000, 'battle:start revanche (nouveau battleId)'
    );
    expect(start2.d.p1.userId).toBe(uA.id);
    await B.waitFor((m) => m.t === 'battle:start' && m.d.battleId === start2.d.battleId, 8000, 'revanche reçue par B');

    // forfait de A pendant la revanche -> battle:end FORFEIT, victoire de B
    A.send('battle:forfeit', {});
    const endF = await B.waitFor((m) => m.t === 'battle:end' && m.d.battleId === start2.d.battleId, 10000, 'forfeit end');
    expect(endF.d.winner).toBe(2);
    expect(endF.d.reason).toBe('FORFEIT');
    await A.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'RESULT', 8000, 'RESULT après forfait');

    // les deux se lèvent -> table FREE, sièges libérés
    A.send('table:stand', {});
    B.send('table:stand', {});
    const free = await A.waitFor(
      (m) => m.t === 'table:update' && m.d.id === 'linux_lab:1' && m.d.phase === 'FREE' && m.d.seats[0] === null && m.d.seats[1] === null,
      8000, 'table FREE'
    );
    expect(free.d.phase).toBe('FREE');
    A.close();
    B.close();

    // Relire le volume via la même initialisation qu'au démarrage.
    initUsers();
    for (const [name, id, commandsRun] of [
      ['AliceD5', uA.id, 1], ['BobD5', uB.id, 0],
    ] as const) {
      const response = await fetch(`http://127.0.0.1:${port}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: name, password: 'motdepasse8' }),
      });
      expect(response.status).toBe(200);
      const { user, token } = await response.json();
      expect(user).toMatchObject({ id, wins: 1, losses: 1, commandsRun });
      expect(user).not.toHaveProperty('passwordHash');
      if (id === uA.id) expect(user).toMatchObject({ username: name, displayName: 'Alice Étoile', playerAvatarId: 'nino' });
      const profile = await fetch(`http://127.0.0.1:${port}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(profile.status).toBe(200);
      const privateProfile = await profile.json();
      expect(privateProfile.user).toEqual(user);
      expect(user).not.toHaveProperty('recentTableMatches');
      expect(privateProfile.recentTableMatches).toHaveLength(2);
      expect(privateProfile.recentTableMatches[0]).toMatchObject({
        id: start2.d.battleId,
        reason: 'FORFEIT',
        outcome: id === uA.id ? 'loss' : 'win',
      });
      expect(privateProfile.recentTableMatches[1]).toMatchObject({
        id: startA.d.battleId,
        reason: 'KO',
        outcome: id === uA.id ? 'win' : 'loss',
        roundsFor: id === uA.id ? 1 : 0,
        roundsAgainst: id === uA.id ? 0 : 1,
        opponent: id === uA.id ? 'BobD5' : 'Alice Étoile',
      });
    }
  }, 45000);

  it('vrai match nul : personne ne frappe -> manche au chrono (TIME) -> battle:end winner 0', async () => {
    const uE = makeUser('ErinD5');
    const uF = makeUser('FredD5');
    const E = new TestClient(port);
    const F = new TestClient(port);
    await Promise.all([E.open(), F.open()]);
    E.hello(uE.token);
    F.hello(uF.token);
    await E.waitFor((m) => m.t === 'welcome');
    await F.waitFor((m) => m.t === 'welcome');
    await goToLab(E, uE.id);
    await goToLab(F, uF.id);
    placeAtSeat(uE.id, 'linux_lab:2', 1);
    placeAtSeat(uF.id, 'linux_lab:2', 2);
    E.send('table:sit', { tableId: 'linux_lab:2', side: 1 });
    await E.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:2' && m.d.phase === 'WAITING', 8000, 'E assis');
    F.send('table:sit', { tableId: 'linux_lab:2', side: 2 });
    const start = await E.waitFor((m) => m.t === 'battle:start', 10000, 'battle:start');
    expect(start.d.p1.userId).toBe(uE.id);
    // aucun battle:exec : la manche se termine au chrono (roundTimeSec=30 dans TEST_OPTS)
    // PV égales -> manche nulle (draw) -> maxRounds=1 -> match nul
    const end = await E.waitFor(
      (m) => m.t === 'battle:end' && m.d.battleId === start.d.battleId,
      60000, 'battle:end du match nul'
    );
    expect(end.d.winner).toBe(0); // vrai nul
    expect(end.d.reason).toBe('TIME'); // motif de la manche décisive mémorisé = TIME, pas KO
    const endF = await F.waitFor((m) => m.t === 'battle:end' && m.d.winner === 0, 8000, 'battle:end nul reçu par F');
    expect(endF.d.reason).toBe('TIME');
    await E.waitFor((m) => m.t === 'table:update' && m.d.id === 'linux_lab:2' && m.d.phase === 'RESULT', 8000, 'RESULT');
    E.close();
    F.close();
  }, 75000);

  it('cohabitation v1/v2 : un client v1 (auth + lobby) fonctionne toujours sur /ws', async () => {
    const u = makeUser('V1D5');
    const c = new TestClient(port);
    await c.open();
    c.sendRaw({ event: 'auth', data: { token: u.token } });
    const ok = await c.waitFor((m) => m.t === 'v1:auth:ok', 8000, 'v1 auth:ok');
    expect(ok.d.user.username).toBe('V1D5');
    await c.waitFor((m) => m.t === 'v1:lobby:snapshot', 8000, 'v1 lobby:snapshot');
    c.close();
  }, 15000);
});
