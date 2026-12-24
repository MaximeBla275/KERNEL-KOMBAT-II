// Tests du moteur de règles pur (src/shared/combat/rules.ts).
// Le temps est injecté : les tests avancent l'horloge à la main.
import { describe, expect, it } from 'vitest';
import {
  applyExecute,
  applyTyping,
  createBattle,
  tick,
  type BattleState,
} from '../src/shared/combat/rules.ts';
import { BATTLE } from '../src/shared/combat/constants.ts';

const T0 = 1_000_000;

function newBattle(): BattleState {
  return createBattle(
    { fighterId: 'linus', shell: 'linux' },
    { fighterId: 'ballmer', shell: 'windows' },
    { now: T0 }
  );
}

describe('createBattle', () => {
  it('état initial : 140 PV, round 1, chrono plein, phase FIGHT', () => {
    const s = newBattle();
    expect(s.p1.hp).toBe(BATTLE.BASE_HP);
    expect(s.p1.maxHp).toBe(BATTLE.BASE_HP);
    expect(s.round).toBe(1);
    expect(s.timerSec).toBe(BATTLE.ROUND_TIME_SEC);
    expect(s.phase).toBe('FIGHT');
  });

  it('options : PV et chrono personnalisables', () => {
    const s = createBattle(
      { fighterId: 'tux', shell: 'linux' },
      { fighterId: 'bsod', shell: 'windows' },
      { now: T0, baseHp: 200, roundTimeSec: 60 }
    );
    expect(s.p1.maxHp).toBe(200);
    expect(s.timerSec).toBe(60);
  });
});

describe('applyTyping — les jabs', () => {
  it('un nouveau mot valide déclenche un jab de 2 PV', () => {
    let s = newBattle();
    s = applyTyping(s, 'p1', 'ls', T0).state;
    s = applyTyping(s, 'p1', 'ls ', T0 + 10).state; // espace = nouveau mot
    expect(s.p2.hp).toBe(BATTLE.BASE_HP - BATTLE.JAB_DMG);
  });

  it('un jab ne peut pas mettre K.O. (minimum 1 PV)', () => {
    let s = newBattle();
    s.p2.hp = 2;
    s = applyTyping(s, 'p1', 'ls ', T0).state;
    expect(s.p2.hp).toBe(1);
  });

  it('Ballmer fait des jabs à 3 dégâts', () => {
    let s = newBattle();
    s = applyTyping(s, 'p2', 'dir ', T0).state; // p2 = ballmer
    expect(s.p1.hp).toBe(BATTLE.BASE_HP - BATTLE.JAB_DMG_BALLMER);
  });

  it('pas de jab pendant la surchauffe', () => {
    let s = newBattle();
    s.p1.overheatUntil = T0 + 10_000;
    const before = s.p2.hp;
    s = applyTyping(s, 'p1', 'ls ', T0).state;
    expect(s.p2.hp).toBe(before);
  });

  it('le live prompt garde son espace final, sans changer un seul coup', () => {
    const spaced = newBattle();
    const trimmed = newBattle();
    for (const text of ['ls ', 'ls -la ', 'ls -la | ', 'ls -la | grep ', 'ls -la | grep  ', '   ', ' ']) {
      const a = applyTyping(spaced, 'p1', text, T0);
      const b = applyTyping(trimmed, 'p1', text.trim(), T0);
      expect(spaced.p1.prompt).toBe(text);
      expect(a.events).toEqual(b.events);
      expect(spaced.p2.hp).toBe(trimmed.p2.hp);
      expect(spaced.lastTokCount).toEqual(trimmed.lastTokCount);
    }
    applyTyping(spaced, 'p1', `ls\n${'x'.repeat(200)}`, T0);
    expect(spaced.p1.prompt).toBe(`ls${'x'.repeat(118)}`); // toujours nettoyé et tronqué
  });

  it('le live prompt est mis à jour', () => {
    let s = newBattle();
    s = applyTyping(s, 'p1', 'sudo apt', T0).state;
    expect(s.p1.prompt).toBe('sudo apt');
  });
});

