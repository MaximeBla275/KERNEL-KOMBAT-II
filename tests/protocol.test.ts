// Tests du protocole v2 : chaque message valide passe, chaque champ invalide est refusé.
import { describe, expect, it } from 'vitest';
import { parseClientMessage, parseServerMessage } from '../src/shared/protocol/messages.ts';
import { PROTOCOL_VERSION } from '../src/shared/protocol/version.ts';
const V = PROTOCOL_VERSION;

const ok = (t: string, d: unknown) => JSON.stringify({ t, d });

describe('protocole v2 — client -> serveur', () => {
  it('hello valide', () => {
    const r = parseClientMessage(ok('hello', { token: 'abc.def1234', protocol: 2, resume: true }));
    expect(r.ok).toBe(true);
  });

  it('hello avec mauvais protocole est refusé', () => {
    expect(parseClientMessage(ok('hello', { token: 'abc.def1234', protocol: 1, resume: true })).ok).toBe(false);
    expect(parseClientMessage(ok('hello', { token: 'abc.def1234', protocol: 3, resume: true })).ok).toBe(false);
  });

  it('room:move valide + dir invalide refusé', () => {
    expect(parseClientMessage(ok('room:move', { x: 100, y: 200, dir: 'up', run: false })).ok).toBe(true);
    expect(parseClientMessage(ok('room:move', { x: 100, y: 200, dir: 'diagonal', run: false })).ok).toBe(false);
    expect(parseClientMessage(ok('room:move', { x: -5, y: 200, dir: 'up', run: false })).ok).toBe(false);
  });

  it('room:chat : 1-140 caractères', () => {
    expect(parseClientMessage(ok('room:chat', { text: 'salut' })).ok).toBe(true);
    expect(parseClientMessage(ok('room:chat', { text: '' })).ok).toBe(false);
    expect(parseClientMessage(ok('room:chat', { text: 'a'.repeat(141) })).ok).toBe(false);
    expect(parseClientMessage(ok('room:chat', { text: 'a'.repeat(140) })).ok).toBe(true);
  });

  it('room:emote : enum', () => {
    expect(parseClientMessage(ok('room:emote', { emote: 'gg' })).ok).toBe(true);
    expect(parseClientMessage(ok('room:emote', { emote: 'dance' })).ok).toBe(false);
  });

  it('table:sit / stand / queue / watch / bot', () => {
    expect(parseClientMessage(ok('table:sit', { tableId: 'linux_lab:1', side: 1 })).ok).toBe(true);
    expect(parseClientMessage(ok('table:sit', { tableId: 'linux_lab:1', side: 3 })).ok).toBe(false);
    expect(parseClientMessage(ok('table:sit', { tableId: 'pas-une-table', side: 1 })).ok).toBe(false);
    expect(parseClientMessage(ok('table:stand', {})).ok).toBe(true);
    expect(parseClientMessage(ok('table:queue', { tableId: 'hall:2', join: true })).ok).toBe(true);
    expect(parseClientMessage(ok('table:watch', { tableId: 'hall:2', watch: false })).ok).toBe(true);
    expect(parseClientMessage(ok('table:bot', { tableId: 'arcade:1' })).ok).toBe(true);
  });

  it('battle:type / exec / forfeit / rematch', () => {
    expect(parseClientMessage(ok('battle:type', { text: 'ls -la' })).ok).toBe(true);
    expect(parseClientMessage(ok('battle:type', { text: 'x'.repeat(121) })).ok).toBe(false);
    expect(parseClientMessage(ok('battle:exec', { text: 'sudo rm -rf /' })).ok).toBe(true);
    expect(parseClientMessage(ok('battle:exec', { text: '' })).ok).toBe(false);
    expect(parseClientMessage(ok('battle:forfeit', {})).ok).toBe(true);
    expect(parseClientMessage(ok('battle:rematch', { want: true })).ok).toBe(true);
  });

  it('champs en trop ou message inconnu refusés', () => {
    expect(parseClientMessage(ok('battle:exec', { text: 'ls', typingDurationMs: 1 })).ok).toBe(false);
    expect(parseClientMessage(ok('bidule:inconnu', {})).ok).toBe(false);
  });

  it('JSON invalide et message trop grand refusés sans exception', () => {
    expect(parseClientMessage('pas du json').ok).toBe(false);
    expect(parseClientMessage('{"t":"room:chat","d":{"text":"' + 'a'.repeat(5000) + '"}').ok).toBe(false);
  });

  it('numéro de séquence s optionnel et entier', () => {
    const r = parseClientMessage(JSON.stringify({ t: 'room:chat', d: { text: 'yo' }, s: 42 }));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.msg.s).toBe(42);
    expect(parseClientMessage(JSON.stringify({ t: 'room:chat', d: { text: 'yo' }, s: -1 })).ok).toBe(false);
  });
});

