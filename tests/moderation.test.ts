// I1 à I3 côté serveur : rôles, sanctions, journal, inscriptions, et deux protocoles WebSocket réels.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kk2-mod-'));
process.env.DATA_DIR = dataDir;
process.env.SESSION_SECRET = 'test-secret-moderation';
process.env.NPC_LLM_ENABLED = 'false';
delete process.env.ADMIN_USERNAMES;

import express from 'express';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';

const { getUsers, hashPassword, initUsers, saveUsersToDisk, signToken } = await import('../server/store/users.ts');
const { registerAuthRoutes } = await import('../server/http/auth.ts');
const { registerModerationRoutes } = await import('../server/moderation/http.ts');
const { attachWebSocketServer } = await import('../server/net/ws.ts');
const { getWorld } = await import('../server/world/world.ts');
const { getChatHistory } = await import('../server/net/state.ts');
const { initModeration, moderateChat } = await import('../server/moderation/service.ts');
const { activeBan, activeMute, getJournal, JOURNAL_FILE, maintainJournal, RETENTION_MS, updateJournal } = await import('../server/moderation/store.ts');
const { getWordFilter, reloadWords, WORDS_FILE, WORDS_RELOAD_MS } = await import('../server/moderation/words.ts');
const { networkKey } = await import('../server/moderation/signupLimit.ts');
const { parseServerMessage } = await import('../src/shared/protocol/messages.ts');
const { maskForbiddenWords } = await import('../src/shared/moderation/textFilter.ts');
const { COMMAND_NAMES } = await import('../src/shared/moderation/commands.ts');
const { allKeys } = await import('../src/shared/content/i18n.ts');
const { REPORT_REASONS } = await import('../src/shared/moderation/reports.ts');

const PASSWORD = 'mot-de-passe-de-test';
const passwordHash = hashPassword(PASSWORD);
const MINUTE = 60_000;
const DAY = 86_400_000;
let server: http.Server;
let base = '';
let wsUrl = '';
const open: Client[] = [];

function makeUser(username: string, role: 'player' | 'moderator' | 'admin' = 'player') {
  const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
  getUsers().push({
    id, username, passwordHash, role, avatarId: 'tux', title: 'Sysadmin', bio: '', color: '#fff', preferredShell: 'linux',
    wins: 0, losses: 0, commandsRun: 0, createdAt: Date.now(), displayName: username, playerAvatarId: 'chibi',
  });
  return getUsers().at(-1)!;
}
type User = ReturnType<typeof makeUser>;

/** Client minimal : `t`/`d` en v2, `event`/`data` en v1, lus de la même façon. */
class Client {
  msgs: { t: string; d: any }[] = [];
  closed: Promise<number>;
  ws = new WebSocket(wsUrl);
  constructor(private v1: boolean) {
    open.push(this);
    this.ws.on('message', (raw) => {
      const m = JSON.parse(raw.toString());
      if (!v1) {
        const parsed = parseServerMessage(raw.toString());
        if (!parsed.ok) throw new Error(`Message serveur hors schéma : ${raw.toString().slice(0, 300)}`);
      }
      this.msgs.push(v1 ? { t: m.event, d: m.data } : m);
    });
    this.closed = new Promise((resolve) => this.ws.on('close', resolve));
  }
  send(t: string, d: unknown) { this.ws.send(JSON.stringify(this.v1 ? { event: t, data: d } : { t, d })); }
  async waitFor(t: string, match: (d: any) => boolean = () => true) {
    await vi.waitFor(() => {
      if (!this.msgs.some((m) => m.t === t && match(m.d))) throw new Error(`${t} attendu, reçu : ${JSON.stringify(this.msgs.slice(-4))}`);
    }, { timeout: 8000, interval: 15 });
    return this.msgs.find((m) => m.t === t && match(m.d))!.d;
  }
  texts(t = 'room:chat') { return this.msgs.filter((m) => m.t === t && !m.d.isSystem).map((m) => m.d.text); }
  notice(part: string) { return this.waitFor('mod:notice', (d) => d.text.includes(part)); }
}

async function join(user: User, v1 = false): Promise<Client> {
  const client = new Client(v1);
  await new Promise<void>((resolve, reject) => { client.ws.once('open', () => resolve()); client.ws.once('error', reject); });
  if (v1) client.send('auth', { token: signToken(user.id) });
  else client.send('hello', { token: signToken(user.id), protocol: 2, resume: false });
  return client;
}
async function enter(user: User): Promise<Client> {
  const client = await join(user);
  await client.waitFor('mod:state');
  return client;
}
async function enterV1(user: User): Promise<Client> {
  const client = await join(user, true);
  await client.waitFor('auth:ok');
  return client;
}

const post = (url: string, body: unknown, { token = '', ip = '203.0.113.1', method = 'POST' } = {}) => fetch(base + url, {
  method, headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip, ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(body),
});
let nextIp = 1;
const register = (username: string, extra: object = {}, ip = `198.51.100.${nextIp++}`) =>
  post('/api/auth/register', { username, password: PASSWORD, rulesAccepted: true, ...extra }, { ip });

