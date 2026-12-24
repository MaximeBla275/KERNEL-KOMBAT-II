// Tests d'intégration D6 : coupure et retour en plein duel, avec le vrai client WorldSocket
// contre le vrai serveur WebSocket (port éphémère).
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import http from 'http';

// DATA_DIR isolé AVANT d'importer la config du serveur
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'kk2-d6-'));
process.env.SESSION_SECRET = 'test-secret-d6';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import crypto from 'crypto';
import type { BattleEndMsg, BattleEventMsg, BattleStateMsg } from '../src/client/net/socket.ts';

const { initUsers, getUsers, signToken } = await import('../server/store/users.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { resetWorldStateForTests } = await import('../server/net/worldWs.ts');
const { getWorld } = await import('../server/world/world.ts');
const { WorldSocket } = await import('../src/client/net/socket.ts');
const { captureBattleEnd, createForfeit } = await import('../src/components/world/tableBattleV2.ts');

const ROOM = 'linux_lab'; // pas la salle d'entrée : le retour doit y replacer le joueur
const TABLE = 'linux_lab:1';
let server: http.Server;
let port: number;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(predicate: () => unknown, label: string, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`délai dépassé : ${label}`);
    await wait(20);
  }
}

function makeUser(username: string) {
  const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
  getUsers().push({
    id, username, passwordHash: 'x', avatarId: 'linus', title: 't', bio: '', color: '#fff',
    preferredShell: 'linux', wins: 0, losses: 0, commandsRun: 0, createdAt: Date.now(),
  });
  return { id, token: signToken(id), profile: () => getUsers().find((u) => u.id === id)! };
}
type User = ReturnType<typeof makeUser>;

/** Un onglet : le client du jeu et ce qu'il a reçu. */
class Tab {
  readonly states: BattleStateMsg[] = [];
  readonly events: BattleEventMsg[] = [];
  readonly ends: BattleEndMsg[] = [];
  readonly left: string[] = [];
  closeCode: number | null = null;
  welcome: { roomId: string; battle: BattleStateMsg | null } | null = null;
  readonly sock: InstanceType<typeof WorldSocket>;
  constructor(readonly user: User) {
    this.sock = new WorldSocket(`ws://127.0.0.1:${port}/ws`, user.token, {
      onWelcome: (roomId, _serverTime, battle) => { this.welcome = { roomId, battle }; },
      onBattleStart: (b) => this.states.push(b),
      onBattleState: (b) => this.states.push(b),
      onBattleEvent: (e) => this.events.push(e),
      onBattleEnd: (e) => this.ends.push(e),
      onLeave: (id) => this.left.push(id),
      onClose: (code) => { this.closeCode = code; },
    });
    tabs.push(this);
  }
  async open(): Promise<this> {
    this.sock.connect();
    await until(() => this.welcome && this.sock.players.has(this.user.id), 'welcome et snapshot');
    return this;
  }
  get last(): BattleStateMsg { return this.states.at(-1)!; }
}
const tabs: Tab[] = [];

/** Deux joueurs assis dans le labo, combat lancé. */
async function startDuel(graceMs?: number) {
  resetWorldStateForTests({
    countdownMs: 50, graceMs, battleOptions: { baseHp: 500, roundTimeSec: 90, roundsToWin: 1, maxRounds: 1 },
  });
  const a = await new Tab(makeUser('AliceD6')).open();
  const b = await new Tab(makeUser('BobD6')).open();
  const world = getWorld();
  const seats = world.mapOf(ROOM).tables.find((t) => t.tableId === TABLE)!.seats;
  for (const [tab, side] of [[a, 1], [b, 2]] as const) {
    const p = world.getPlayer(tab.user.id)!;
    const seat = seats.find((s) => s.side === side)!;
    world.rooms.get(p.roomId)!.delete(tab.user.id);
    Object.assign(p, { roomId: ROOM, x: Math.round(seat.x), y: Math.round(seat.y) });
    world.rooms.get(ROOM)!.set(tab.user.id, p);
    tab.sock.sendSit(TABLE, side);
  }
  await until(() => a.states.length && b.states.length, 'début du combat');
  return { a, b };
}

beforeAll(async () => {
  initUsers();
  server = http.createServer();
  attachWebSocketServer(server);
  await new Promise<void>((res) => server.listen(0, '127.0.0.1', () => res()));
  port = (server.address() as { port: number }).port;
}, 30_000);

