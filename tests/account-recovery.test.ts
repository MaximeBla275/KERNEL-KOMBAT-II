// I4 / I5 — codes de secours, mot de passe, export et suppression, sur de vraies requêtes HTTP et WebSocket.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import WebSocket from 'ws';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const previous = { data: process.env.DATA_DIR, secret: process.env.SESSION_SECRET };
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk2-recovery-'));
process.env.DATA_DIR = dataDir;
process.env.SESSION_SECRET = 'local-test-session-secret';
const { registerAuthRoutes } = await import('../server/http/auth.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { getUsers, initUsers } = await import('../server/store/users.ts');
const { DELETED_OPPONENT, DELETION_GRACE_MS, purgeDeletedAccounts, withoutExpiredAccounts } = await import('../server/store/deletion.ts');
const { consumeRecoveryCode, createRecovery, normalizeRecoveryCode } = await import('../server/store/recovery.ts');
const { LOCK_MS, LoginGuard, MAX_FAILURES } = await import('../server/http/loginGuard.ts');
const { DELETE_CONFIRMATION } = await import('../src/shared/account.ts');
const { updateJournal } = await import('../server/moderation/store.ts');
const { getWorld } = await import('../server/world/world.ts');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol/version.ts');

// Beaucoup de calculs scrypt : le délai par défaut est trop court quand la machine est chargée.
vi.setConfig({ testTimeout: 20_000 });
const usersFile = path.join(dataDir, 'users.json');
const password = 'mot-de-passe-de-test';
let server: http.Server;
let base: string;

beforeAll(() => initUsers());
// Un serveur neuf par test : les limites de débit par IP et par compte repartent de zéro.
beforeEach(async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  registerAuthRoutes(app);
  server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = '127.0.0.1:' + (server.address() as { port: number }).port;
});
afterEach(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});
afterAll(() => {
  fs.rmSync(dataDir, { recursive: true, force: true });
  for (const [k, v] of [['DATA_DIR', previous.data], ['SESSION_SECRET', previous.secret]] as const) {
    if (v === undefined) delete process.env[k]; else process.env[k] = v;
  }
});