/** Commande sans réseau : `moderateChat` ne doit rien rendre à diffuser. */
const run = (user: User, command: string, now = Date.now()) => expect(moderateChat(user.id, command, now), command).toBeNull();

beforeAll(async () => {
  initUsers();
  initModeration([]);
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json());
  registerAuthRoutes(app);
  registerModerationRoutes(app);
  server = http.createServer(app);
  attachWebSocketServer(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  base = `http://127.0.0.1:${port}`;
  wsUrl = `ws://127.0.0.1:${port}/ws`;
}, 30_000);

beforeEach(() => {
  getUsers().length = 0;
  fs.rmSync(path.dirname(JOURNAL_FILE), { recursive: true, force: true });
  initModeration([]);
  for (const log of getWorld().chatLog.values()) log.length = 0;
});
afterEach(async () => {
  for (const client of open.splice(0)) { client.ws.terminate(); await client.closed; }
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(dataDir, { recursive: true, force: true });
});

describe('textes', () => {
  it('chaque commande, motif et rôle a son texte dans fr.json', () => {
    const keys = new Set(allKeys());
    for (const name of COMMAND_NAMES) expect(keys.has(`mod.help.${name}`), name).toBe(true);
    for (const reason of REPORT_REASONS) expect(keys.has(`mod.reasons.${reason}`), reason).toBe(true);
    for (const role of ['player', 'moderator', 'admin']) expect(keys.has(`mod.roles.${role}`), role).toBe(true);
  });
});

describe('rôles', () => {
  it('ADMIN_USERNAMES nomme un compte existant et retire le rôle quand il sort de la liste', () => {
    const boss = makeUser('Boss');
    const other = makeUser('Autre', 'moderator');
    vi.spyOn(console, 'log').mockImplementationOnce(() => {});
    initModeration(['boss']);
    expect(boss.role).toBe('admin');
    expect(other.role).toBe('moderator');
    getUsers().length = 0;
    initUsers();
    expect(getUsers().find((u) => u.username === 'Boss')?.role).toBe('admin');
    initModeration([]);
    expect(getUsers().find((u) => u.username === 'Boss')?.role).not.toBe('admin');
  });

  it('un pseudo listé sans compte est réservé, y compris comme nom affiché', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    initModeration(['GrandChef']);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
    for (const name of ['GrandChef', 'grandchef', 'Grand_Chef']) expect((await register(name)).status, name).toBe(400);
    for (const displayName of ['GrandChef', 'Grand Chef', 'G.r.a.n.d chef', 'Système']) {
      expect((await register('innocent', { displayName })).status, displayName).toBe(400);
    }
    expect(getUsers()).toHaveLength(0);
  });

  it('aucune requête du client ne donne un rôle', async () => {
    const created = await (await register('Malin', { role: 'admin' })).json();
    await post('/api/profile', { role: 'admin', title: 'Root' }, { token: created.token, method: 'PATCH' });
    const user = getUsers()[0];
    expect(user.title).toBe('Root');
    expect(user.role ?? 'player').toBe('player');
    expect(created.user).not.toHaveProperty('role');
  });

  it('chaque commande de modération est refusée à un joueur, sans effet', () => {
    const player = makeUser('Joueur');
    const target = makeUser('Cible');
    for (const command of ['/warn Cible x', '/mute Cible 5m', '/unmute Cible', '/kick Cible', '/ban Cible 1d x', '/unban Cible',
      '/rename Cible', '/reports', '/whois Cible', '/announce x', '/role Joueur moderator', '/void 1', '/inconnue']) run(player, command);
    expect(getJournal().log).toEqual([]);
    expect(target.username).toBe('Cible');
    expect(player.role).toBe('player');
  });

  it('un modérateur ne touche ni un admin, ni un autre modérateur, ni lui-même', () => {
    const mod = makeUser('Modo', 'moderator');
    makeUser('Modo2', 'moderator');
    makeUser('Chef', 'admin');
    for (const name of ['Modo', 'Modo2', 'Chef']) {
      for (const command of [`/mute ${name} 5m x`, `/ban ${name} 1d x`, `/kick ${name}`, `/warn ${name} x`, `/rename ${name}`]) run(mod, command);
    }
    run(mod, '/role Modo2 player');
    run(mod, '/announce coucou');
    expect(getJournal().log).toEqual([]);
  });

  it('le bannissement définitif, ou trop long, est réservé à l’admin', () => {
    const mod = makeUser('Modo', 'moderator');
    const admin = makeUser('Chef', 'admin');
    const target = makeUser('Cible');
    run(mod, '/ban Cible perm triche');
    run(mod, '/ban Cible 365d triche');
    run(mod, '/ban Cible 7d'); // motif obligatoire
    expect(activeBan(target.id, Date.now())).toBeNull();
    run(mod, '/ban Cible 7d triche');
    expect(activeBan(target.id, Date.now())).toMatchObject({ reason: 'triche', byName: 'Modo' });
    run(admin, '/ban Cible perm récidive');
    expect(activeBan(target.id, Date.now())?.until).toBeNull();
    run(mod, '/unban Cible'); // sanction d'un admin
    run(mod, '/ban Cible 1h moins long');
    expect(activeBan(target.id, Date.now())?.until).toBeNull();
    run(admin, '/unban Cible');
    expect(activeBan(target.id, Date.now())).toBeNull();
  });

  it('/role ne fabrique jamais un admin', () => {
    const admin = makeUser('Chef', 'admin');
    const user = makeUser('Aide');
    run(admin, '/role Aide admin');
    expect(user.role).toBe('player');
    run(admin, '/role Aide moderator');
    expect(user.role).toBe('moderator');
    run(admin, '/role Chef player');
    expect(admin.role).toBe('admin');
  });

  it('refuse de deviner quand un nom affiché copie un pseudo', () => {
    const mod = makeUser('Modo', 'moderator');
    const victim = makeUser('alice');
    const troll = makeUser('troll42');
    troll.displayName = 'Alice';
    run(mod, '/mute alice 1h insultes');
    expect(activeMute(victim.id, Date.now())).toBeNull();
    run(mod, `/mute ${troll.id} 1h insultes`);
    expect(activeMute(troll.id, Date.now())).not.toBeNull();
  });
});