describe('applyExecute — attaques', () => {
  it('une commande valide inflige des dégâts au défenseur', () => {
    let s = newBattle();
    const { state, events } = applyExecute(s, 'p1', 'ls -la', T0, 2000);
    expect(state.p2.hp).toBeLessThan(BATTLE.BASE_HP);
    expect(events.some((e) => e.k === 'hit')).toBe(true);
  });

  it('une commande invalide ne fait aucun dégât (syntax)', () => {
    let s = newBattle();
    const { state, events } = applyExecute(s, 'p1', 'zzz', T0, 1000);
    expect(state.p2.hp).toBe(BATTLE.BASE_HP);
    expect(events[0].k).toBe('syntax');
  });

  it('K.O. : le round est gagné et la phase passe à ROUND_END', () => {
    let s = newBattle();
    s.p2.hp = 5;
    const { state, events } = applyExecute(s, 'p1', 'sudo iptables -A INPUT -j DROP', T0, 1500);
    expect(state.p2.hp).toBe(0);
    expect(state.p1.rounds).toBe(1);
    expect(state.phase).toBe('ROUND_END');
    expect(events.some((e) => e.k === 'round' && e.winner === 'p1' && e.reason === 'KO')).toBe(true);
  });

  it('surchauffe après 2 commandes d\'affilée, blocage de 2,8 s', () => {
    let s = newBattle();
    s = applyExecute(s, 'p1', 'ls', T0, 500).state;
    expect(s.p1.overheatUntil).toBe(0);
    const r = applyExecute(s, 'p1', 'pwd', T0 + 100, 500);
    expect(r.state.p1.overheatUntil).toBe(T0 + 100 + BATTLE.OVERHEAT_MS);
    expect(r.events.some((e) => e.k === 'overheat')).toBe(true);
    // la 3e commande est bloquée
    const hpBefore = r.state.p2.hp;
    const r3 = applyExecute(r.state, 'p1', 'whoami', T0 + 200, 500);
    expect(r3.state.p2.hp).toBe(hpBefore);
  });

  it('Arch refroidit en 2,1 s au lieu de 2,8 s', () => {
    let s = createBattle(
      { fighterId: 'arch', shell: 'linux' },
      { fighterId: 'ballmer', shell: 'windows' },
      { now: T0 }
    );
    s = applyExecute(s, 'p1', 'ls', T0, 500).state;
    const r = applyExecute(s, 'p1', 'pwd', T0 + 100, 500);
    expect(r.state.p1.overheatUntil).toBe(T0 + 100 + BATTLE.OVERHEAT_MS_ARCH);
  });

  it('être touché remet à zéro sa propre série et sa surchauffe (contre)', () => {
    let s = newBattle();
    s = applyExecute(s, 'p1', 'ls', T0, 500).state;
    s = applyExecute(s, 'p1', 'pwd', T0 + 100, 500).state; // p1 en surchauffe
    expect(s.p1.overheatUntil).toBeGreaterThan(T0);
    s = applyExecute(s, 'p2', 'dir', T0 + 200, 500).state; // p2 touche p1
    expect(s.p1.chain).toBe(0);
    expect(s.p1.overheatUntil).toBe(0);
  });

  it('bouclier : -30 % et une charge consommée', () => {
    let s = newBattle();
    s.p2.shield = 1;
    const sans = applyExecute(newBattle(), 'p1', 'sudo iptables -L', T0, 1000).events.find((e) => e.k === 'hit');
    const avec = applyExecute(s, 'p1', 'sudo iptables -L', T0, 1000).events.find((e) => e.k === 'hit');
    expect(avec).toBeDefined();
    expect(sans).toBeDefined();
    if (avec?.k === 'hit' && sans?.k === 'hit') {
      expect(avec.dmg).toBe(Math.max(1, Math.round(sans.dmg * 0.7)));
    }
    expect(s.p2.shield).toBe(0);
  });

  it('commande monitoring : +2 boucliers et soin', () => {
    let s = newBattle();
    s.p1.hp = 100;
    s = applyExecute(s, 'p1', 'free -h', T0, 1000).state; // free = monitoring
    expect(s.p1.shield).toBe(2);
    expect(s.p1.hp).toBeGreaterThan(100);
  });

  it('super : à 100 avec une commande >= 3 étoiles, la jauge est consommée', () => {
    let s = newBattle();
    s.p1.super = 100;
    const { state, events } = applyExecute(s, 'p1', 'ls | grep x | wc -l', T0, 1000);
    expect(state.p1.super).toBe(0);
    expect(events.some((e) => e.k === 'hit' && e.superCombo)).toBe(true);
  });

  it('jauge super se remplit : +14 + 5 par étoile', () => {
    let s = newBattle();
    s = applyExecute(s, 'p1', 'ls', T0, 500).state; // 1 étoile
    expect(s.p1.super).toBe(14 + 5);
  });

  it('commande répétée (isStale) fait moins de dégâts', () => {
    let s = newBattle();
    const r1 = applyExecute(s, 'p1', 'ls -la', T0, 1000);
    let s2 = newBattle();
    s2 = applyExecute(s2, 'p1', 'pwd', T0, 1000).state;
    const r2 = applyExecute(s2, 'p1', 'ls -la', T0 + 100, 1000); // 2e commande différente d'abord
    const h1 = r1.events.find((e) => e.k === 'hit');
    const h2 = r2.events.find((e) => e.k === 'hit');
    const r3 = applyExecute(r1.state, 'p1', 'ls -la', T0 + 50, 1000); // répétition immédiate
    const h3 = r3.events.find((e) => e.k === 'hit');
    if (h1?.k === 'hit' && h3?.k === 'hit') expect(h3.dmg).toBeLessThan(h1.dmg);
    expect(h2).toBeDefined();
  });

  it('rien ne se passe hors phase FIGHT', () => {
    let s = newBattle();
    s.phase = 'ROUND_END';
    const hp = s.p2.hp;
    const r = applyExecute(s, 'p1', 'ls', T0, 1000);
    expect(r.state.p2.hp).toBe(hp);
    expect(r.events).toEqual([]);
  });
});

