// I2 — filtres purs : mots interdits, l33t, faux positifs, liens, spam, majuscules, commandes.
import { describe, expect, it } from 'vitest';
import { DEFAULT_FORBIDDEN_WORDS } from '../server/moderation/defaultWords.ts';
import { compileWordFilter, hasForbiddenWord, maskForbiddenWords } from '../src/shared/moderation/textFilter.ts';
import { containsLink } from '../src/shared/moderation/links.ts';
import { createChatTrack, softenCapitals, trackFiltered, trackMessage } from '../src/shared/moderation/chatGuard.ts';
import { commandsFor, parseChatCommand, parseDuration, takeArgument } from '../src/shared/moderation/commands.ts';
import { canSanction, normalizeRole } from '../src/shared/moderation/roles.ts';
import { reportReasonFrom } from '../src/shared/moderation/reports.ts';

const filter = compileWordFilter(DEFAULT_FORBIDDEN_WORDS);

describe('mots interdits', () => {
  it.each([
    ['espèce de connard !', 'espèce de **** !'],
    ['C0NN4RD', '****'],
    ['$al0pe', '****'],
    ['sa1ope', '****'],
    ['coooonnard', '****'],
    ['c.o.n.n.a.r.d', '****'],
    ['c o n n a r d', '****'],
    ['con\u200bnard', '****'],
    ['соnnаrd', '****'], // о et а cyrilliques
    ['enculés de première', '**** de première'],
    ['deux putes, un nazi.', 'deux ****, un ****.'],
    ['groconnard42', '****42'],
    ['😀 connard 😀', '😀 **** 😀'],
  ])('masque « %s »', (text, expected) => {
    expect(maskForbiddenWords(filter, text)).toEqual({ text: expected, masked: true });
  });

  it.each([
    'une dispute de réputation sur un computer', 'technique unique de Dominique', 'il y a du retard de paquet',
    'netcat conn refused, connexion perdue', 'salopette et enculturation', 'nazir a gagné', 'assert classe Scunthorpe',
    'copy con fichier.txt', 'ls -la /var/log | grep auth', 'kill -9 1337', 'chmod 755 5a10', 'cul-de-sac',
  ])('laisse passer « %s »', (text) => {
    expect(maskForbiddenWords(filter, text)).toEqual({ text, masked: false });
  });

  it('lit les pseudos avec leurs séparateurs, chiffres et majuscules internes', () => {
    for (const name of ['n4zi_lol', 'LeConnard', 'con_nard', 'xX-S4lope-Xx', 'FDP75']) expect(hasForbiddenWord(filter, name), name).toBe(true);
    for (const name of ['Nazir', 'Monique', 'Dispute42', 'tux_fan', 'RetardMan', 'Computer']) expect(hasForbiddenWord(filter, name), name).toBe(false);
  });

  it('reste rapide sur un texte fait pour le ralentir, même avec une longue liste', () => {
    // « ㌖ » se déplie en six lettres. Avant correction : plus d'une seconde. Large marge pour une machine chargée.
    const long = compileWordFilter([...DEFAULT_FORBIDDEN_WORDS, ...Array.from({ length: 100 }, (_, i) => `*mot${i}*`)]);
    const started = performance.now();
    for (const text of ['㌖', 'ﷺ', 'n', 'con']) {
      maskForbiddenWords(long, text.repeat(140));
      containsLink(text.repeat(140));
    }
    expect(performance.now() - started).toBeLessThan(600);
  });

  it('accepte des entrées quelconques sans jamais planter', () => {
    const custom = compileWordFilter(['a', '***', '', 'c++ (', 'gros mot', '*troll*']);
    expect(maskForbiddenWords(custom, 'un gros-mot et un supertrolleur').text).toBe('un **** et un ****');
    expect(maskForbiddenWords(custom, 'c++ ( a').text).toBe('**** a');
  });
});

describe('liens', () => {
  it.each([
    'http://exemple.test', 'va sur https://a.b/c', 'hxxps://piege.example', 'www.exemple.org', 'exemple.com', 'EXEMPLE.COM!',
    '(exemple.fr)', 'bob@exemple.com', 'exemple[.]com', 'exemple (point) com', 'exemple .com', 'exemple。com', 'bit.ly/abc',
    'exemple.sh/piege', 'discord.gg/abc', '/exemple.com', '//exemple.zz/x', 'exe\u200bmple.com', 'regarde:exemple.com',
    'piege.shop', 'docker.io.exemple.com', 'asp.net.exemple.com', 'piege-docker.io', 'exemple.info', 'auth.info/piege', 'piege.sh/run.sh', 'install.sh/piege', 'exemple.net', 'piege.stream',
  ])('bloque « %s »', (text) => expect(containsLink(text)).toBe(true));

  it.each([
    'ls /var/log', 'systemd.service', 'systemctl restart nginx.service', 'cat main.py script.sh README.md', './build.sh',
    '10-eth0.link', 'ping 8.8.8.8', 'curl 127.0.0.1:3000', 'cd /srv/www/exemple.com', '~/sites/exemple.com', 'version 2.0.1',
    'ASP.NET et node.js', '[System.Net.Dns]::GetHostName()', 'fini.ca marche', 'ok... on y va', 'et/ou', 'tar xzf a.tar.gz', 'C:\\Windows\\System32',
    'on code en .NET', 'docker pull docker.io/library/nginx', 'socket.io', 'auth.info et kern.info', 'local3.info', 'tcp.stream eq 5',
    'install.sh/run.sh', '(main.py/test.py)',
  ])('laisse passer « %s »', (text) => expect(containsLink(text)).toBe(false));
});