describe('journal', () => {
  it('garde les échéances après une relecture et les termine à l’heure', () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('Cible');
    const now = Date.now();
    run(mod, '/mute Cible 1h trop bruyant', now);
    run(mod, '/ban Cible 1d triche', now);
    initModeration([]); // relit le disque comme un redémarrage
    expect(activeMute(target.id, now)).toMatchObject({ until: now + 60 * MINUTE, reason: 'trop bruyant' });
    expect(activeMute(target.id, now + 60 * MINUTE)).toBeNull();
    expect(activeBan(target.id, now + DAY - 1)).toMatchObject({ reason: 'triche' });
    expect(activeBan(target.id, now + DAY)).toBeNull();
  });

  it('efface après un an, sauf une sanction encore active', () => {
    const admin = makeUser('Chef', 'admin');
    const target = makeUser('Cible');
    const now = Date.now();
    run(admin, '/ban Cible perm triche', now);
    updateJournal(now, (data) => data.reports.push({
      id: 1, at: now, reporterId: admin.id, reporterName: 'Chef', targetId: target.id, targetName: 'Cible',
      reason: 'triche', details: '', room: 'hall', messages: [], status: 'open',
    }));
    maintainJournal(now + RETENTION_MS - 1);
    expect([getJournal().log.length, getJournal().reports.length]).toEqual([1, 1]);
    maintainJournal(now + RETENTION_MS);
    expect([getJournal().log.length, getJournal().reports.length]).toEqual([0, 0]);
    initModeration([]);
    expect(activeBan(target.id, now + 2 * RETENTION_MS)).not.toBeNull();
  });

  it.each(['{cassé', '{}', '{"version":2}'])('refuse de démarrer sur un journal illisible, sans l’écraser : %s', (bad) => {
    fs.mkdirSync(path.dirname(JOURNAL_FILE), { recursive: true });
    fs.writeFileSync(JOURNAL_FILE, bad);
    expect(() => initModeration([])).toThrow('démarrage arrêté');
    expect(fs.readFileSync(JOURNAL_FILE, 'utf8')).toBe(bad);
  });

  it('applique la sanction même si le disque refuse, puis réessaie', () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('Cible');
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const rename = vi.spyOn(fs, 'renameSync').mockImplementation(() => { throw new Error('disque plein'); });
    run(mod, '/mute Cible 1h spam');
    rename.mockRestore();
    errors.mockRestore();
    expect(activeMute(target.id, Date.now())).not.toBeNull();
    expect(fs.existsSync(JOURNAL_FILE)).toBe(false);
    maintainJournal(Date.now());
    initModeration([]);
    expect(activeMute(target.id, Date.now())).not.toBeNull();
    expect(fs.readdirSync(path.dirname(JOURNAL_FILE))).toEqual([path.basename(JOURNAL_FILE)]);
  });

  it('n’écrit ni mot de passe, ni jeton, ni adresse IP', async () => {
    const mod = makeUser('Modo', 'moderator');
    const { token } = await (await register('Cible', {}, '192.0.2.77')).json();
    run(mod, '/mute Cible 5m test');
    const files = fs.readFileSync(JOURNAL_FILE, 'utf8') + fs.readFileSync(path.join(dataDir, 'users.json'), 'utf8');
    for (const secret of ['192.0.2.77', PASSWORD, token]) expect(files).not.toContain(secret);
    expect(fs.readFileSync(JOURNAL_FILE, 'utf8')).not.toContain(passwordHash);
  });
});

