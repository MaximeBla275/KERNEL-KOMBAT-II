// Tests de l'adaptateur v2 -> v1 (src/components/world/tableBattleV2.ts) :
// le parcours table -> arène v2 réutilise MinimalBattleScreen via ces conversions pures.
import { describe, expect, it } from 'vitest';
import { v2BattleToNet, v2EventToNet, type V2Battle, type V2Event } from '../src/components/world/tableBattleV2.ts';
import { parseServerMessage } from '../src/shared/protocol/messages.ts';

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
    // overheatUntil serveur + offset client
    expect(net.p2.overheatUntil).toBe(1_800_000 + 5000);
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

  it('PAUSED (pas dans ce lot) se replie sur ROUND_END côté affichage', () => {
    const net = v2BattleToNet(v2Battle({ phase: 'PAUSED' }), { spectatorCount: 0, serverOffsetMs: 0 });
    expect(net.phase).toBe('ROUND_END');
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