async function call(method: string, url: string, body?: unknown, token?: string, ip?: string) {
  const response = await fetch(`http://${base}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(ip ? { 'X-Forwarded-For': ip } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}

// Une adresse par compte : la modération limite les inscriptions en série depuis la même.
let address = 0;
async function register(username: string) {
  const { status, body } = await call('POST', '/api/auth/register', { username, password, rulesAccepted: true }, undefined, `10.0.0.${++address}`);
  expect(status).toBe(201);
  return body as { token: string; user: { id: string }; recoveryCodes: string[] };
}
const login = (username: string, pass = password) => call('POST', '/api/auth/login', { username, password: pass });
const me = (token: string) => call('GET', '/api/auth/me', undefined, token);

/** Entre dans le monde ; `closed` donne le code de fermeture de la connexion. */
async function enterWorld(token: string): Promise<{ ws: WebSocket; closed: Promise<number> }> {
  const ws = new WebSocket(`ws://${base}/ws`);
  const closed = new Promise<number>((resolve) => ws.on('close', (code) => resolve(code)));
  await new Promise<void>((resolve, reject) => {
    ws.on('error', reject);
    ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', d: { token, protocol: PROTOCOL_VERSION, resume: false } })));
    ws.on('message', (raw) => { if (JSON.parse(String(raw)).t === 'welcome') resolve(); });
  });
  return { ws, closed };
}

describe('codes de secours', () => {
  it('accepte une saisie approximative mais pas une autre forme', () => {
    const { codes, stored } = createRecovery();
    expect(new Set(codes).size).toBe(8);
    for (const code of codes) expect(code).toMatch(/^KK-[2-9A-HJKMNP-TV-Z]{4}-[2-9A-HJKMNP-TV-Z]{4}$/);
    expect(consumeRecoveryCode(stored, ` ${codes[3].toLowerCase().replaceAll('-', ' ')} `)?.hashes).toHaveLength(7);
    for (const bad of [undefined, 42, '', 'KK-0000-0000', codes[0].slice(0, -1), codes[0] + 'A', 'x'.repeat(10_000)]) {
      expect(normalizeRecoveryCode(bad)).toBeNull();
      expect(consumeRecoveryCode(stored, bad)).toBeNull();
    }
    expect(consumeRecoveryCode(undefined, codes[0])).toBeNull();
  });

  it('un code change le mot de passe une seule fois et ferme les anciennes sessions', async () => {
    const { token, recoveryCodes } = await register('Oublieux');
    const disk = fs.readFileSync(usersFile, 'utf8');
    for (const code of recoveryCodes) expect(disk).not.toContain(code.slice(3).replace('-', ''));
    const { closed } = await enterWorld(token);

    const recover = (code: string, newPassword: string) => call('POST', '/api/auth/recover', { username: 'oublieux', code, newPassword });
    expect((await recover(recoveryCodes[0], 'court')).status).toBe(400);
    const first = await recover(recoveryCodes[0], 'nouveau-secret-1');
    expect(first).toMatchObject({ status: 200, body: { recoveryCodesLeft: 7 } });
    expect(await closed).toBe(4001);
    expect((await recover(recoveryCodes[0], 'nouveau-secret-2')).status).toBe(401);
    expect((await me(token)).status).toBe(401);
    expect((await me(first.body.token)).body.recoveryCodesLeft).toBe(7);
    expect((await login('Oublieux')).status).toBe(401);
    expect((await login('Oublieux', 'nouveau-secret-1')).status).toBe(200);
  });

  it('la régénération demande le mot de passe et invalide les anciens codes', async () => {
    const { token, recoveryCodes } = await register('Regenere');
    expect((await call('POST', '/api/account/recovery-codes', { password: 'faux' }, token)).status).toBe(403);
    const renewed = await call('POST', '/api/account/recovery-codes', { password }, token);
    expect(renewed.body.recoveryCodes).toHaveLength(8);
    const recover = (code: string) => call('POST', '/api/auth/recover', { username: 'Regenere', code, newPassword: 'nouveau-secret' });
    expect((await recover(recoveryCodes[1])).status).toBe(401);
    expect((await recover(renewed.body.recoveryCodes[1])).status).toBe(200);
  });
});

describe('limite d’essais par compte', () => {
  it('mots de passe et codes faux partagent le même compteur', async () => {
    const { token, recoveryCodes } = await register('Cible');
    for (let i = 0; i < MAX_FAILURES; i++) {
      const attempt = i % 2 ? await login('cible', 'faux') : await call('POST', '/api/auth/recover', { username: 'CIBLE', code: 'KK-2222-2222', newPassword: 'nouveau-secret' });
      expect(attempt.status).toBe(401);
    }
    expect(await login('Cible')).toMatchObject({ status: 429, body: { error: 'Trop de tentatives. Réessaie dans 15 minutes.' } });
    // Un inconnu a bloqué la connexion : le propriétaire garde sa session et ses codes.
    expect((await call('POST', '/api/account/password', { password, newPassword: 'secret-du-proprietaire' }, token)).status).toBe(200);
    expect((await call('POST', '/api/auth/recover', { username: 'Cible', code: recoveryCodes[0], newPassword: 'nouveau-secret' })).status).toBe(200);
    expect((await login('Cible', 'nouveau-secret')).status).toBe(200);
  });

  it('une session volée ne permet pas d’essayer des mots de passe à l’infini', async () => {
    const { token } = await register('Vole');
    const attempt = (pass: string) => call('POST', '/api/account/recovery-codes', { password: pass }, token);
    for (let i = 0; i < MAX_FAILURES; i++) expect((await attempt('faux')).status).toBe(403);
    expect((await attempt(password)).status).toBe(429);
    expect((await login('Vole')).status).toBe(200);
  });

  it('se débloque après 15 minutes et repart de zéro après une réussite', () => {
    const guard = new LoginGuard();
    for (let i = 0; i < MAX_FAILURES; i++) guard.fail('A', 1000);
    expect(guard.waitMinutes('a', 1000)).toBe(15);
    expect(guard.waitMinutes('b', 1000)).toBe(0);
    expect(guard.waitMinutes('a', 1000 + LOCK_MS)).toBe(0);
    guard.fail('a', 1000 + LOCK_MS);
    expect(guard.waitMinutes('a', 1000 + LOCK_MS)).toBe(0);
    for (let i = 0; i < MAX_FAILURES - 1; i++) guard.fail('c', 0);
    guard.succeed('C');
    guard.fail('c', 0);
    expect(guard.waitMinutes('c', 0)).toBe(0);
  });
});

describe('mon compte', () => {
  it('le changement de mot de passe garde cet appareil et déconnecte les autres', async () => {
    const { token } = await register('Prudent');
    const change = (body: unknown) => call('POST', '/api/account/password', body, token);
    expect((await change({ password: 'faux', newPassword: 'nouveau-secret' })).status).toBe(403);
    expect((await change({ password, newPassword: 'court' })).status).toBe(400);
    const changed = await change({ password, newPassword: 'nouveau-secret' });
    expect(changed.status).toBe(200);
    expect((await me(token)).status).toBe(401);
    expect((await me(changed.body.token)).status).toBe(200);
  });

  it('l’export contient les données du joueur sans secret', async () => {
    const { token, user, recoveryCodes } = await register('Curieux');
    expect((await call('GET', '/api/account/export')).status).toBe(401);
    const { status, body } = await call('GET', '/api/account/export', undefined, token);
    expect(status).toBe(200);
    expect(body).toMatchObject({ account: { id: user.id, username: 'Curieux' }, stats: { wins: 0, losses: 0 }, recentTableMatches: [] });
    const stored = getUsers().find((u) => u.id === user.id)!;
    const text = JSON.stringify(body);
    for (const secret of [stored.passwordHash, stored.recovery!.salt, stored.recovery!.hashes[0], recoveryCodes[0], token]) {
      expect(text).not.toContain(secret);
    }
  });

  it('la suppression coupe l’accès, une reconnexion avant 7 jours restaure le compte', async () => {
    const { token, user } = await register('Parti');
    const remove = (body: unknown) => call('DELETE', '/api/account', body, token);
    expect((await remove({ password, confirmation: 'oui' })).status).toBe(400);
    expect((await remove({ password: 'faux', confirmation: DELETE_CONFIRMATION })).status).toBe(403);
    const { closed } = await enterWorld(token);
    expect((await remove({ password, confirmation: DELETE_CONFIRMATION })).status).toBe(200);
    expect(await closed).toBe(4001);
    expect((await me(token)).status).toBe(401);

    initUsers(); // redémarrage : la demande et la révocation sont bien sur le disque
    expect((await me(token)).status).toBe(401);
    expect(purgeDeletedAccounts(Date.now())).toBe(0);
    const back = await login('Parti');
    expect(back).toMatchObject({ status: 200, body: { restored: true, user: { id: user.id } } });
    expect((await login('Parti')).body).not.toHaveProperty('restored');
    expect(purgeDeletedAccounts(Date.now() + DELETION_GRACE_MS)).toBe(0);
  });

  it('retire le joueur du monde sans attendre son navigateur, et oublie ses messages', async () => {
    const { token, user } = await register('Muet_Reseau');
    const { ws } = await enterWorld(token);
    ws.send(JSON.stringify({ t: 'room:chat', d: { text: 'message à oublier' } }));
    const world = getWorld();
    const said = () => [...world.chatLog.values()].flat().some((m) => m.userId === user.id);
    await vi.waitFor(() => expect(said()).toBe(true));
    ws.pause(); // le client ne répond plus : il n'accusera jamais réception de la fermeture
    expect((await call('DELETE', '/api/account', { password, confirmation: DELETE_CONFIRMATION }, token)).status).toBe(200);
    expect(world.getPlayer(user.id)).toBeNull();
    expect(said()).toBe(false);
    ws.terminate();
  });

  it('récupérer un compte en cours de suppression annonce sa restauration', async () => {
    const { token, recoveryCodes } = await register('Indecis');
    await call('DELETE', '/api/account', { password, confirmation: DELETE_CONFIRMATION }, token);
    const back = await call('POST', '/api/auth/recover', { username: 'Indecis', code: recoveryCodes[2], newPassword: 'nouveau-secret' });
    expect(back).toMatchObject({ status: 200, body: { restored: true } });
    expect((await me(back.body.token)).status).toBe(200);
  });

  it('après 7 jours la connexion est impossible et le pseudo redevient libre', async () => {
    const { token, user } = await register('Efface');
    await call('DELETE', '/api/account', { password, confirmation: DELETE_CONFIRMATION }, token);
    getUsers().find((u) => u.id === user.id)!.deletionRequestedAt! -= DELETION_GRACE_MS;
    expect((await login('Efface')).status).toBe(401);
    expect(fs.readFileSync(usersFile, 'utf8')).not.toContain(user.id);
    expect((await register('Efface')).user.id).not.toBe(user.id);
  });

  it('un disque en panne n’efface rien et ne change rien', async () => {
    const { token, user } = await register('Panne');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rename = vi.spyOn(fs, 'renameSync').mockImplementation(() => { throw new Error('ENOSPC'); });
    try {
      expect((await call('DELETE', '/api/account', { password, confirmation: DELETE_CONFIRMATION }, token)).status).toBe(503);
      expect((await call('POST', '/api/account/password', { password, newPassword: 'nouveau-secret' }, token)).status).toBe(503);
      getUsers().find((u) => u.id === user.id)!.deletionRequestedAt = 0;
      expect(purgeDeletedAccounts(DELETION_GRACE_MS)).toBe(0);
      expect(getUsers().some((u) => u.id === user.id)).toBe(true);
    } finally { rename.mockRestore(); log.mockRestore(); }
    expect((await me(token)).status).toBe(200);
  });

  it('l’adversaire garde son duel, sans le nom du compte effacé', () => {
    const match = (id: string, opponent: string, opponentId?: string) => ({ id, opponent, opponentId, playedAt: 1, roundsFor: 2, roundsAgainst: 0, outcome: 'win' as const, reason: 'KO' as const });
    const sample = getUsers()[0];
    const gone = { ...sample, id: 'usr_parti', username: 'Parti', displayName: 'Le Parti', deletionRequestedAt: 0, recentTableMatches: [match('ancien', 'Témoin')] };
    const witness = { ...sample, id: 'usr_temoin', username: 'Témoin', displayName: 'Témoin', deletionRequestedAt: undefined, recentTableMatches: [
      match('ancien', 'Parti'), match('recent', 'Parti', 'usr_parti'), match('autre', 'Parti', 'usr_homonyme'), match('orphelin', 'Le Parti'), match('inconnu', 'Quelqu’un'),
    ] };
    expect(withoutExpiredAccounts([gone, witness], DELETION_GRACE_MS - 1)).toHaveLength(2);
    const [kept, ...rest] = withoutExpiredAccounts([gone, witness], DELETION_GRACE_MS);
    expect(rest).toEqual([]);
    expect(kept.recentTableMatches!.map((m) => m.opponent)).toEqual([DELETED_OPPONENT, DELETED_OPPONENT, 'Parti', DELETED_OPPONENT, 'Quelqu’un']);
    // Un autre joueur porte ce nom : impossible de savoir qui était l'adversaire, l'entrée ne change pas.
    const namesake = { ...witness, id: 'usr_autre', displayName: 'Le Parti', recentTableMatches: [] };
    const [unsure] = withoutExpiredAccounts([gone, witness, namesake], DELETION_GRACE_MS);
    expect(unsure.recentTableMatches![3].opponent).toBe('Le Parti');
    expect(kept.recentTableMatches![0]).toMatchObject({ outcome: 'win', roundsFor: 2 });
  });
});

describe('avec la modération', () => {
  it('un banni ne revient ni par mot de passe ni par code de secours, et garde son code', async () => {
    const { token, user, recoveryCodes } = await register('Banni');
    updateJournal(Date.now(), (journal) => {
      journal.players[user.id] = { ban: { at: Date.now(), until: Date.now() + 60_000, reason: 'test', byName: 'Modo', byRole: 'moderator' } };
    });
    const recover = () => call('POST', '/api/auth/recover', { username: 'Banni', code: recoveryCodes[0], newPassword: 'nouveau-secret' });
    expect((await login('Banni')).status).toBe(403);
    expect((await recover()).status).toBe(403);
    expect((await call('GET', '/api/account/export', undefined, token)).status).toBe(401);
    expect(getUsers().find((u) => u.id === user.id)!.recovery!.hashes).toHaveLength(8);
  });
});
