// Tests unitaires TableBattle (D5 finitions) : le motif de la manche DÉCISIVE
// (KO vs TIME) doit être mémorisé au-delà du tick de fin de manche, car l'événement
// 'match' du moteur arrive dans un tick ultérieur (sans événement 'round').
// Ces tests ÉCHOUENT à a0084ef (TIME retombait sur 'KO') et passent après correction.
import { describe, expect, it } from 'vitest';
import { TableBattle, type FighterInfo } from '../server/tables/battleRuntime.ts';

const A = 'usr_aaaaaaaaaaaaaaaa';
const B = 'usr_bbbbbbbbbbbbbbbb';
const fA: FighterInfo = { userId: A, name: 'Alice', avatar: 'linus', shell: 'linux', isBot: false };
const fB: FighterInfo = { userId: B, name: 'Bob', avatar: 'ballmer', shell: 'windows', isBot: false };

describe('TableBattle — motif de la manche décisive (mémoire inter-ticks)', () => {
  it('fin au K.O. -> matchReason = KO', () => {
    const b = new TableBattle('linux_lab:1', 'datacenter', fA, fB, {
      now: 1000, baseHp: 30, roundTimeSec: 99, roundsToWin: 1, maxRounds: 1,
    });
    b.applyExec(A, 'ls | grep secret', 2000); // 34 dmg > 30 PV -> K.O. de la manche à t=2000
    expect(b.rules.phase).toBe('ROUND_END');
    // le match se termine dans un tick ULTÉRIEUR (t=4300 > roundEndsAt=4200)
    const r = b.tick(4300);
    expect(r.matchWinner).toBe(1);
    expect(r.matchReason).toBe('KO');
  });

  it('fin au chrono -> matchReason = TIME (et PAS KO)', () => {
    const b = new TableBattle('linux_lab:1', 'datacenter', fA, fB, {
      now: 1000, baseHp: 140, roundTimeSec: 5, roundsToWin: 1, maxRounds: 1,
    });
    // personne ne frappe : la manche se termine au chrono (t=6100), PV égales -> manche nulle
    b.tick(6100);
    expect(b.rules.phase).toBe('ROUND_END');
    // match terminé au tick suivant : le motif TIME doit avoir survécu au tick de fin de manche
    const r = b.tick(6100 + 2200 + 100);
    expect(r.matchWinner).toBe(0); // match nul (maxRounds atteint, personne n'a 1 round)
    expect(r.matchReason).toBe('TIME');
  });

  it('deux manches (KO puis TIME) : le motif retenu est celui de la DERNIÈRE manche (TIME)', () => {
    const b = new TableBattle('linux_lab:1', 'datacenter', fA, fB, {
      now: 1000, baseHp: 30, roundTimeSec: 5, roundsToWin: 2, maxRounds: 2,
    });
    // manche 1 : K.O. de A à t=2000
    b.applyExec(A, 'ls | grep secret', 2000);
    expect(b.rules.phase).toBe('ROUND_END');
    b.tick(2000 + 2200 + 100); // -> manche 2 FIGHT (roundStartedAt = 4300)
    expect(b.rules.phase).toBe('FIGHT');
    expect(b.rules.round).toBe(2);
    // manche 2 : personne ne frappe -> chrono à t=4300+5000=9300 -> TIME
    b.tick(9300);
    expect(b.rules.phase).toBe('ROUND_END');
    // fin du match au tick suivant : 1-1, maxRounds=2 -> match nul, motif = TIME (dernier), pas KO
    const r = b.tick(9300 + 2200 + 100);
    expect(r.matchWinner).toBe(0);
    expect(r.matchReason).toBe('TIME');
  });
});