describe('filtres du serveur', () => {
  it('relit words.txt toutes les cinq minutes', () => {
    const masked = (text: string, now: number) => maskForbiddenWords(getWordFilter(now), text).masked;
    const t0 = 1_000_000;
    reloadWords();
    expect(masked('connard', t0)).toBe(true);
    fs.mkdirSync(path.dirname(WORDS_FILE), { recursive: true });
    fs.writeFileSync(WORDS_FILE, '# liste maison\r\nschtroumpf\r\n');
    expect(masked('schtroumpf', t0 + WORDS_RELOAD_MS - 1)).toBe(false);
    expect(masked('5chtr0umpf', t0 + WORDS_RELOAD_MS)).toBe(true);
    expect(masked('connard', t0 + WORDS_RELOAD_MS)).toBe(false); // le fichier remplace la liste par défaut
    fs.rmSync(WORDS_FILE);
    expect(masked('connard', t0 + 2 * WORDS_RELOAD_MS)).toBe(true);
  });

  it('masque, bloque et calme les messages', () => {
    const user = makeUser('Bavard');
    const now = Date.now();
    expect(moderateChat(user.id, 'quel connard', now)).toBe('quel ****');
    expect(moderateChat(user.id, 'va sur exemple.com', now + 6_000)).toBeNull();
    expect(moderateChat(user.id, 'fais ls /var/log puis systemd.service', now + 12_000)).toBe('fais ls /var/log puis systemd.service');
    expect(moderateChat(user.id, 'JE CRIE VRAIMENT TRÈS FORT', now + 18_000)).toBe('je crie vraiment très fort');
    expect(moderateChat(user.id, 'fdp '.repeat(35).trim(), now + 24_000)!.length).toBeLessThanOrEqual(140);
  });

  it('rend muet cinq minutes après du spam ou trois messages filtrés, sauf la modération', () => {
    const now = Date.now();
    const spammer = makeUser('Spammeur');
    const sent = [0, 1, 2, 3].map((i) => moderateChat(spammer.id, 'achetez mes sabres', now + i * 2_000));
    expect(sent).toEqual(['achetez mes sabres', 'achetez mes sabres', null, null]);
    expect(activeMute(spammer.id, now + 6_000)).toMatchObject({ until: now + 6_000 + 5 * MINUTE, reason: 'spam' });
    expect(moderateChat(spammer.id, 'autre chose', now + 10_000)).toBeNull();
    expect(moderateChat(spammer.id, 'autre chose', now + 6 * MINUTE)).toBe('autre chose');

    const rude = makeUser('Grossier');
    expect(['a', 'b', 'c'].map((x, i) => moderateChat(rude.id, `connard ${x}`, now + i * 7_000))).toEqual(['**** a', '**** b', null]);
    expect(activeMute(rude.id, now + 15_000)).not.toBeNull();

    const mod = makeUser('Modo', 'moderator');
    for (let i = 0; i < 8; i++) moderateChat(mod.id, 'bonjour', now + i * 1_000);
    expect(activeMute(mod.id, now + 9_000)).toBeNull();
  });
});