describe('tick — chrono et rounds', () => {
  it('le chrono décompte avec le temps injecté', () => {
    let s = newBattle();
    s = tick(s, T0 + 5_000).state;
    expect(s.timerSec).toBe(BATTLE.ROUND_TIME_SEC - 5);
  });

  it('au chrono, le plus de PV gagne le round (TIME)', () => {
    let s = newBattle();
    s.p1.hp = 80;
    s.p2.hp = 50;
    const r = tick(s, T0 + BATTLE.ROUND_TIME_SEC * 1000 + 1);
    expect(r.state.phase).toBe('ROUND_END');
    expect(r.state.p1.rounds).toBe(1);
    expect(r.events.some((e) => e.k === 'round' && e.winner === 'p1' && e.reason === 'TIME')).toBe(true);
  });

  it('au chrono, des PV maximums différents se comparent en proportion', () => {
    const finish = (p1Hp: number, p2Hp: number) => {
      const s = createBattle({ fighterId: 'linus', shell: 'linux' }, { fighterId: 'gates', shell: 'windows' }, { now: T0 });
      s.p2.maxHp = 182;
      s.p1.hp = p1Hp;
      s.p2.hp = p2Hp;
      return tick(s, T0 + BATTLE.ROUND_TIME_SEC * 1000 + 1).events.find((e) => e.k === 'round');
    };
    expect(finish(140, 182)).toMatchObject({ winner: 'draw' });
    expect(finish(130, 140)).toMatchObject({ winner: 'p1' }); // 93 % contre 77 %
    expect(finish(70, 100)).toMatchObject({ winner: 'p2' }); // 50 % contre 55 %
  });

  it('égalité au chrono = round nul (draw), personne ne marque', () => {
    let s = newBattle();
    s.p1.hp = 60;
    s.p2.hp = 60;
    const r = tick(s, T0 + BATTLE.ROUND_TIME_SEC * 1000 + 1);
    expect(r.state.phase).toBe('ROUND_END');
    expect(r.state.p1.rounds).toBe(0);
    expect(r.state.p2.rounds).toBe(0);
    expect(r.events.some((e) => e.k === 'round' && e.winner === 'draw')).toBe(true);
  });

  it('après ROUND_END, tick relance un nouveau round avec PV restaurés', () => {
    let s = newBattle();
    s.p2.hp = 1;
    s = applyExecute(s, 'p1', 'ls', T0, 500).state; // KO, ROUND_END
    s = tick(s, T0 + BATTLE.ROUND_END_MS + 1).state;
    expect(s.phase).toBe('FIGHT');
    expect(s.round).toBe(2);
    expect(s.p1.hp).toBe(BATTLE.BASE_HP);
    expect(s.p2.hp).toBe(BATTLE.BASE_HP);
    expect(s.timerSec).toBe(BATTLE.ROUND_TIME_SEC);
  });

  it('2 rounds gagnants = MATCH_OVER', () => {
    let s = newBattle();
    // round 1
    s.p2.hp = 1;
    s = applyExecute(s, 'p1', 'ls', T0, 500).state;
    s = tick(s, T0 + BATTLE.ROUND_END_MS + 1).state; // round 2
    s.p2.hp = 1;
    s = applyExecute(s, 'p1', 'ls', T0 + 10_000, 500).state;
    const r = tick(s, T0 + 10_000 + BATTLE.ROUND_END_MS + 1);
    expect(r.state.phase).toBe('MATCH_OVER');
    expect(r.state.winnerSide).toBe('p1');
    expect(r.events.some((e) => e.k === 'match' && e.winner === 'p1')).toBe(true);
  });

  it('3 rounds sans 2 victoires = match nul', () => {
    let s = newBattle();
    // p1 gagne le round 1, p2 gagne le round 2, round 3 au chrono égalité
    s.p2.hp = 1;
    s = applyExecute(s, 'p1', 'ls', T0, 500).state;
    s = tick(s, T0 + BATTLE.ROUND_END_MS + 1).state; // round 2
    s.p1.hp = 1;
    s = applyExecute(s, 'p2', 'dir', T0 + 10_000, 500).state;
    s = tick(s, T0 + 10_000 + BATTLE.ROUND_END_MS + 1).state; // round 3
    s.p1.hp = 50;
    s.p2.hp = 50;
    const r = tick(s, T0 + 20_000 + BATTLE.ROUND_TIME_SEC * 1000);
    // round 3 au chrono = draw, puis round >= MAX_ROUNDS -> match nul
    const r2 = tick(r.state, T0 + 20_000 + BATTLE.ROUND_TIME_SEC * 1000 + BATTLE.ROUND_END_MS + 1);
    expect(r2.state.phase).toBe('MATCH_OVER');
    expect(r2.state.winnerSide).toBe('draw');
  });
});

