// Tests unitaires D6 : coupure et retour d'un combattant à une table (temps simulé, sans WebSocket).
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';

// DATA_DIR isolé AVANT d'importer la config du serveur
process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'kk2-d6-unit-'));
process.env.SESSION_SECRET = 'test-secret-d6';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadAllMaps } from '../server/world/mapData.ts';
import { World } from '../server/world/world.ts';
import { initTableManager, resetTableManagerForTests, type TableManager } from '../server/tables/tableManager.ts';
import { initUsers, getUsers } from '../server/store/users.ts';
import { parseServerMessage } from '../src/shared/protocol/messages.ts';
import type { BattleOptions } from '../src/shared/combat/rules.ts';

const A = 'usr_aaaaaaaaaaaaaaaa';
const B = 'usr_bbbbbbbbbbbbbbbb';
const C = 'usr_cccccccccccccccc';
const TABLE = 'linux_lab:1';
const T0 = 4000; // début du combat
const LONG: BattleOptions = { baseHp: 500, roundTimeSec: 30, roundsToWin: 2, maxRounds: 3 };
const SHORT: BattleOptions = { baseHp: 30, roundTimeSec: 30, roundsToWin: 1, maxRounds: 1 };
const KO_CMD = 'ls | grep secret'; // > 30 dégâts

interface Msg { to: string; t: string; d: any }
interface Duel { world: World; mgr: TableManager; sent: Msg[]; rooms: Msg[]; removed: string[] }

function startDuel(battleOptions: BattleOptions = LONG): Duel {
  const world = new World(loadAllMaps());
  const sent: Msg[] = [];
  const rooms: Msg[] = [];
  const removed: string[] = [];
  const mgr = initTableManager(world, {
    sendToUser: (to, t, d) => sent.push({ to, t, d }),
    broadcastRoom: (to, t, d) => rooms.push({ to, t, d }),
    removePlayer: (userId) => { removed.push(userId); world.removePlayer(userId); },
  }, { countdownMs: 3000, resultMs: 20_000, battleOptions });
  const seats = world.mapOf('linux_lab').tables.find((t) => t.tableId === TABLE)!.seats;
  for (const [id, side] of [[A, 1], [B, 2], [C, null]] as const) {
    const p = world.addPlayer({ id, name: `name-${id.slice(-4)}`, avatar: 'linus', color: '#fff', title: 't' }, 'linux_lab', 0);
    if (side) Object.assign(p, { x: seats.find((s) => s.side === side)!.x, y: seats.find((s) => s.side === side)!.y });
  }
  expect(mgr.sit(A, TABLE, 1, 1000).ok).toBe(true);
  expect(mgr.sit(B, TABLE, 2, 1000).ok).toBe(true);
  mgr.tick(T0);
  expect(mgr.battleStateFor(A)!.phase).toBe('FIGHT');
  sent.length = 0;
  rooms.length = 0;
  return { world, mgr, sent, rooms, removed };
}

/** Fait passer le temps comme la boucle serveur (10 Hz), bornes comprises. */
function run(h: Duel, from: number, to: number): void {
  for (let now = from; now <= to; now += 100) h.mgr.tick(now);
}

const got = (h: Duel, to: string, t: string, k?: string) =>
  h.sent.filter((m) => m.to === to && m.t === t && (!k || m.d.k === k)).map((m) => m.d);
const table = (h: Duel) => h.mgr.tableView(TABLE)!;
const profile = (id: string) => getUsers().find((u) => u.id === id)!;

beforeAll(() => initUsers());

beforeEach(() => {
  resetTableManagerForTests();
  getUsers().length = 0;
  for (const id of [A, B, C]) {
    getUsers().push({
      id, username: `name-${id.slice(-4)}`, passwordHash: 'x', avatarId: 'linus', title: 't', bio: '', color: '#fff',
      preferredShell: 'linux', wins: 0, losses: 0, commandsRun: 0, createdAt: 0,
    });
  }
});