describe('spam', () => {
  it('refuse le troisième message identique, puis demande un muet', () => {
    const track = createChatTrack();
    expect(trackMessage(track, 'Salut !', 0)).toBe('ok');
    expect(trackMessage(track, 'salut', 10_000)).toBe('ok');
    expect(trackMessage(track, 'SALUT…', 20_000)).toBe('repeat');
    expect(trackMessage(track, 'salut', 25_000)).toBe('mute');
  });
  it('oublie les anciens messages', () => {
    const track = createChatTrack();
    for (const at of [0, 16_000, 32_000, 48_000]) expect(trackMessage(track, 'gg', at)).toBe('ok');
  });
  it('refuse le sixième message en cinq secondes', () => {
    const track = createChatTrack();
    for (let i = 0; i < 5; i++) expect(trackMessage(track, `message ${i}`, i * 900)).toBe('ok');
    expect(trackMessage(track, 'un de plus', 4_800)).toBe('burst');
  });
  it('rend muet au troisième message filtré en une minute', () => {
    const track = createChatTrack();
    expect([0, 20_000, 40_000].map((at) => trackFiltered(track, at))).toEqual([false, false, true]);
    expect([200_000, 270_000, 340_000].map((at) => trackFiltered(track, at))).toEqual([false, false, false]);
  });
  it('calme les longs messages en capitales seulement', () => {
    expect(softenCapitals('POURQUOI TU NE RÉPONDS PAS')).toBe('pourquoi tu ne réponds pas');
    expect(softenCapitals('GG BIEN JOUÉ')).toBe('GG BIEN JOUÉ');
    expect(softenCapitals('La commande SHOW est utile ici')).toBe('La commande SHOW est utile ici');
  });
});

describe('commandes et rôles', () => {
  it('distingue une commande d’un chemin', () => {
    expect(parseChatCommand('/Mute bob 5m trop de spam')).toEqual({ name: 'mute', rest: 'bob 5m trop de spam' });
    expect(parseChatCommand('/nimporte')).toEqual({ name: 'nimporte', rest: '' });
    expect(parseChatCommand('/')).toEqual({ name: '', rest: '' });
    expect(parseChatCommand('/var/log est plein')).toBeNull();
    expect(parseChatCommand('ls /var/log')).toBeNull();
    for (const text of ['/tmp est plein', '/ est plein', '/!\\ attention', '/etc', '/2 minutes']) expect(parseChatCommand(text), text).toBeNull();
    // Une commande mal tapée reste privée plutôt que d'être lue par toute la salle.
    for (const text of ['/ ban bob 1d', '/bna bob 1d', '/?']) expect(parseChatCommand(text), text).not.toBeNull();
    expect(takeArgument('"Jean Loup" 1h bla bla')).toEqual({ value: 'Jean Loup', rest: '1h bla bla' });
  });
  it('lit les durées', () => {
    expect(['5m', '1h', '24h', '7d', '7j', 'perm'].map(parseDuration)).toEqual([300_000, 3_600_000, 86_400_000, 604_800_000, 604_800_000, null]);
    for (const bad of ['', '5', '0m', '-1h', '1w', '99999d', '1h30']) expect(parseDuration(bad), bad).toBeUndefined();
  });
  it('n’accorde un pouvoir que sur un rang inférieur', () => {
    expect(canSanction('moderator', 'player')).toBe(true);
    expect(canSanction('admin', 'moderator')).toBe(true);
    for (const [actor, target] of [['player', 'player'], ['moderator', 'moderator'], ['moderator', 'admin'], ['admin', 'admin']] as const) {
      expect(canSanction(actor, target)).toBe(false);
    }
    expect(normalizeRole('root')).toBe('player');
    expect(commandsFor('player')).toEqual(['help', 'ignore', 'unignore', 'report']);
    expect(commandsFor('moderator')).not.toContain('role');
  });
  it('range le motif d’un signalement', () => {
    expect(['Insultes répétées', 'insulte', 'bot de spam', 'spam'].map(reportReasonFrom)).toEqual(['insultes', 'insultes', 'autre', 'spam']);
  });
});
