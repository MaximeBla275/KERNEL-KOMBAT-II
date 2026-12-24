// Tests de l'adaptateur v2 -> v1 (src/components/world/tableBattleV2.ts) :
// le parcours table -> arène v2 réutilise MinimalBattleScreen via ces conversions pures.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TableBattleScreenV2 } from '../src/components/world/TableBattleScreenV2.tsx';
import { createForfeit, pauseNotice, v2BattleToNet, v2EventToNet, v2FighterToNet, captureBattleEnd, type V2Battle, type V2Event } from '../src/components/world/tableBattleV2.ts';
import { parseServerMessage } from '../src/shared/protocol/messages.ts';
import { t } from '../src/shared/content/i18n.ts';

function v2Battle(over: Partial<V2Battle> = {}): V2Battle {
  return {
    battleId: 'b_1765800000000_a1f3',
    tableId: 'linux_lab:1',
    stageId: 'datacenter',
    round: 1,
    timer: 87,
    phase: 'FIGHT',
    banner: 'ROUND 1 — FIGHT!',
    p1: {
      userId: 'usr_aaaaaaaaaaaaaaaa', name: 'Alice', avatar: 'linus', shell: 'linux',
      hp: 120, maxHp: 140, super: 30, chain: 1, overheatUntil: 0, shield: 1, rounds: 0,
      prompt: 'sudo ap', isBot: false, connected: true,
    },
    p2: {
      userId: 'usr_bbbbbbbbbbbbbbbb', name: 'Bob', avatar: 'ballmer', shell: 'windows',
      hp: 98, maxHp: 140, super: 0, chain: 0, overheatUntil: 1_800_000, shield: 0, rounds: 0,
      prompt: '', isBot: false, connected: true,
    },
    ...over,
  };
}