afterAll(() => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));

describe('bannière de début de manche', () => {
  const banner = (h: Duel) => h.mgr.battleStateFor(A)!.banner;

  it('s’efface après 1,5 s de combat, à chaque manche ; celles de fin restent', () => {
    const h = startDuel({ ...SHORT, baseHp: 10, roundsToWin: 2, maxRounds: 3 });
    run(h, T0 + 100, T0 + 1400);
    expect(banner(h)).toMatch(/^ROUND 1/);
    expect(got(h, B, 'battle:state').every((s) => s.banner !== null)).toBe(true);
    h.mgr.tick(T0 + 1500);
    expect(got(h, B, 'battle:state').at(-1)!.banner).toBeNull(); // diffusé sans attendre le chrono
    h.mgr.battleExec(A, KO_CMD, T0 + 2000);
    run(h, T0 + 2100, T0 + 4100);
    expect(banner(h)).toMatch(/^K\.O\./);
    run(h, T0 + 4200, T0 + 5300);
    expect(h.mgr.battleStateFor(A)).toMatchObject({ phase: 'FIGHT', round: 2 });
    expect(banner(h)).toMatch(/^ROUND 2/);
    run(h, T0 + 5400, T0 + 7000);
    expect(banner(h)).toBeNull();
    h.mgr.battleExec(A, KO_CMD, T0 + 12_000);
    run(h, T0 + 12_100, T0 + 16_000);
    expect(got(h, B, 'battle:end')).toHaveLength(1);
    expect(got(h, B, 'battle:state').at(-1)!.banner).toMatch(/^VICTOIRE/);
  });

  it('la pause ne compte pas dans les 1,5 s', () => {
    const h = startDuel();
    h.mgr.disconnect(A, T0 + 1000);
    run(h, T0 + 1100, T0 + 8900);
    expect(banner(h)).toMatch(/^ROUND 1/);
    h.mgr.reconnect(A, T0 + 9000);
    run(h, T0 + 9000, T0 + 9400);
    expect(banner(h)).toMatch(/^ROUND 1/);
    h.mgr.tick(T0 + 9500);
    expect(banner(h)).toBeNull();
  });
});