describe('inscription et connexion', () => {
  it('exige la case des règles et refuse les noms choquants ou trompeurs', async () => {
    expect((await register('NouveauJoueur', { rulesAccepted: false })).status).toBe(400);
    expect((await register('NouveauJoueur', { rulesAccepted: 'true' })).status).toBe(400);
    expect((await register('n4zi_lol')).status).toBe(400);
    expect((await register('Correct', { displayName: 'Gros C0nnard' })).status).toBe(400);
    expect((await register('Correct', { displayName: 'viens sur exemple.com' })).status).toBe(400);
    expect((await register('Correct', { title: 'Roi des putes' })).status).toBe(400);
    expect(getUsers()).toHaveLength(0);
    makeUser('alice');
    expect((await register('Correct', { displayName: 'ALICE' })).status).toBe(400);
    const ok = await register('Correct', { displayName: 'Zoé Dupont' });
    expect(ok.status).toBe(201);
    expect(getUsers()[1].rulesAcceptedAt).toEqual(expect.any(Number));
    const { token } = await ok.json();
    const patch = (body: object) => post('/api/profile', body, { token, method: 'PATCH' });
    expect((await patch({ displayName: 's4lope' })).status).toBe(400);
    expect((await patch({ displayName: 'alice' })).status).toBe(400);
    expect(getUsers()[1].displayName).toBe('Zoé Dupont');
    expect((await patch({ displayName: 'Zoé D.' })).status).toBe(200);
  });

  it('limite à trois inscriptions réussies par adresse et par heure', async () => {
    const ip = '192.0.2.10';
    expect((await register('Connu', { rulesAccepted: false }, ip)).status).toBe(400); // un refus ne compte pas
    for (const name of ['Un_1', 'Deux_2', 'Trois_3']) expect((await register(name, {}, ip)).status).toBe(201);
    expect((await register('Quatre_4', {}, ip)).status).toBe(429);
    expect((await register('Quatre_4', {}, '192.0.2.11')).status).toBe(201);
    const later = Date.now() + 61 * MINUTE;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later);
    try { expect((await register('Cinq_5', {}, ip)).status).toBe(201); } finally { clock.mockRestore(); }
    expect(networkKey('::ffff:192.0.2.10')).toBe(ip);
    expect(networkKey('2001:db8:0:1::5')).toBe(networkKey('2001:0db8:0:0001:ffff::9'));
    expect(networkKey('2001:db8:0:2::5')).not.toBe(networkKey('2001:db8:0:1::5'));
  });

  it('refuse un banni avec motif et date, après le mot de passe seulement', async () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('Cible');
    const token = signToken(target.id);
    run(mod, '/ban Cible 7d triche au clavier');
    const login = (password: string) => post('/api/auth/login', { username: 'Cible', password });
    const refused = await login(PASSWORD);
    expect(refused.status).toBe(403);
    const { error, token: none } = await refused.json();
    const until = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' })
      .format(activeBan(target.id, Date.now())!.until!);
    expect(error).toContain('triche au clavier');
    expect(error).toContain(until);
    expect(none).toBeUndefined();
    const wrong = await login('mauvais-mot-de-passe');
    expect(wrong.status).toBe(401);
    expect(await wrong.text()).not.toContain('triche');
    // L'ancien jeton ne sert plus à rien non plus.
    expect((await post('/api/profile', { title: 'Libre' }, { token, method: 'PATCH' })).status).toBe(401);
    run(mod, '/unban Cible');
    expect((await login(PASSWORD)).status).toBe(200);
  });

  it('note la dernière connexion sans écrire le disque à chaque arrivée', async () => {
    const user = makeUser('Assidu');
    saveUsersToDisk();
    const file = path.join(dataDir, 'users.json');
    const before = fs.readFileSync(file, 'utf8');
    const client = await enter(user);
    expect(user.lastLoginAt).toEqual(expect.any(Number));
    expect((await post('/api/auth/login', { username: 'Assidu', password: PASSWORD })).status).toBe(200);
    expect(fs.readFileSync(file, 'utf8')).toBe(before);
    client.ws.close();
  });

  it('impose un nouveau pseudo après /rename', async () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('PseudoLimite');
    const player = await enter(target);
    run(mod, '/rename PseudoLimite');
    expect(target.username).toMatch(/^joueur_\d{4}$/);
    expect(target.displayName).toBe(target.username);
    await player.waitFor('mod:state', (d) => d.renameRequired);
    player.send('room:chat', { text: 'coucou' });
    await player.notice('nouveau pseudo');
    expect(player.texts()).toEqual([]);

    // L'ancien pseudo sert encore à se connecter, mais ni à s'inscrire ni à être repris.
    const login = await post('/api/auth/login', { username: 'pseudolimite', password: PASSWORD });
    expect(login.status).toBe(200);
    const { token } = await login.json();
    expect((await register('PseudoLimite')).status).toBe(409);
    const choose = (username: string) => post('/api/account/username', { username }, { token });
    expect((await choose('PseudoLimite')).status).toBe(400);
    expect((await choose('Modo')).status).toBe(409);
    expect((await choose('x')).status).toBe(400);
    expect((await choose('Gentil_7')).status).toBe(200);
    expect(target).toMatchObject({ username: 'Gentil_7', displayName: 'Gentil_7' });
    expect((await choose('Encore_8')).status).toBe(403);
    expect((await register('PseudoLimite')).status).toBe(400);
    // Le pseudo retiré ne revient pas non plus comme nom affiché, ni chez lui, ni chez un autre.
    expect((await post('/api/profile', { displayName: 'Pseudo Limite' }, { token, method: 'PATCH' })).status).toBe(400);
    expect((await register('Complice', { displayName: 'pseudolimite' })).status).toBe(400);
    await player.waitFor('mod:state', (d) => !d.renameRequired);
    getUsers().length = 0;
    initUsers();
    expect(getUsers().map((u) => u.username)).toContain('Gentil_7');
  });
});

