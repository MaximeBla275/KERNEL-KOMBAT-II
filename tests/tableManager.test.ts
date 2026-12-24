// Tests unitaires D5 : TableManager (machine à états des tables) + TableBattle (runtime v2),
// logique pure avec temps injecté. Aucun WebSocket ici (voir tests/tableD5.test.ts).
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

// DATA_DIR isolé AVANT d'importer la config du serveur
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'kk2-d5-unit-'));
process.env.SESSION_SECRET = 'test-secret-d5';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadAllMaps } from '../server/world/mapData.ts';
import { World, type WorldUser } from '../server/world/world.ts';
import {
  TableManager,
  initTableManager,
  resetTableManagerForTests,
  type TableEmit,
  type TableManagerOptions,
} from '../server/tables/tableManager.ts';
import { initUsers, getUsers, hashPassword } from '../server/store/users.ts';

const A = 'usr_aaaaaaaaaaaaaaaa';
const B = 'usr_bbbbbbbbbbbbbbbb';
const C = 'usr_cccccccccccccccc';
const D = 'usr_dddddddddddddddd';

const user = (id: string): WorldUser => ({ id, name: `name-${id.slice(-4)}`, avatar: 'linus', color: '#fff', title: 't' });

// HP 40 / 1 round à gagner : un "ls | grep secret" (41 dmg) met K.O. directement
const OPTS: TableManagerOptions = {
  countdownMs: 3000,
  resultMs: 20_000,
  battleOptions: { baseHp: 30, roundTimeSec: 30, roundsToWin: 1, maxRounds: 1 },
};

interface Harness {
  world: World;
  mgr: TableManager;
  sent: Array<{ to: string; t: string; d: any }>;
  rooms: Array<{ roomId: string; t: string; d: any }>;
}

function makeHarness(opts: TableManagerOptions = OPTS): Harness {
  const world = new World(loadAllMaps());
  const sent: Harness['sent'] = [];
  const rooms: Harness['rooms'] = [];
  const emit: TableEmit = {
    sendToUser: (userId, t, d) => sent.push({ to: userId, t, d }),
    broadcastRoom: (roomId, t, d) => rooms.push({ roomId, t, d }),
    removePlayer: (userId) => { world.removePlayer(userId); },
  };
  const mgr = initTableManager(world, emit, opts);
  return { world, mgr, sent, rooms };
}

/** Place un joueur sur le siège demandé de linux_lab:1 (white-box). */
function placeAtSeat(world: World, userId: string, tableId: string, side: 1 | 2): void {
  const map = world.mapOf('linux_lab');
  const t = map.tables.find((x) => x.tableId === tableId)!;
  const seat = t.seats.find((s) => s.side === side)!;
  const p = world.getPlayer(userId)!;
  p.roomId = 'linux_lab';
  world.rooms.get('hall')!.delete(userId);
  world.rooms.get('linux_lab')!.set(userId, p);
  p.x = seat.x;
  p.y = seat.y;
}

function addUser(id: string, username: string): void {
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
}

const lastRoomMsg = (h: Harness, t: string) => [...h.rooms].reverse().find((m) => m.t === t);
const lastUpdate = (h: Harness, tableId: string) =>
  [...h.rooms].reverse().find((m) => m.t === 'table:update' && m.d.id === tableId);
const sentTo = (h: Harness, userId: string, t: string) => h.sent.filter((m) => m.to === userId && m.t === t);

beforeAll(() => {
  initUsers(); // une seule fois : le cache est ensuite vid� � chaque test
});

beforeEach(() => {
  resetTableManagerForTests();
  getUsers().length = 0; // isole les stats de profil entre tests
  addUser(A, 'AliceD5');
  addUser(B, 'BobD5');
  addUser(C, 'CarolD5');
  addUser(D, 'DaveD5');
});

afterAll(() => {
  rmSync(process.env.DATA_DIR!, { recursive: true, force: true });
});