describe('D6 — coupure en plein combat', () => {
  it('met le combat en pause : siège et place gardés, événement disconnect, chrono arrêté, coups refusés', () => {
    const h = startDuel();
    run(h, T0, T0 + 5000);
    const before = h.mgr.battleStateFor(B)!;
    const place = { ...h.world.getPlayer(A)! };
    h.sent.length = 0;

    expect(h.mgr.disconnect(A, T0 + 5000)).toBe(true);
    expect(got(h, B, 'battle:event')).toEqual([{ k: 'disconnect', side: 1, graceUntil: T0 + 15_000 }]);
    expect(got(h, B, 'battle:state')[0]).toEqual({ ...before, phase: 'PAUSED', p1: { ...before.p1, connected: false } });
    expect(got(h, B, 'battle:end')).toHaveLength(0);
    expect(table(h)).toMatchObject({ phase: 'PAUSED', seats: [{ id: A }, { id: B }] });
    expect(h.world.getPlayer(A)).toMatchObject({ roomId: 'linux_lab', x: place.x, y: place.y, seat: { tableId: TABLE, side: 1 } });

    h.sent.length = 0;
    h.mgr.battleType(B, 'ls', T0 + 6000);
    h.mgr.battleExec(B, KO_CMD, T0 + 6500);
    run(h, T0 + 5100, T0 + 14_900);
    expect(h.sent).toHaveLength(0);
    expect(h.mgr.battleStateFor(B)).toEqual({ ...before, phase: 'PAUSED', p1: { ...before.p1, connected: false } });
    expect(h.mgr.checkSit(C, TABLE, 1).ok).toBe(false);
    expect(h.mgr.stand(B, T0 + 7000).ok).toBe(false);
  });

  it('retour à temps : même état, chrono et surchauffe décalés de la durée de la pause', () => {
    const h = startDuel();
    h.mgr.battleExec(A, 'ls', T0 + 3000);
    h.mgr.battleExec(A, 'pwd', T0 + 4000); // 2e commande d'affilée -> surchauffe
    run(h, T0 + 4100, T0 + 5000);
    const before = h.mgr.battleStateFor(A)!;
    expect(before.p1.overheatUntil).toBe(T0 + 4000 + 2800);
    expect(before.timer).toBe(26);

    h.mgr.disconnect(A, T0 + 5000);
    run(h, T0 + 5100, T0 + 12_900);
    h.sent.length = 0;
    const player = h.mgr.reconnect(A, T0 + 13_000); // 8 s de pause
    expect(player).toMatchObject({ roomId: 'linux_lab', seat: { tableId: TABLE, side: 1 } });
    expect(got(h, B, 'battle:event')).toEqual([{ k: 'reconnect', side: 1 }]);
    const resumed = { ...before, p1: { ...before.p1, overheatUntil: before.p1.overheatUntil + 8000 } };
    expect(h.mgr.battleStateFor(A)).toEqual(resumed);
    expect(got(h, B, 'battle:state')).toEqual([resumed]);
    expect(table(h).phase).toBe('FIGHT');

    // la surchauffe dure encore 1,8 s, pas une milliseconde de moins
    const hits = () => got(h, B, 'battle:event', 'hit').length;
    h.mgr.battleExec(A, 'whoami', T0 + 13_000 + 1799);
    expect(hits()).toBe(0);
    h.mgr.battleExec(A, 'whoami', T0 + 13_000 + 1800);
    expect(hits()).toBe(1);
    // la manche de 30 s finit à 38 s d'horloge
    run(h, T0 + 14_900, T0 + 37_900);
    expect(h.mgr.battleStateFor(A)).toMatchObject({ phase: 'FIGHT', timer: 1 });
    run(h, T0 + 38_000, T0 + 39_000);
    expect(h.mgr.battleStateFor(A)!.phase).toBe('ROUND_END');
  });

  it('la durée de frappe mesurée ne compte pas la pause (même bonus de vitesse)', () => {
    const damage = (pauseMs: number, typingMs: number) => {
      const h = startDuel();
      h.mgr.battleType(B, 'l', T0 + 1000);
      if (pauseMs) {
        h.mgr.disconnect(A, T0 + 1200);
        h.mgr.reconnect(A, T0 + 1200 + pauseMs);
      }
      h.mgr.battleExec(B, KO_CMD, T0 + 1000 + pauseMs + typingMs);
      return got(h, A, 'battle:event', 'hit')[0].dmg as number;
    };
    expect(damage(0, 1000)).toBeGreaterThan(damage(0, 9000)); // le bonus existe bien
    expect(damage(8000, 1000)).toBe(damage(0, 1000));
  });

  it('pas revenu en 10 s : battle:end DISCONNECT, victoire de l’autre, joueur coupé retiré', () => {
    const h = startDuel();
    h.mgr.disconnect(A, T0 + 1000);
    run(h, T0 + 1100, T0 + 10_900);
    expect(got(h, B, 'battle:end')).toHaveLength(0);
    h.mgr.tick(T0 + 11_000);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 2, reason: 'DISCONNECT' }]);
    expect(got(h, B, 'battle:state').at(-1)!.phase).toBe('MATCH_OVER');
    expect(h.removed).toEqual([A]);
    expect(h.world.getPlayer(A)).toBeNull();
    expect(table(h)).toMatchObject({ phase: 'RESULT', seats: [null, { id: B }] });
    expect(profile(A)).toMatchObject({ wins: 0, losses: 1, recentTableMatches: [{ reason: 'DISCONNECT', outcome: 'loss' }] });
    expect(profile(B)).toMatchObject({ wins: 1, losses: 0, recentTableMatches: [{ reason: 'DISCONNECT', outcome: 'win' }] });
    expect(h.mgr.reconnect(A, T0 + 11_100)).toBeNull(); // trop tard
    run(h, T0 + 11_100, T0 + 31_100);
    expect(table(h)).toMatchObject({ phase: 'FREE', seats: [null, null] });
  });

  it('les deux coupés : combat annulé sans statistique ni historique, table libérée', () => {
    const h = startDuel();
    h.mgr.setWatch(C, TABLE, true, T0);
    h.mgr.battleExec(A, 'ls', T0 + 500);
    h.mgr.disconnect(A, T0 + 1000);
    expect(h.mgr.disconnect(B, T0 + 4000)).toBe(true);
    expect(h.mgr.battleStateFor(A)).toBeNull();
    expect(table(h)).toMatchObject({ phase: 'FREE', seats: [null, null] });
    expect(h.removed.sort()).toEqual([A, B]);
    run(h, T0 + 4100, T0 + 40_000);
    for (const id of [A, B]) {
      expect(profile(id)).toMatchObject({ wins: 0, losses: 0, commandsRun: 0 });
      expect(profile(id).recentTableMatches).toBeUndefined();
    }
    // le spectateur est prévenu une seule fois que le combat s'arrête, sans vainqueur
    expect(got(h, C, 'battle:end')).toMatchObject([{ winner: 0, reason: 'DISCONNECT' }]);
  });

  it('second onglet sans coupure : aucun événement, le combat et la place ne bougent pas', () => {
    const h = startDuel();
    const before = h.mgr.battleStateFor(A);
    const player = h.world.getPlayer(A);
    expect(h.mgr.reconnect(A, T0 + 500)).toBe(player);
    expect(h.sent).toHaveLength(0);
    expect(h.mgr.battleStateFor(A)).toEqual(before);
  });

  it('forfait de l’adversaire resté en ligne pendant la pause : le joueur coupé gagne', () => {
    const h = startDuel();
    h.mgr.disconnect(A, T0 + 1000);
    expect(h.mgr.battleForfeit(B, T0 + 2000).ok).toBe(true);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 1, reason: 'FORFEIT' }]);
    expect(profile(A)).toMatchObject({ wins: 1, losses: 0 });
    expect(h.removed).toEqual([A]);
    run(h, T0 + 2100, T0 + 15_000); // l'ancienne échéance ne produit pas un second résultat
    expect(got(h, B, 'battle:end')).toHaveLength(1);
  });

  it('coupure entre deux manches : la manche suivante attend le retour', () => {
    const h = startDuel({ ...SHORT, roundsToWin: 2, maxRounds: 3 });
    h.mgr.battleExec(A, KO_CMD, T0 + 1000); // K.O. -> ROUND_END jusqu'à T0 + 3200
    h.mgr.disconnect(B, T0 + 2000);
    run(h, T0 + 2100, T0 + 9900);
    expect(h.mgr.battleStateFor(A)).toMatchObject({ phase: 'PAUSED', round: 1, p1: { rounds: 1 } });
    h.mgr.reconnect(B, T0 + 10_000);
    run(h, T0 + 10_000, T0 + 11_100);
    expect(h.mgr.battleStateFor(A)).toMatchObject({ phase: 'ROUND_END', round: 1 });
    run(h, T0 + 11_200, T0 + 12_300);
    expect(h.mgr.battleStateFor(A)).toMatchObject({ phase: 'FIGHT', round: 2 });
  });

  it('coupure après la manche décisive : le vainqueur garde sa victoire par K.O.', () => {
    const h = startDuel(SHORT);
    h.mgr.battleExec(A, KO_CMD, T0 + 1000);
    expect(h.mgr.disconnect(A, T0 + 1500)).toBe(true);
    expect(h.mgr.battleStateFor(B)).toMatchObject({ phase: 'ROUND_END', p1: { connected: false } });
    run(h, T0 + 1600, T0 + 4500);
    expect(got(h, B, 'battle:event', 'disconnect')).toHaveLength(0);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 1, reason: 'KO' }]);
    expect(h.removed).toEqual([A]);
    expect(table(h).phase).toBe('RESULT');
  });

  it('spectateurs : prévenus de la pause, même arrivés après, et oubliés à leur départ', () => {
    const h = startDuel();
    h.mgr.disconnect(B, T0 + 1000);
    h.mgr.setWatch(C, TABLE, true, T0 + 2000);
    expect(got(h, C, 'battle:event')).toEqual([{ k: 'disconnect', side: 2, graceUntil: T0 + 11_000 }]);
    expect(got(h, C, 'battle:state').at(-1)!.phase).toBe('PAUSED');
    h.mgr.reconnect(B, T0 + 3000);
    expect(got(h, C, 'battle:event').at(-1)).toEqual({ k: 'reconnect', side: 2 });
    expect(table(h).spectators).toBe(1);
    expect(h.mgr.disconnect(C, T0 + 3500)).toBe(false); // un spectateur coupé n'arrête rien
    h.mgr.dropSpectator(C);
    expect(table(h)).toMatchObject({ phase: 'FIGHT', spectators: 0 });
  });

  it('hors combat (compte à rebours, résultat), la coupure n’ouvre pas de délai de grâce', () => {
    const h = startDuel(SHORT);
    h.mgr.battleExec(A, KO_CMD, T0 + 1000);
    run(h, T0 + 1100, T0 + 4500);
    expect(table(h).phase).toBe('RESULT');
    expect(h.mgr.disconnect(A, T0 + 5000)).toBe(false);
    h.mgr.rematch(A, true, T0 + 5000);
    h.mgr.rematch(B, true, T0 + 5000);
    expect(table(h).phase).toBe('COUNTDOWN');
    expect(h.mgr.disconnect(A, T0 + 5500)).toBe(false);
  });

  /** Coupe un joueur puis le fait revenir `ms` plus tard ; rend l'heure de retour. */
  function cut(h: Duel, id: string, from: number, ms: number): number {
    h.mgr.disconnect(id, from);
    run(h, from + 100, from + ms - 100);
    expect(h.mgr.reconnect(id, from + ms), `retour de ${id}`).not.toBeNull();
    return from + ms;
  }
  const graceOf = (h: Duel, to: string) => got(h, to, 'battle:event', 'disconnect').at(-1)!.graceUntil;

  it('deux coupures courtes : chacune a droit à 10 s, seul le temps de pause est décompté', () => {
    const h = startDuel();
    const back = cut(h, A, T0 + 1000, 3000);
    run(h, back + 100, back + 5000); // le temps joué ne coûte rien
    h.mgr.disconnect(A, back + 5000);
    expect(graceOf(h, B)).toBe(back + 15_000);
    expect(h.mgr.reconnect(A, back + 7000)).not.toBeNull();
    expect(h.mgr.battleStateFor(A)!.phase).toBe('FIGHT');
    expect(got(h, B, 'battle:end')).toHaveLength(0);
  });

  it('budget de 30 s par match : délai raccourci, puis défaite immédiate sans pause', () => {
    const h = startDuel();
    let now = T0 + 1000;
    for (let i = 0; i < 3; i++) now = cut(h, A, now, 9000) + 500; // 27 s de pause
    h.mgr.disconnect(A, now);
    expect(graceOf(h, B)).toBe(now + 3000); // le plus petit des deux restes
    expect(h.mgr.reconnect(A, now + 3000)).not.toBeNull(); // budget consommé en entier
    now += 3500;

    h.sent.length = 0;
    h.rooms.length = 0;
    expect(h.mgr.disconnect(A, now)).toBe(true);
    expect(got(h, B, 'battle:event')).toHaveLength(0);
    expect(got(h, B, 'battle:state').map((s) => s.phase)).toEqual(['MATCH_OVER']);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 2, reason: 'DISCONNECT' }]);
    expect(h.rooms.some((m) => m.d.phase === 'PAUSED')).toBe(false);
    expect(h.removed).toEqual([A]);
    expect(table(h)).toMatchObject({ phase: 'RESULT', seats: [null, { id: B }] });
    expect(profile(A)).toMatchObject({ wins: 0, losses: 1 });
    expect(profile(B)).toMatchObject({ wins: 1, losses: 0 });
  });

  it('pas revenu avant la fin du budget : défaite à l’échéance raccourcie', () => {
    const h = startDuel();
    let now = T0 + 1000;
    for (let i = 0; i < 3; i++) now = cut(h, A, now, 9000) + 500;
    h.mgr.disconnect(A, now);
    run(h, now + 100, now + 2900);
    expect(got(h, B, 'battle:end')).toHaveLength(0);
    h.mgr.tick(now + 3000);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 2, reason: 'DISCONNECT' }]);
  });

  it('les coupures d’un joueur n’entament pas le budget de l’adversaire', () => {
    const h = startDuel();
    let now = T0 + 1000;
    for (let i = 0; i < 3; i++) now = cut(h, A, now, 10_000) + 500; // A n'a plus rien
    h.mgr.disconnect(B, now);
    expect(graceOf(h, A)).toBe(now + 10_000);
    expect(h.mgr.battleStateFor(A)!.phase).toBe('PAUSED');
  });

  it('la revanche rend un budget entier', () => {
    const h = startDuel(SHORT);
    let now = T0 + 1000;
    for (let i = 0; i < 3; i++) now = cut(h, A, now, 10_000) + 500;
    h.mgr.battleExec(B, KO_CMD, now);
    run(h, now + 100, now + 4000);
    expect(table(h).phase).toBe('RESULT');
    h.mgr.rematch(A, true, now + 4000);
    h.mgr.rematch(B, true, now + 4000);
    run(h, now + 4100, now + 7500);
    expect(h.mgr.battleStateFor(A)!.phase).toBe('FIGHT');
    h.mgr.disconnect(A, now + 8000);
    expect(h.mgr.battleStateFor(B)!.phase).toBe('PAUSED');
    expect(graceOf(h, B)).toBe(now + 18_000);
  });

  it('manche décisive finie : même sans budget, le vainqueur coupé garde sa victoire', () => {
    const h = startDuel(SHORT);
    let now = T0 + 1000;
    for (let i = 0; i < 3; i++) now = cut(h, A, now, 10_000) + 500;
    h.mgr.battleExec(A, KO_CMD, now);
    h.mgr.disconnect(A, now + 500);
    run(h, now + 600, now + 4000);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 1, reason: 'KO' }]);
  });

  it('les messages de pause respectent le protocole v2', () => {
    const h = startDuel();
    h.mgr.disconnect(A, T0 + 1000);
    h.mgr.reconnect(A, T0 + 2000);
    h.mgr.disconnect(A, T0 + 3000);
    h.mgr.disconnect(B, T0 + 3000);
    for (const m of [...h.sent, ...h.rooms]) {
      expect(parseServerMessage(JSON.stringify({ t: m.t, d: m.d })).ok, m.t).toBe(true);
    }
  });
});

describe('abandon une fois le match décidé', () => {
  it.each([
    { who: 'le vainqueur', leaver: A },
    { who: 'le perdant', leaver: B },
  ])('$who part avant l’écran de résultat : le K.O. reste acquis', ({ leaver }) => {
    const h = startDuel(SHORT);
    h.mgr.battleExec(A, KO_CMD, T0 + 500);
    expect(h.mgr.battleForfeit(leaver, T0 + 600).ok).toBe(true);
    expect(got(h, B, 'battle:end')).toEqual([]);
    run(h, T0 + 700, T0 + 6000);
    expect(got(h, B, 'battle:end')).toMatchObject([{ winner: 1, reason: 'KO' }]);
    expect([profile(A).wins, profile(A).losses, profile(B).wins, profile(B).losses]).toEqual([1, 0, 0, 1]);
  });
});