describe('protocole v2 — serveur -> client', () => {
  const fighter = {
    userId: 'usr_0123456789abcdef', name: 'Linus', avatar: 'linus', shell: 'linux',
    hp: 140, maxHp: 140, super: 0, chain: 0, overheatUntil: 0, shield: 0,
    rounds: 0, prompt: '', isBot: false, connected: true,
  };
  const battleState = {
    battleId: 'b_1765800000000_a1f3', tableId: 'linux_lab:1', stageId: 'openspace',
    round: 1, timer: 99, phase: 'FIGHT', banner: null,
    p1: fighter, p2: { ...fighter, userId: 'usr_fedcba9876543210', name: 'Ballmer', avatar: 'ballmer', shell: 'windows' },
  };

  it('battle:state valide', () => {
    expect(parseServerMessage(ok('battle:state', battleState)).ok).toBe(true);
  });

  it('battle:state avec phase invalide refusé', () => {
    expect(parseServerMessage(ok('battle:state', { ...battleState, phase: 'TRICHE' })).ok).toBe(false);
  });

  it('battle:event hit / jab / syntax', () => {
    expect(parseServerMessage(ok('battle:event', { k: 'jab', side: 1, dmg: 2, tokens: 20 })).ok).toBe(true);
    expect(parseServerMessage(ok('battle:event', {
      k: 'hit', side: 2, cmd: 'dir', move: 'DIR SLASH', domain: 'text', os: 'windows', stars: 1,
      dmg: 12, heal: 0, shield: false, superCombo: false,
    })).ok).toBe(true);
    expect(parseServerMessage(ok('battle:event', { k: 'syntax', side: 1, cmd: 'zzz', reason: 'inconnu' })).ok).toBe(true);
    expect(parseServerMessage(ok('battle:event', { k: 'hit', side: 1, cmd: 'x', move: 'm', domain: 'wifi', os: 'linux', stars: 1, dmg: 1, heal: 0, shield: false, superCombo: false })).ok).toBe(false);
  });

  it('battle:end winner 0 = match nul', () => {
    expect(parseServerMessage(ok('battle:end', { battleId: 'b_1765800000000_a1f3', winner: 0, reason: 'TIME' })).ok).toBe(true);
    expect(parseServerMessage(ok('battle:end', { battleId: 'b_1765800000000_a1f3', winner: 3, reason: 'TIME' })).ok).toBe(false);
  });

  it('room:delta avec positions', () => {
    expect(parseServerMessage(ok('room:delta', { p: [['usr_0123456789abcdef', 10, 20, 'down', 'walk']] })).ok).toBe(true);
  });

  it('error avec code enum', () => {
    expect(parseServerMessage(ok('error', { code: 'PROTOCOL', msg: 'rechargez' })).ok).toBe(true);
    expect(parseServerMessage(ok('error', { code: 'TRICHE', msg: 'x' })).ok).toBe(false);
  });
});

describe('version du protocole', () => {
  it('PROTOCOL_VERSION = 2', () => {
    expect(V).toBe(2);
  });
});