afterEach(() => { for (const tab of tabs.splice(0)) tab.sock.close(); });

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  rmSync(process.env.DATA_DIR!, { recursive: true, force: true });
}, 30_000);

describe('D6 — reconnexion en plein duel (/ws)', () => {
  it('coupé puis revenu : pause gelée, puis reprise au même état dans la bonne salle', async () => {
    const { a, b } = await startDuel();
    a.sock.sendBattleExec('ls');
    a.sock.sendBattleExec('pwd'); // surchauffe de A
    a.sock.sendBattleType('gre');
    await until(() => b.last.p1.prompt === 'gre' && b.last.p1.overheatUntil > 0, 'surchauffe et saisie de A');
    const seat = getWorld().getPlayer(a.user.id)!;
    const place = { x: seat.x, y: seat.y };

    a.sock.close();
    await until(() => b.last.phase === 'PAUSED', 'pause');
    const paused = b.last;
    const pausedAt = Date.now();
    expect(paused.p1.connected).toBe(false);
    expect(b.events.at(-1)).toMatchObject({ k: 'disconnect', side: 1 });
    b.sock.sendBattleExec('ls -la');
    b.sock.sendBattleType('ls');
    await wait(3200); // plus que la surchauffe, et trois battements du chrono
    expect(b.last).toBe(paused);
    expect(b.sock.tables.get(TABLE)).toMatchObject({ phase: 'PAUSED', seats: [{ id: a.user.id }, { id: b.user.id }] });

    const back = await new Tab(a.user).open();
    const pausedMs = Date.now() - pausedAt;
    const battle = back.welcome!.battle!;
    expect(back.welcome!.roomId).toBe(ROOM);
    expect(battle).toEqual({
      ...paused, phase: 'FIGHT',
      p1: { ...paused.p1, connected: true, overheatUntil: expect.any(Number) },
    });
    const shift = battle.p1.overheatUntil - paused.p1.overheatUntil;
    expect(shift).toBeGreaterThanOrEqual(3100);
    expect(shift).toBeLessThanOrEqual(pausedMs + 500);
    expect(back.sock.players.get(a.user.id)).toMatchObject({ ...place, seat: { tableId: TABLE, side: 1 } });
    await until(() => b.events.at(-1)?.k === 'reconnect' && b.last.phase === 'FIGHT', 'reprise chez B');
    expect(b.left).toEqual([]);

    // les deux sens fonctionnent de nouveau
    b.sock.sendBattleExec('ls -la');
    await until(() => back.last?.p1.hp < battle.p1.hp, 'coup de B reçu par A');
    back.sock.sendBattleExec('ls | grep secret'); // la surchauffe de A est levée par le coup reçu
    await until(() => b.last.p2.hp < battle.p2.hp, 'coup de A reçu par B');
    expect(b.ends).toEqual([]);
  }, 40_000);

  it('pas revenu à temps : victoire de l’autre, puis retour normal dans le monde', async () => {
    const { a, b } = await startDuel(400);
    a.sock.close();
    await until(() => b.ends.length, 'fin du combat');
    expect(b.ends).toMatchObject([{ winner: 2, reason: 'DISCONNECT' }]);
    await until(() => b.left.includes(a.user.id), 'A retiré de la salle');
    expect(a.user.profile()).toMatchObject({ wins: 0, losses: 1 });
    expect(b.user.profile()).toMatchObject({ wins: 1, losses: 0 });
    expect(b.sock.tables.get(TABLE)).toMatchObject({ phase: 'RESULT', seats: [null, { id: b.user.id }] });
    const back = await new Tab(a.user).open();
    expect(back.welcome).toEqual({ roomId: 'central_hall', battle: null });
    expect(back.sock.players.get(a.user.id)!.seat).toBeNull();
  }, 40_000);

  it('un combattant qui regardait la table n’est plus compté comme spectateur après son retrait', async () => {
    const { a, b } = await startDuel(400);
    a.sock.sendWatch(TABLE, true);
    await until(() => b.sock.tables.get(TABLE)!.spectators === 1, 'A compté comme spectateur');
    a.sock.close();
    await until(() => b.left.includes(a.user.id), 'A retiré de la salle');
    expect(b.sock.tables.get(TABLE)).toMatchObject({ phase: 'RESULT', spectators: 0 });
  }, 40_000);

  it('abandon pendant sa propre coupure : le forfait part au retour, sans rouvrir l’arène', async () => {
    const { a, b } = await startDuel();
    let sock = a.sock;
    const forfeit = createForfeit(() => sock.sendBattleForfeit());
    sock.close();
    await until(() => b.last.phase === 'PAUSED', 'pause');
    forfeit.leave(a.last); // hors ligne : ce premier envoi est perdu
    const back = new Tab(a.user);
    sock = back.sock;
    await back.open();
    expect(back.welcome!.battle).not.toBeNull();
    expect(forfeit.resume(back.welcome!.battle)).toBeNull();
    await until(() => b.ends.length && back.ends.length, 'fin du combat');
    expect(b.ends).toMatchObject([{ winner: 2, reason: 'FORFEIT' }]);
    expect(back.states.length).toBeGreaterThan(0);
    expect(back.states.every((s) => forfeit.isLeft(s))).toBe(true); // aucun état ne rouvre l'arène
    // le résultat garde les noms, et le duel suivant s'ouvre normalement
    expect(captureBattleEnd(back.ends[0], forfeit.end())).toMatchObject({ p1Name: 'AliceD6', p2Name: 'BobD6' });
    expect(forfeit.isLeft(a.last)).toBe(false);
  }, 40_000);

  it('les deux coupés : combat annulé, ni statistique ni historique', async () => {
    const { a, b } = await startDuel();
    a.sock.sendBattleExec('ls');
    await until(() => b.events.some((e) => e.k === 'hit'), 'coup porté');
    a.sock.close();
    await until(() => b.last.phase === 'PAUSED', 'pause');
    b.sock.close();
    await until(() => !getWorld().getPlayer(a.user.id) && !getWorld().getPlayer(b.user.id), 'joueurs retirés');
    expect(getWorld().tableSeats.get(TABLE)).toEqual({ side1: null, side2: null });
    for (const { user } of [a, b]) {
      expect(user.profile()).toMatchObject({ wins: 0, losses: 0, commandsRun: 0 });
      expect(user.profile().recentTableMatches).toBeUndefined();
      expect((await new Tab(user).open()).welcome!.battle).toBeNull();
    }
  }, 40_000);

  it('second onglet pendant le duel : le combat continue sans pause ni défaite', async () => {
    const { a, b } = await startDuel();
    const second = await new Tab(a.user).open();
    await until(() => a.closeCode !== null, 'ancien onglet fermé');
    expect(a.closeCode).toBe(4003);
    expect(second.welcome).toMatchObject({ roomId: ROOM, battle: { phase: 'FIGHT', p1: { userId: a.user.id } } });
    expect(second.sock.players.get(a.user.id)!.seat).toEqual({ tableId: TABLE, side: 1 });
    second.sock.sendBattleExec('ls');
    await until(() => b.last.p2.hp < 500, 'coup porté depuis le second onglet');
    expect(b.events.some((e) => e.k === 'disconnect')).toBe(false);
    expect(b.ends).toEqual([]);
    expect(b.left).toEqual([]);

    // onglet rouvert pendant que l'adversaire est coupé : le délai restant est redonné
    b.sock.close();
    await until(() => second.last.phase === 'PAUSED', 'pause');
    const third = await new Tab(a.user).open();
    expect(third.welcome!.battle!.phase).toBe('PAUSED');
    await until(() => third.events.length, 'délai de retour redonné');
    expect(third.events[0]).toEqual(second.events.find((e) => e.k === 'disconnect'));
  }, 40_000);

  it('second onglet hors combat : l’ancien rend son siège et ne laisse pas de double dans la salle', async () => {
    resetWorldStateForTests();
    const user = makeUser('CarolD6');
    const first = await new Tab(user).open();
    const world = getWorld();
    const p = world.getPlayer(user.id)!;
    const seat = world.mapOf(ROOM).tables.find((t) => t.tableId === TABLE)!.seats[0];
    world.rooms.get(p.roomId)!.delete(user.id);
    Object.assign(p, { roomId: ROOM, x: seat.x, y: seat.y });
    world.rooms.get(ROOM)!.set(user.id, p);
    first.sock.sendSit(TABLE, seat.side);
    await until(() => p.seat, 'assise');
    const second = await new Tab(user).open();
    expect(second.welcome).toEqual({ roomId: 'central_hall', battle: null });
    expect(world.rooms.get(ROOM)!.has(user.id)).toBe(false);
    expect(world.tableSeats.get(TABLE)).toEqual({ side1: null, side2: null });
  }, 40_000);
});