describe('déterminisme (solo == en ligne)', () => {
  it('la même séquence d\'entrées donne le même état', () => {
    const run = () => {
      let s = newBattle();
      s = applyTyping(s, 'p1', 'sudo nmap -sV 10.0.0.1', T0).state;
      s = applyExecute(s, 'p1', 'sudo nmap -sV 10.0.0.1', T0 + 2300, 2300).state;
      s = applyExecute(s, 'p2', 'ipconfig /all', T0 + 5000, 1800).state;
      s = tick(s, T0 + 6000).state;
      return JSON.stringify(s);
    };
    expect(run()).toBe(run());
  });
});

describe('C5 — solo et en ligne passent par le même moteur', () => {
  it('une même commande fait les mêmes dégâts des deux côtés (rules.ts partagé)', () => {
    // Côté "serveur" : applyExecute avec durée mesurée par le serveur.
    const server = createBattle(
      { fighterId: 'linus', shell: 'linux' },
      { fighterId: 'ballmer', shell: 'windows' },
      { now: T0 }
    );
    const rServer = applyExecute(server, 'p1', 'sudo nmap -sV 10.0.0.1', T0 + 2500, 2500);
    // Côté "solo" : même moteur, même entrées.
    const solo = createBattle(
      { fighterId: 'linus', shell: 'linux' },
      { fighterId: 'ballmer', shell: 'windows' },
      { now: T0 }
    );
    const rSolo = applyExecute(solo, 'p1', 'sudo nmap -sV 10.0.0.1', T0 + 2500, 2500);
    const hS = rServer.events.find((e) => e.k === 'hit');
    const hL = rSolo.events.find((e) => e.k === 'hit');
    expect(hS).toEqual(hL);
    expect(solo.p2.hp).toBe(server.p2.hp);
  });
});