describe('adaptateur v2 -> v1 (tableBattleV2)', () => {
  it('v2BattleToNet mappe phase, timer, fighters et applique le décalage horloge sur overheatUntil', () => {
    const net = v2BattleToNet(v2Battle(), { spectatorCount: 2, serverOffsetMs: 5000 });
    expect(net.matchId).toBe('b_1765800000000_a1f3');
    expect(net.stageId).toBe('datacenter');
    expect(net.timerSec).toBe(87);
    expect(net.phase).toBe('FIGHT');
    expect(net.bannerText).toBe('ROUND 1 — FIGHT!');
    expect(net.spectatorCount).toBe(2);
    expect(net.p1.username).toBe('Alice');
    expect(net.p1.hp).toBe(120);
    expect(net.p1.shieldCharges).toBe(1);
    expect(net.p1.livePrompt).toBe('sudo ap');
    // overheatUntil serveur − offset (serverTime − Date.now()) = époque navigateur
    expect(net.p2.overheatUntil).toBe(1_800_000 - 5000);
    expect(net.p1.overheatUntil).toBe(0);
    expect(net.p2.overheatDuration).toBe(2800);
  });

  it('winnerSide dérivé des rounds en MATCH_OVER quand non fourni', () => {
    const b = v2Battle({ phase: 'MATCH_OVER' });
    b.p1.rounds = 2; b.p2.rounds = 1;
    const net = v2BattleToNet(b, { spectatorCount: 0, serverOffsetMs: 0 });
    expect(net.winnerSide).toBe('p1');
    const draw = v2Battle({ phase: 'MATCH_OVER' });
    draw.p1.rounds = 1; draw.p2.rounds = 1;
    expect(v2BattleToNet(draw, { spectatorCount: 0, serverOffsetMs: 0 }).winnerSide).toBe('draw');
  });

  it('overheatUntil : SOUSTRACTION de l\'écart serveur−navigateur — délai réel identique à ±60 s', () => {
    const serverNow = 1_800_000_000_000;
    const remainingMs = 2800; // surchauffe restante côté serveur
    const baseFighter = v2Battle().p1;
    for (const skew of [60_000, -60_000]) {
      // horloge navigateur décalée de `skew` par rapport au serveur
      const clientNow = serverNow - skew;
      const serverOffsetMs = serverNow - clientNow; // = serverTime − Date.now() au welcome
      expect(serverOffsetMs).toBe(skew);
      const f = { ...baseFighter, overheatUntil: serverNow + remainingMs };
      const net = v2FighterToNet(f, serverOffsetMs);
      // le client compare à SON horloge (Date.now()) : le délai affiché doit rester remainingMs
      expect(net.overheatUntil - clientNow).toBe(remainingMs);
    }
    // overheatUntil = 0 reste 0 (pas de surchauffe en cours)
    expect(v2FighterToNet({ ...baseFighter, overheatUntil: 0 }, 60_000).overheatUntil).toBe(0);
  });

  it('captureBattleEnd conserve les noms des 2 joueurs et l\'id de table avant vidage du combat', () => {
    const b = v2Battle(); // p1.name = Alice, p2.name = Bob, tableId = linux_lab:1
    const end = { battleId: b.battleId, winner: 1 as const, reason: 'KO' as const };
    const cap = captureBattleEnd(end, b);
    expect(cap.winner).toBe(1);
    expect(cap.reason).toBe('KO');
    expect(cap.p1Name).toBe('Alice');
    expect(cap.p2Name).toBe('Bob');
    expect(cap.tableId).toBe('linux_lab:1');
    // cas nul : winner 0 -> l'overlay affichera "Match nul", noms toujours présents
    const capDraw = captureBattleEnd({ ...end, winner: 0 as const, reason: 'TIME' as const }, b);
    expect(capDraw.p1Name).toBe('Alice');
    expect(capDraw.p2Name).toBe('Bob');
  });

  it('PAUSED reste une pause : ni saisie, ni pose de victoire après une manche gagnée', () => {
    const b = v2Battle({ phase: 'PAUSED' });
    const net = v2BattleToNet({ ...b, p1: { ...b.p1, rounds: 1 } }, { spectatorCount: 0, serverOffsetMs: 0 });
    expect(net.phase).toBe('PAUSED');
    expect(net.winnerSide).toBeUndefined();
  });

  it('createForfeit : seul le duel abandonné est refermé, un autre s’ouvre et l’oublie', () => {
    let sent = 0;
    const forfeit = createForfeit(() => { sent++; });
    const left = v2Battle();
    const other = v2Battle({ battleId: 'b_1765800000001_b2e4' });
    expect(forfeit.resume(left)).toBe(left); // rien d'abandonné : reprise normale
    forfeit.leave(left);
    expect(sent).toBe(1);
    expect(forfeit.isLeft(other)).toBe(false);
    expect(forfeit.resume(other)).toBe(other);
    expect(forfeit.isLeft(left)).toBe(false);
    forfeit.leave(left);
    expect(forfeit.resume(null)).toBeNull(); // déjà terminé côté serveur : aucun forfait en trop
    expect(sent).toBe(2);
    expect(forfeit.end()).toBeNull();
  });

  it('pauseNotice : nom du joueur coupé et secondes restantes, seulement pendant la pause', () => {
    const b = v2Battle();
    const cut = { ...b, phase: 'PAUSED' as const, p2: { ...b.p2, connected: false } };
    const notice = pauseNotice(cut, 20_000, 12_400)!;
    expect(notice).toEqual({ pseudo: 'Bob', n: 8 });
    expect(t('battle.paused', notice)).toBe('Bob a perdu la connexion… reprise dans 8 s');
    expect(pauseNotice(cut, 20_000, 25_000)!.n).toBe(0);
    expect(pauseNotice(cut, null, 12_400)).toBeNull();
    expect(pauseNotice(b, 20_000, 12_400)).toBeNull();
  });

  it('l’arène affiche le bandeau de pause, bloque la saisie et la reprend là où elle en était', () => {
    const b = v2Battle();
    const render = (battle: V2Battle, offline = false) => renderToStaticMarkup(createElement(TableBattleScreenV2, {
      me: { id: b.p1.userId } as never, battle, lastEvent: null, eventSeq: 0, serverOffsetMs: 0,
      graceUntil: Date.now() + 60_000, offline, audioEnabled: false,
      onToggleAudio() {}, onTyping() {}, onExecute() {}, onLeave() {},
    }));
    const playing = render(b);
    expect(playing).not.toContain('role="status"');
    expect(playing).not.toContain('disabled=""');
    expect(playing).toContain('value="sudo ap"');
    const paused = render({ ...b, phase: 'PAUSED', p2: { ...b.p2, connected: false } });
    expect(paused).toContain('Bob a perdu la connexion… reprise dans 60 s');
    expect(paused).toContain('disabled=""');
    // l'arène et son bandeau passent au-dessus de la barre et du menu du monde (z-10)
    expect(paused).toMatch(/^<div class="fixed inset-0 z-20">/);
    expect(paused.indexOf('role="status"')).toBeGreaterThan(paused.indexOf('<canvas'));
    const offline = render(b, true);
    expect(offline).toContain('Connexion perdue… reconnexion en cours');
    expect(offline).toContain('disabled=""');
  });

  it('v2EventToNet : jab -> attaque live, hit -> attaque complète, syntax -> invalide', () => {
    const jab: V2Event = { k: 'jab', side: 1, dmg: 2, tokens: 8, domain: 'system', os: 'linux' };
    const nj = v2EventToNet(jab, 'b_1')!;
    expect(nj.isLiveJab).toBe(true);
    expect(nj.valid).toBe(true);
    expect(nj.attacker).toBe('p1');
    expect(nj.damage).toBe(2);
    expect(nj.domain).toBe('system');

    const hit: V2Event = {
      k: 'hit', side: 2, cmd: 'ls | grep secret', move: 'GREPSTRIKE', domain: 'text', os: 'linux',
      stars: 3, dmg: 41, heal: 0, shield: false, superCombo: false, tokens: 12,
    };
    const nh = v2EventToNet(hit, 'b_1')!;
    expect(nh.isLiveJab).toBe(false);
    expect(nh.attacker).toBe('p2');
    expect(nh.command).toBe('ls | grep secret');
    expect(nh.moveName).toBe('GREPSTRIKE');
    expect(nh.stars).toBe(3);
    expect(nh.damage).toBe(41);
    expect(nh.totalTokens).toBe(12);

    const syntax: V2Event = { k: 'syntax', side: 1, cmd: 'zzz', reason: 'Commande invalide' };
    const ns = v2EventToNet(syntax, 'b_1')!;
    expect(ns.valid).toBe(false);
    expect(ns.errorReason).toBe('Commande invalide');
  });

  it('événements purement "état" (overheat, ko, round, disconnect) -> null (d déduits de battle:state)', () => {
    expect(v2EventToNet({ k: 'overheat', side: 1, until: 123 }, 'b')).toBeNull();
    expect(v2EventToNet({ k: 'ko', side: 2 }, 'b')).toBeNull();
    expect(v2EventToNet({ k: 'round', winner: 1, reason: 'KO' }, 'b')).toBeNull();
    expect(v2EventToNet({ k: 'round', winner: 0, reason: 'TIME' }, 'b')).toBeNull();
  });

  it('les messages v2 émis par le serveur passent la validation du schéma (parseServerMessage)', () => {
    // battle:start avec un jab domain/os et un round draw (extensions D5 du schéma)
    const start = JSON.stringify({ t: 'battle:start', d: v2Battle() });
    expect(parseServerMessage(start).ok).toBe(true);
    const jab = JSON.stringify({ t: 'battle:event', d: { k: 'jab', side: 1, dmg: 2, tokens: 5, domain: 'network', os: 'cisco' } });
    expect(parseServerMessage(jab).ok).toBe(true);
    const roundDraw = JSON.stringify({ t: 'battle:event', d: { k: 'round', winner: 0, reason: 'TIME' } });
    expect(parseServerMessage(roundDraw).ok).toBe(true);
    const hit = JSON.stringify({ t: 'battle:event', d: { k: 'hit', side: 2, cmd: 'ls', move: 'LS', domain: 'system', os: 'linux', stars: 1, dmg: 12, heal: 0, shield: false, superCombo: false, tokens: 3 } });
    expect(parseServerMessage(hit).ok).toBe(true);
    const end = JSON.stringify({ t: 'battle:end', d: { battleId: 'b_1_a1f3', winner: 1, reason: 'KO' } });
    expect(parseServerMessage(end).ok).toBe(true);
    const upd = JSON.stringify({
      t: 'table:update',
      d: { id: 'linux_lab:1', kind: 'free', seats: [{ id: 'usr_aaaaaaaaaaaaaaaa', name: 'Alice', avatar: 'linus' }, null], phase: 'COUNTDOWN', countdown: 3, queue: [], spectators: 0 },
    });
    expect(parseServerMessage(upd).ok).toBe(true);
  });
});