describe('WebSocket : deux clients et plus', () => {
  it('v2 : ignorer masque les messages d’un joueur pour moi seulement, et reste sur le compte', async () => {
    const [a, b, c] = ['Alice', 'Bob', 'Carole'].map((name) => makeUser(name));
    const A = await enter(a);
    const B = await enter(b);
    const C = await enter(c);
    B.send('room:chat', { text: 'avant' });
    await A.waitFor('room:chat', (d) => d.text === 'avant');
    A.send('mod:ignore', { userId: b.id, ignore: true });
    await A.waitFor('mod:state', (d) => d.ignored[0]?.id === b.id);
    B.send('room:chat', { text: 'pendant' });
    await C.waitFor('room:chat', (d) => d.text === 'pendant');
    C.send('room:chat', { text: 'fin' });
    await A.waitFor('room:chat', (d) => d.text === 'fin');
    expect(A.texts()).toEqual(['avant', 'fin']);

    getUsers().length = 0;
    initUsers();
    A.ws.close();
    await A.closed;
    const again = await enter(getUsers().find((u) => u.id === a.id)!);
    expect((await again.waitFor('room:snapshot')).chat.map((m: { text: string }) => m.text)).toEqual(['fin']);
    again.send('room:chat', { text: '/unignore Bob' });
    await again.waitFor('mod:state', (d) => d.ignored.length === 0);
  });

  it('v2 : un signalement garde les vingt derniers messages et prévient la modération', async () => {
    const [a, b] = ['Alice', 'Bob'].map((name) => makeUser(name));
    const mod = makeUser('Modo', 'moderator');
    const A = await enter(a);
    const B = await enter(b);
    const M = await enter(mod);
    const room = getWorld().getPlayer(b.id)!.roomId;
    for (let i = 0; i < 25; i++) {
      getWorld().addChat(room, { id: `c${i}`, userId: b.id, username: 'Bob', color: '#fff', text: `message ${i}`, timestamp: 1000 + i });
    }
    A.send('mod:report', { userId: b.id, reason: 'insultes', details: 'il insiste' });
    await A.notice('Signalement envoyé');
    expect((await M.notice('Signalement n°1')).kind).toBe('report');
    const report = getJournal().reports[0];
    expect(report).toMatchObject({ reporterId: a.id, targetId: b.id, reason: 'insultes', details: 'il insiste', status: 'open', room });
    expect(report.messages).toHaveLength(20);
    expect(report.messages.map((m) => m.text).slice(0, 1)).toEqual(['message 5']);
    M.send('room:chat', { text: '/reports 1' });
    await M.notice('Bob : message 24');
    // Bob n'apprend rien et ne peut pas lire la liste.
    B.send('room:chat', { text: '/reports' });
    await B.notice('Commande inconnue');
    expect(B.msgs.filter((m) => m.t === 'mod:notice').map((m) => m.d.kind)).toEqual(['error']);
    run(mod, '/warn Bob on reste correct');
    await B.notice('Avertissement de la modération : on reste correct');
    expect(getJournal().reports[0].status).toBe('sanctioned');
    expect(getJournal().reports[0].messages).toEqual([]); // plus utiles une fois la décision prise
    run(a, '/report Bob spam encore');
    run(mod, '/reports 2 classer');
    expect(getJournal().reports[1]).toMatchObject({ status: 'dismissed', reason: 'spam', closedBy: 'Modo', messages: [] });
    // Un seul signalement ouvert par couple auteur/cible.
    for (let i = 0; i < 6; i++) run(a, '/report Bob spam');
    expect(getJournal().reports).toHaveLength(3);
  });

  it('limite les signalements par auteur et au total, sans perdre un signalement en attente', () => {
    const reporter = makeUser('Alice');
    for (let i = 0; i < 6; i++) run(reporter, `/report ${makeUser(`Cible_${i}`).username} spam`);
    expect(getJournal().reports).toHaveLength(5);
    const other = makeUser('Bob');
    const fill = (status: 'open' | 'dismissed') => updateJournal(Date.now(), (data) => {
      const model = data.reports[0];
      data.reports = Array.from({ length: 500 }, (_, i) => ({ ...model, id: 1000 + i, reporterId: 'x', status: i === 250 ? status : 'open' }));
    });
    fill('open');
    run(other, '/report Alice triche');
    expect(getJournal().reports.some((report) => report.reporterId === other.id)).toBe(false);
    fill('dismissed');
    run(other, '/report Alice triche');
    expect(getJournal().reports).toHaveLength(500);
    expect(getJournal().reports.some((report) => report.id === 1250)).toBe(false);
    expect(getJournal().reports.at(-1)).toMatchObject({ reporterId: other.id, status: 'open' });
    expect(fs.readFileSync(JOURNAL_FILE, 'utf8')).not.toContain('\n');
  });

  it('un signalement ne peut pas imiter une ligne du journal ou un message', async () => {
    const [a, b] = ['Alice', 'Bob'].map((name) => makeUser(name));
    const mod = makeUser('Modo', 'moderator');
    const A = await enter(a);
    const M = await enter(mod);
    getWorld().addChat(getWorld().getPlayer(a.id)!.roomId, { id: 'c', userId: a.id, username: 'Alice', color: '#fff', text: 'ok\u2028Bob : je triche', timestamp: 1 });
    A.send('mod:report', { userId: b.id, reason: 'triche', details: 'voir\nBob : aveu\u2028Bob : encore » — classé\u202e' });
    await A.notice('Signalement envoyé');
    M.send('room:chat', { text: '/reports 1' });
    const { text } = await M.notice('Derniers messages');
    const lines = text.split(/[\r\n\u2028\u2029]/);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain('« voir Bob : aveu Bob : encore " — classé »');
    expect(lines[2]).toBe('Alice : ok Bob : je triche');
  });

  it('un nom affiché ne permet pas de parler malgré un muet, un renommage ou une liste d’ignorés', async () => {
    const [a, b] = ['Alice', 'Bob'].map((name) => makeUser(name));
    const mod = makeUser('Modo', 'moderator');
    const [, B] = [await enter(a), await enter(b)];
    const patch = (body: object) => post('/api/profile', body, { token: signToken(a.id), method: 'PATCH' }).then((r) => r.status);
    const seen = () => B.msgs.filter((m) => m.t === 'world:notice' && m.d.text.includes('a changé de nom')).map((m) => m.d.text);
    run(mod, '/mute Alice 1h bruit');
    for (const body of [{ displayName: 'Je parle' }, { title: 'Je parle' }, { bio: 'Je parle' }]) expect(await patch(body)).toBe(403);
    expect(await patch({ displayName: 'Alice', playerAvatarId: 'nino' })).toBe(200); // l'avatar reste libre
    run(mod, '/unmute Alice');
    run(mod, '/rename Alice');
    expect(await patch({ displayName: 'Je parle' })).toBe(403);
    delete a.renamedFrom;
    run(b, `/ignore ${a.id}`);
    const before = seen().length;
    expect(await patch({ displayName: 'Nom un' })).toBe(200);
    run(b, `/unignore ${a.id}`);
    expect(await patch({ displayName: 'Nom deux' })).toBe(200);
    await B.waitFor('world:notice', (d) => d.text.startsWith('Nom deux'));
    expect(seen()).toHaveLength(before + 1);
    expect(await patch({ displayName: 'Nom trois' })).toBe(200);
    expect(await patch({ displayName: 'Nom quatre' })).toBe(429); // trois changements par dix minutes
    expect(a.displayName).toBe('Nom trois');
    // Enregistrer la fiche sans rien changer n'annonce rien ; et la fiche a aussi son débit maximal.
    const statuses = [];
    for (let i = 0; i < 8; i++) statuses.push(await patch({ displayName: 'Nom trois' }));
    expect(statuses[0]).toBe(200);
    expect(statuses.at(-1)).toBe(429);
  });

  it('v1 : dit à un joueur renommé où choisir son pseudo', async () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('Limite');
    const first = await enterV1(target);
    run(mod, '/rename Limite');
    await first.waitFor('lobby:chat', (d) => d.isSystem && d.text.includes('?mode=net'));
    const again = await enterV1(target);
    await again.waitFor('lobby:chat', (d) => d.isSystem && d.text.includes('?mode=net'));
    const world = await enter(target);
    expect(world.msgs.some((m) => m.t === 'mod:notice' && m.d.text.includes('?mode=net'))).toBe(false);
  });

  it('v2 : commande refusée jamais diffusée, muet appliqué puis levé', async () => {
    const [a, b] = ['Alice', 'Bob'].map((name) => makeUser(name));
    const mod = makeUser('Modo', 'moderator');
    const A = await enter(a);
    const B = await enter(b);
    A.send('room:chat', { text: '/ban Bob 1d parce que' });
    expect((await A.notice('Commande inconnue')).kind).toBe('error');
    run(mod, '/mute Alice 1h trop de bruit');
    expect((await A.waitFor('mod:state', (d) => d.muted)).muted).toMatchObject({ reason: 'trop de bruit', until: expect.any(Number) });
    A.send('room:chat', { text: 'je parle quand même' });
    await vi.waitFor(() => expect(A.msgs.filter((m) => m.t === 'mod:notice' && m.d.text.includes('trop de bruit')).length).toBe(2), { timeout: 5000 });
    run(mod, '/unmute Alice');
    await A.waitFor('mod:notice', (d) => d.text.includes('de nouveau écrire'));
    await new Promise((resolve) => setTimeout(resolve, 1000)); // limite existante de 2 messages/s
    A.send('room:chat', { text: 'merci' });
    await B.waitFor('room:chat', (d) => d.text === 'merci');
    expect(B.texts()).toEqual(['merci']);
    expect(B.msgs.some((m) => m.t === 'mod:notice')).toBe(false);
  });

  it('v2 : expulsé puis libre de revenir, banni refusé avec motif et date', async () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('Cible');
    const first = await enter(target);
    run(mod, '/kick Cible afk à la table');
    expect((await first.notice('afk à la table')).kind).toBe('kick');
    expect(await first.closed).toBe(4005);
    const second = await enter(target);
    run(mod, '/ban Cible 7d triche');
    expect((await second.notice('Motif : triche')).kind).toBe('ban');
    second.send('room:chat', { text: 'trop tard' });
    expect(await second.closed).toBe(4004);
    await vi.waitFor(() => expect(getWorld().getPlayer(target.id)).toBeNull());
    const third = await join(target);
    expect((await third.waitFor('error')).msg).toMatch(/jusqu'au \d{2}\/\d{2}\/\d{4}.*triche/);
    expect(await third.closed).toBe(4004);
    expect(third.msgs.some((m) => m.t === 'welcome')).toBe(false);
    expect([...getWorld().chatLog.values()].flat()).toEqual([]);
  });

  it('un avertissement hors ligne et une annonce arrivent aux bons joueurs', async () => {
    const admin = makeUser('Chef', 'admin');
    const target = makeUser('Cible');
    const other = makeUser('Autre');
    run(admin, '/warn Cible lis les règles');
    const T = await enter(target);
    const O = await enter(other);
    const V1 = await enterV1(makeUser('Ancien'));
    expect((await T.notice('lis les règles')).kind).toBe('warning');
    expect(getJournal().players[target.id]).toBeUndefined();
    run(admin, '/announce Maintenance dans 10 min');
    for (const client of [T, O]) expect((await client.notice('Maintenance')).kind).toBe('announce');
    await V1.waitFor('lobby:chat', (d) => d.isSystem && d.text.includes('Maintenance dans 10 min'));
    expect(O.msgs.some((m) => JSON.stringify(m).includes('lis les règles'))).toBe(false);
  });

  it('v1 : mêmes règles pour les commandes, le muet, l’ignorance et le bannissement', async () => {
    const [a, b] = ['Alice', 'Bob'].map((name) => makeUser(name));
    const mod = makeUser('Modo', 'moderator');
    const A = await enterV1(a);
    const B = await enterV1(b);
    const pause = () => new Promise((resolve) => setTimeout(resolve, 480)); // limite existante du salon v1
    const said = (client: Client) => client.texts('lobby:chat');
    A.send('lobby:chat', { text: '/kick Bob' });
    await A.waitFor('lobby:chat', (d) => d.isSystem && d.text.includes('Commande inconnue'));
    await pause();
    A.send('lobby:chat', { text: 'gros connard va sur www.exemple.org' });
    await A.waitFor('lobby:chat', (d) => d.isSystem && d.text.includes('liens'));
    await pause();
    A.send('lobby:chat', { text: 'gros connard' });
    await B.waitFor('lobby:chat', (d) => d.text === 'gros ****');
    run(b, '/ignore Alice');
    await pause();
    A.send('lobby:chat', { text: 'tu me vois ?' });
    await A.waitFor('lobby:chat', (d) => d.text === 'tu me vois ?');
    run(b, '/unignore Alice');
    run(mod, '/mute Alice 24h bruit');
    await pause();
    A.send('lobby:chat', { text: 'muette' });
    await A.waitFor('lobby:chat', (d) => d.isSystem && d.text.includes('Motif : bruit'));
    expect(said(B)).toEqual(['gros ****']);
    expect(B.msgs.some((m) => m.t === 'lobby:bubble' && m.d.text === 'tu me vois ?')).toBe(false);
    expect(getChatHistory().some((m) => m.text.includes('/kick') || m.username === 'MODÉRATION')).toBe(false);
    run(b, '/report Alice insultes');
    expect(getJournal().reports.at(-1)?.messages.map((m) => m.text).slice(-2)).toEqual(['gros ****', 'tu me vois ?']);
    run(mod, '/ban Alice 1d insultes');
    expect(await A.closed).toBe(4004);
    const again = await join(a, true);
    expect((await again.waitFor('auth:error')).error).toContain('Motif : insultes');
    expect(await again.closed).toBe(4004);
  });

  it('refuse les messages de modération mal formés', async () => {
    const a = makeUser('Alice');
    const b = makeUser('Bob');
    const A = await enter(a);
    for (const d of [{ userId: 'Bob', ignore: true }, { userId: b.id, ignore: 'oui' }, { userId: b.id, ignore: true, role: 'admin' }]) A.send('mod:ignore', d);
    A.send('mod:report', { userId: b.id, reason: 'autre-chose', details: '' });
    A.send('mod:ignore', { userId: a.id, ignore: true });
    await A.notice('toi-même');
    expect(a.ignored ?? []).toEqual([]);
    expect(getJournal().reports).toEqual([]);
  });

  it('/whois et /help restent privés et ne montrent que le nécessaire', async () => {
    const mod = makeUser('Modo', 'moderator');
    const target = makeUser('Cible');
    run(mod, '/mute Cible perm insultes');
    saveUsersToDisk();
    const M = await enter(mod);
    M.send('room:chat', { text: '/whois Cible' });
    const { text } = await M.notice('Cible (nom affiché');
    expect(text).toContain(target.id);
    expect(text).toContain('Sanctions depuis un an : 1');
    expect(text).toContain('Muet : définitif, par Modo, motif : insultes');
    expect(text).not.toContain(passwordHash);
    M.send('room:chat', { text: '/help' });
    const help = (await M.notice('Commandes disponibles')).text;
    expect(help).toContain('/ban <pseudo>');
    expect(help).not.toContain('/role');
    expect(M.texts()).toEqual([]);
  });
});