describe('D5 — TableManager (machine à états, logique pure)', () => {
  it('un joueur assis -> WAITING, table:update diffusé, snapshot reflète la phase via le provider', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    const r = h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    expect(r.ok).toBe(true);
    const upd = lastUpdate(h, 'linux_lab:1')!;
    expect(upd.d.phase).toBe('WAITING');
    expect(upd.d.seats[0]?.id).toBe(A);
    expect(upd.d.seats[1]).toBeNull();
    // le provider alimente le snapshot du monde (world.tablesOf)
    const snap = h.world.snapshot('linux_lab').tables.find((t) => t.id === 'linux_lab:1')!;
    expect(snap.phase).toBe('WAITING');
  });

  it('assise refusée si trop loin de la table, dans une autre salle, siège pris, ou déjà assis', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    // autre salle
    expect(h.mgr.checkSit(A, 'linux_lab:1', 1).ok).toBe(false);
    // dans la salle mais loin de la table
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    h.world.getPlayer(A)!.x = 40; h.world.getPlayer(A)!.y = 40;
    expect(h.mgr.checkSit(A, 'linux_lab:1', 1).reason).toMatch(/loin/);
    // siège valide pour A
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    expect(h.mgr.sit(A, 'linux_lab:1', 1, 1000).ok).toBe(true);
    // B : siège 1 occupé
    placeAtSeat(h.world, B, 'linux_lab:1', 1);
    const r = h.mgr.sit(B, 'linux_lab:1', 1, 1001);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/occupé/);
    // A déjà assis ailleurs
    expect(h.mgr.checkSit(A, 'linux_lab:2', 1).reason).toMatch(/déjà assis/);
  });

  it('deux assis -> COUNTDOWN 3-2-1 -> battle:start pour les deux, phase FIGHT', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    expect(h.mgr.sit(A, 'linux_lab:1', 1, 1000).ok).toBe(true);
    expect(h.mgr.sit(B, 'linux_lab:1', 2, 1000).ok).toBe(true);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('COUNTDOWN');
    expect(lastUpdate(h, 'linux_lab:1')!.d.countdown).toBe(3);
    h.mgr.tick(2000);
    expect(lastUpdate(h, 'linux_lab:1')!.d.countdown).toBe(2);
    h.mgr.tick(3000);
    expect(lastUpdate(h, 'linux_lab:1')!.d.countdown).toBe(1);
    h.sent.length = 0;
    h.mgr.tick(4000); // fin du compte à rebours
    const startsA = sentTo(h, A, 'battle:start');
    const startsB = sentTo(h, B, 'battle:start');
    expect(startsA).toHaveLength(1);
    expect(startsB).toHaveLength(1);
    expect(startsA[0].d.phase).toBe('FIGHT');
    expect(startsA[0].d.tableId).toBe('linux_lab:1');
    expect(startsA[0].d.p1.userId).toBe(A);
    expect(startsA[0].d.p2.userId).toBe(B);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('FIGHT');
  });

  it('se lever pendant le compte à rebours annule le lancement et libère la place', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('COUNTDOWN');
    h.mgr.stand(A, 2000); // annulation avant le départ
    const upd = lastUpdate(h, 'linux_lab:1')!;
    expect(upd.d.phase).toBe('WAITING'); // B reste assis
    expect(upd.d.seats[0]).toBeNull();
    expect(upd.d.seats[1]?.id).toBe(B);
    h.sent.length = 0;
    h.mgr.tick(2000 + 3000 + 1000); // bien après la fin du compte à rebours initial
    expect(sentTo(h, A, 'battle:start')).toHaveLength(0);
    expect(sentTo(h, B, 'battle:start')).toHaveLength(0);
    // la place est libre : A peut se rasseoir
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    expect(h.mgr.sit(A, 'linux_lab:1', 1, 6000).ok).toBe(true);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('COUNTDOWN'); // 2 assis à nouveau
  });

  it('duel complet : exec -> hit -> K.O. -> battle:end -> RESULT -> revanche -> nouveau combat', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000); // -> FIGHT
    const start = sentTo(h, A, 'battle:start')[0].d;
    // A exécute une commande à 41 dmg (baseHp 40) -> K.O. du round
    h.mgr.battleExec(A, 'ls | grep secret', 5000);
    const hit = h.sent.find((m) => m.t === 'battle:event' && m.d.k === 'hit');
    expect(hit).toBeDefined();
    expect(hit!.d.dmg).toBeGreaterThanOrEqual(30); // 34 sans mesure de frappe pr�alable
    expect(hit!.d.side).toBe(1);
    const ko = h.sent.find((m) => m.t === 'battle:event' && m.d.k === 'ko');
    expect(ko).toBeDefined();
    expect(ko!.d.side).toBe(2); // côté perdant
    const stateKO = [...h.sent].reverse().find((m) => m.t === 'battle:state');
    expect(stateKO!.d.p2.hp).toBe(0);
    // le match se termine au tick suivant (ROUND_END -> MATCH_OVER, 1 round à gagner)
    h.mgr.tick(5000 + 2200 + 100);
    const endA = sentTo(h, A, 'battle:end')[0];
    const endB = sentTo(h, B, 'battle:end')[0];
    expect(endA).toBeDefined();
    expect(endA.d.battleId).toBe(start.battleId);
    expect(endA.d.winner).toBe(1);
    expect(endA.d.reason).toBe('KO');
    expect(endB.d.winner).toBe(1);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('RESULT');
    // les deux joueurs restent assis pendant le résultat
    expect(lastUpdate(h, 'linux_lab:1')!.d.seats[0]?.id).toBe(A);
    // stats de profil mises à jour (comme la v1)
    expect(getUsers().find((u) => u.id === A)!.wins).toBe(1);
    expect(getUsers().find((u) => u.id === B)!.losses).toBe(1);
    // revanche demandée par les deux -> nouveau compte à rebours
    h.mgr.rematch(A, true, 8000);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('RESULT'); // un seul vouloir ne suffit pas
    h.mgr.rematch(B, true, 8100);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('COUNTDOWN');
    h.sent.length = 0;
    h.mgr.tick(8100 + 3000);
    const start2 = sentTo(h, A, 'battle:start');
    expect(start2).toHaveLength(1);
    expect(start2[0].d.battleId).not.toBe(start.battleId); // nouveau combat
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('FIGHT');
  });

  it('forfeit en plein combat -> battle:end FORFEIT, victoire à l\'autre', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000);
    expect(h.mgr.battleForfeit(B, 5000).ok).toBe(true);
    const end = sentTo(h, A, 'battle:end')[0];
    expect(end.d.winner).toBe(1);
    expect(end.d.reason).toBe('FORFEIT');
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('RESULT');
  });

  it('deux tables en parallèle jouent deux combats indépendants', () => {
    const h = makeHarness();
    for (const id of [A, B, C, D]) h.world.addPlayer(user(id), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    placeAtSeat(h.world, C, 'linux_lab:2', 1);
    placeAtSeat(h.world, D, 'linux_lab:2', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.sit(C, 'linux_lab:2', 1, 1000);
    h.mgr.sit(D, 'linux_lab:2', 2, 1000);
    h.mgr.tick(4000);
    const s1 = sentTo(h, A, 'battle:start')[0].d;
    const s2 = sentTo(h, C, 'battle:start')[0].d;
    expect(s1.tableId).toBe('linux_lab:1');
    expect(s2.tableId).toBe('linux_lab:2');
    expect(s1.battleId).not.toBe(s2.battleId);
    // A attaque sur la table 1 : la table 2 n'est pas touchée
    h.mgr.battleExec(A, 'ls | grep secret', 5000);
    h.mgr.tick(5000); // tick 1 Hz : battle:state des deux tables
    const st1 = [...sentTo(h, A, 'battle:state')].reverse()[0].d;
    const st2 = [...sentTo(h, C, 'battle:state')].reverse()[0].d;
    expect(st1.tableId).toBe('linux_lab:1');
    expect(st1.p2.hp).toBe(0);
    expect(st2.tableId).toBe('linux_lab:2');
    expect(st2.p2.hp).toBe(30);
  });

  it('spectateur (table:watch) reçoit battle:start/state, et le compte est dans table:update', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    h.world.addPlayer(user(C), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    placeAtSeat(h.world, C, 'linux_lab:1', 1); // C à côté, pas assis
    h.world.getPlayer(C)!.seat = null;
    h.world.getPlayer(C)!.x = 224; h.world.getPlayer(C)!.y = 384;
    expect(h.mgr.setWatch(C, 'linux_lab:1', true, 900).ok).toBe(true);
    expect(lastUpdate(h, 'linux_lab:1')!.d.spectators).toBe(1);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000);
    expect(sentTo(h, C, 'battle:start')).toHaveLength(1);
    h.mgr.battleExec(A, 'ls', 5000);
    expect(sentTo(h, C, 'battle:event').length).toBeGreaterThan(0);
  });

  it('fin de la fenêtre de résultat sans revanche -> table libérée (FREE, sièges vides, snapshot rediffusé)', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000);
    h.mgr.battleExec(A, 'ls | grep secret', 5000);
    h.mgr.tick(5000 + 2200 + 100); // -> RESULT à ~7300, resultEndsAt = 7300 + 20000
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('RESULT');
    h.rooms.length = 0;
    h.mgr.tick(7300 + 20_000 + 100);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('FREE');
    expect(lastUpdate(h, 'linux_lab:1')!.d.seats).toEqual([null, null]);
    expect(h.rooms.some((m) => m.t === 'room:snapshot' && m.roomId === 'linux_lab')).toBe(true);
    expect(h.world.tableSeats.get('linux_lab:1')).toEqual({ side1: null, side2: null });
  });

  it('un joueur qui part (stand) pendant le RESULT casse la revanche : table WAITING', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000);
    h.mgr.battleExec(A, 'ls | grep secret', 5000);
    h.mgr.tick(7300);
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('RESULT');
    h.mgr.rematch(A, true, 8000);
    h.mgr.stand(B, 8100); // B se lève : plus de revanche
    expect(lastUpdate(h, 'linux_lab:1')!.d.phase).toBe('WAITING');
    expect(lastUpdate(h, 'linux_lab:1')!.d.seats[1]).toBeNull();
    h.mgr.tick(8100 + 3000);
    expect(sentTo(h, A, 'battle:start').length).toBe(1); // toujours un seul combat (le premier)
  });

  it('battleStateFor renvoie l\'état du combat en cours (reprise après reconnexion, welcome.battle)', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    expect(h.mgr.battleStateFor(A)).toBeNull();
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000);
    const st = h.mgr.battleStateFor(A)!;
    expect(st.phase).toBe('FIGHT');
    expect(st.p1.userId).toBe(A);
    expect(h.mgr.battleStateFor(C)).toBeNull();
  });

  it('battle:type met à jour le prompt et peut déclencher un jab (événement v2 avec domaine/os)', () => {
    const h = makeHarness();
    h.world.addPlayer(user(A), 'hall', 0);
    h.world.addPlayer(user(B), 'hall', 0);
    placeAtSeat(h.world, A, 'linux_lab:1', 1);
    placeAtSeat(h.world, B, 'linux_lab:1', 2);
    h.mgr.sit(A, 'linux_lab:1', 1, 1000);
    h.mgr.sit(B, 'linux_lab:1', 2, 1000);
    h.mgr.tick(4000);
    h.mgr.battleType(A, 'ls', 5000); // premier token valide -> jab imm�diat
    let st = [...h.sent].reverse().find((m) => m.t === 'battle:state')!.d;
    expect(st.p1.prompt).toBe('ls');
    const jab = [...h.sent].reverse().find((m) => m.t === 'battle:event' && m.d.k === 'jab');
    expect(jab).toBeDefined();
    expect(jab!.d.side).toBe(1);
    expect(jab!.d.domain).toBeDefined();
    st = [...h.sent].reverse().find((m) => m.t === 'battle:state')!.d;
    expect(st.p2.hp).toBeLessThan(30);
  });
});
