// D5/E5 — adaptateur pur : état/événements du protocole v2 (BattleState/BattleEvent
// de src/shared/protocol/messages.ts) -> formes v1 attendues par MinimalBattleScreen
// (NetBattleState / NetBattleAttackEvent de src/types/multiplayer.ts).
// Réutilise l'arène v1 en lecture seule ; aucune logique de combat ici.
import type { z } from 'zod';
import { BattleState as V2BattleStateS, BattleEvent as V2BattleEventS } from '../../shared/protocol/messages.ts';
import type { NetBattleAttackEvent, NetBattleFighter, NetBattleState } from '../../types/multiplayer.ts';

export type V2Battle = z.infer<typeof V2BattleStateS>;
export type V2Event = z.infer<typeof V2BattleEventS>;
export type V2Fighter = V2Battle['p1'];

const PHASE_MAP: Record<V2Battle['phase'], NetBattleState['phase']> = {
  COUNTDOWN: 'COUNTDOWN',
  FIGHT: 'FIGHT',
  ROUND_END: 'ROUND_END',
  PAUSED: 'PAUSED',
  MATCH_OVER: 'MATCH_OVER',
};

export function v2FighterToNet(f: V2Fighter, serverOffsetMs: number): NetBattleFighter {
  return {
    userId: f.userId,
    username: f.name,
    avatarId: f.avatar,
    color: '#fbbf24',
    shell: f.shell,
    hp: f.hp,
    maxHp: f.maxHp,
    superMeter: f.super,
    chainCount: f.chain,
    // overheatUntil est une époque SERVEUR. L'écart (serveur − navigateur) vaut
    // serverOffsetMs = serverTime − Date.now() au welcome : pour ramener l'époque serveur
    // dans l'horloge du navigateur, on SOUSTRAIT cet écart :
    //   clientTime = serverTime − (serverTime − clientNow) = clientNow  ✓
    // Le délai réel restant (overheatUntil − serverNow) est alors identique quelle que
    // soit la dérive des deux horloges (testé à ±60 s).
    overheatUntil: f.overheatUntil > 0 ? f.overheatUntil - serverOffsetMs : 0,
    overheatDuration: f.avatar === 'arch' ? 2100 : 2800,
    shieldCharges: f.shield,
    roundsWon: f.rounds,
    livePrompt: f.prompt,
    isBot: f.isBot,
  };
}

export function v2BattleToNet(
  b: V2Battle,
  opts: { winnerSide?: 'p1' | 'p2' | 'draw'; spectatorCount: number; serverOffsetMs: number }
): NetBattleState {
  let winnerSide = opts.winnerSide;
  if (winnerSide === undefined && (b.phase === 'MATCH_OVER' || b.phase === 'ROUND_END')) {
    if (b.p1.rounds !== b.p2.rounds) winnerSide = b.p1.rounds > b.p2.rounds ? 'p1' : 'p2';
    else if (b.phase === 'MATCH_OVER') winnerSide = 'draw';
  }
  return {
    matchId: b.battleId,
    stageId: b.stageId,
    round: b.round,
    timerSec: b.timer,
    phase: PHASE_MAP[b.phase],
    bannerText: b.banner,
    winnerSide,
    p1: v2FighterToNet(b.p1, opts.serverOffsetMs),
    p2: v2FighterToNet(b.p2, opts.serverOffsetMs),
    spectatorCount: opts.spectatorCount,
  };
}

/** Bandeau de pause : joueur attendu et secondes restantes, null si le combat n'est pas en pause. */
export function pauseNotice(
  b: V2Battle,
  graceUntil: number | null,
  serverNow: number
): { pseudo: string; n: number } | null {
  const absent = [b.p1, b.p2].find((f) => !f.connected);
  if (b.phase !== 'PAUSED' || !absent || graceUntil === null) return null;
  return { pseudo: absent.name, n: Math.max(0, Math.ceil((graceUntil - serverNow) / 1000)) };
}

/**
 * Abandon d'un duel. Hors ligne, `send` se perd : on retient le duel quitté pour renvoyer le
 * forfait au retour, sans rouvrir l'arène, jusqu'à son battle:end.
 */
export function createForfeit(send: () => void) {
  let left: V2Battle | null = null;
  const isLeft = (b: V2Battle | null) => b !== null && b.battleId === left?.battleId;
  return {
    isLeft,
    leave(battle: V2Battle): void {
      left = battle;
      send();
    },
    /** Combat reçu dans welcome -> combat à afficher (null si c'est le duel abandonné). */
    resume(battle: V2Battle | null): V2Battle | null {
      if (isLeft(battle)) {
        send();
        return null;
      }
      left = null;
      return battle;
    },
    /** battle:end : rend le duel abandonné (noms du résultat) et l'oublie. */
    end(): V2Battle | null {
      const battle = left;
      left = null;
      return battle;
    },
  };
}

/** battle:end + noms/identifiants capturés AVANT de vider le combat actif (sinon perdus). */
export interface CapturedBattleEnd {
  battleId: string;
  winner: 0 | 1 | 2;
  reason: 'KO' | 'TIME' | 'FORFEIT' | 'DISCONNECT';
  tableId?: string;
  p1Name?: string;
  p2Name?: string;
}

/**
 * Capture le résultat avec les noms des deux joueurs et l'id de la table, pris sur
 * l'état de combat encore actif au moment du battle:end (ensuite battle = null).
 */
export function captureBattleEnd(end: { battleId: string; winner: 0 | 1 | 2; reason: 'KO' | 'TIME' | 'FORFEIT' | 'DISCONNECT' }, battle: V2Battle | null): CapturedBattleEnd {
  return {
    ...end,
    tableId: battle?.tableId,
    p1Name: battle?.p1.name,
    p2Name: battle?.p2.name,
  };
}

/**
 * Événement v2 -> événement d'attaque v1. Retourne null pour les événements
 * purement "état" (overheat, ko, round, disconnect, reconnect) : l'arène v1 les
 * déduit de battle:state (overheatUntil, rounds, phase).
 */
export function v2EventToNet(e: V2Event, battleId: string): NetBattleAttackEvent | null {
  switch (e.k) {
    case 'jab': {
      const attacker: 'p1' | 'p2' = e.side === 1 ? 'p1' : 'p2';
      return {
        matchId: battleId,
        attacker,
        isLiveJab: true,
        valid: true,
        command: '',
        moveName: 'LIVE TOKEN',
        domain: e.domain ?? 'system',
        os: e.os ?? 'linux',
        stars: 1,
        damage: e.dmg,
        heal: 0,
        grantsShield: false,
        isSuperCombo: false,
        totalTokens: e.tokens,
      };
    }
    case 'hit': {
      const attacker: 'p1' | 'p2' = e.side === 1 ? 'p1' : 'p2';
      return {
        matchId: battleId,
        attacker,
        isLiveJab: false,
        valid: true,
        command: e.cmd,
        moveName: e.move,
        domain: e.domain,
        os: e.os,
        stars: e.stars,
        damage: e.dmg,
        heal: e.heal,
        grantsShield: e.shield,
        isSuperCombo: e.superCombo,
        totalTokens: e.tokens ?? 0,
      };
    }
    case 'syntax': {
      const attacker: 'p1' | 'p2' = e.side === 1 ? 'p1' : 'p2';
      return {
        matchId: battleId,
        attacker,
        isLiveJab: false,
        valid: false,
        command: e.cmd,
        moveName: 'SYNTAX ERR',
        domain: 'text',
        os: 'linux',
        stars: 1,
        damage: 0,
        heal: 0,
        grantsShield: false,
        isSuperCombo: false,
        totalTokens: 0,
        errorReason: e.reason,
      };
    }
    default:
      return null;
  }
}
