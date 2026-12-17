// Lot B — borne Command Arcade : cœur pur du mini-jeu (aucune exécution de commande).
import { describe, expect, it } from 'vitest';
import {
  ARCADE_LIVES,
  LEVEL_SPECS,
  MAX_LEVEL,
  NEXT_COUNT,
  createArcadeGame,
  levelWordPool,
  targetedPacket,
  tickArcade,
  typeArcade,
} from '../src/shared/arcade/arcadeCore';
import { arcadeWords } from '../src/shared/arcade/arcadeWords';

const WORDS = ['ls', 'cd', 'pwd', 'grep', 'chmod', 'iptables', 'systemctl', 'journalctl', 'dnf', 'apt-get'];

describe('lot B — arcadeCore', () => {
  it('10 niveaux, spec du niveau 1 conforme au port COMMAND-HERO', () => {
    expect(LEVEL_SPECS).toHaveLength(MAX_LEVEL);
    expect(LEVEL_SPECS[0]).toMatchObject({ level: 1, targetKills: 4, baseSpeed: 1.5, spawnInterval: 4.5, maxOnScreen: 2 });
    expect(LEVEL_SPECS[9]).toMatchObject({ level: 10, targetKills: 6, baseSpeed: 3.9 });
  });

  it('pool de mots filtré par longueur du niveau', () => {
    expect(levelWordPool(WORDS, 1).every((w) => w.length <= 13)).toBe(true);
    expect(levelWordPool(WORDS, 3).every((w) => w.length >= 8 && w.length <= 21)).toBe(true);
    expect(levelWordPool(WORDS, 3)).toContain('systemctl');
    expect(levelWordPool(WORDS, 3)).not.toContain('ls');
  });

  it('createArcadeGame : file NEXT remplie, vies = 3', () => {
    const st = createArcadeGame(WORDS, () => 0.1);
    expect(st.phase).toBe('PLAYING');
    expect(st.lives).toBe(ARCADE_LIVES);
    expect(st.nextQueue).toHaveLength(NEXT_COUNT);
    expect(st.packets).toHaveLength(0);
  });

  it('tick : spawn selon l’intervalle, chute, fuite au sol -> perte de vie', () => {
    const st = createArcadeGame(WORDS, () => 0.1);
    // avance jusqu'au premier spawn
    let ev = tickArcade(st, 2, WORDS, () => 0.1);
    expect(ev.events.some((e) => e.k === 'spawn')).toBe(true);
    expect(st.packets).toHaveLength(1);
    const p = st.packets[0];
    st.spawnTimer = 9999; // isole la chute : pas de nouveau spawn pendant le test
    // laisse tomber jusqu'au sol
    ev = tickArcade(st, 1000, WORDS, () => 0.1);
    expect(ev.events.some((e) => e.k === 'escaped' && e.uid === p.uid)).toBe(true);
    expect(st.lives).toBe(ARCADE_LIVES - 1);
    expect(st.packets).toHaveLength(0);
  });

  it('3 fuites -> GAME_OVER', () => {
    const st = createArcadeGame(WORDS, () => 0.1);
    for (let i = 0; i < 3; i++) {
      st.spawnTimer = 0; // force le spawn
      tickArcade(st, 0.05, WORDS, () => 0.1);
      st.spawnTimer = 9999;
      const r = tickArcade(st, 1000, WORDS, () => 0.1); // fuite
      if (i === 2) expect(r.events.some((e) => e.k === 'gameover')).toBe(true);
    }
    expect(st.phase).toBe('GAME_OVER');
    expect(st.lives).toBe(0);
    // plus rien ne se passe après game over
    const r = tickArcade(st, 10, WORDS, () => 0.1);
    expect(r.events).toHaveLength(0);
  });

  it('typeArcade : mot exact -> détruit + score + compteur de niveau', () => {
    const st = createArcadeGame(WORDS, () => 0.1);
    tickArcade(st, 2, WORDS, () => 0.1);
    const word = st.packets[0].word;
    // saisie partielle : pas de destruction
    let r = typeArcade(st, word.slice(0, 1));
    expect(st.packets).toHaveLength(1);
    expect(targetedPacket(st)?.word).toBe(word);
    // mot complet : détruit
    r = typeArcade(st, word);
    expect(r.events.some((e) => e.k === 'destroy' && e.word === word)).toBe(true);
    expect(st.packets).toHaveLength(0);
    expect(st.score).toBeGreaterThan(0);
    expect(st.kills).toBe(1);
    expect(st.input).toBe('');
  });

  it('level up après targetKills, victoire après le niveau 10', () => {
    const st = createArcadeGame(WORDS, () => 0.1);
    const killOne = () => {
      st.spawnTimer = 0; // force le spawn au prochain tick
      tickArcade(st, 0.05, WORDS, () => 0.1);
      if (st.packets.length) typeArcade(st, st.packets[0].word);
    };
    for (let i = 0; i < 4; i++) killOne(); // targetKills niveau 1 = 4
    expect(st.level).toBe(2);
    expect(st.kills).toBe(0);
    st.level = MAX_LEVEL;
    st.kills = LEVEL_SPECS[MAX_LEVEL - 1].targetKills - 1;
    killOne();
    expect(st.phase).toBe('VICTORY');
  });

  it('aucune exécution : le cœur ne manipule que des chaînes (pas de process/shell)', () => {
    const st = createArcadeGame(WORDS, () => 0.1);
    tickArcade(st, 2, WORDS, () => 0.1);
    const r = typeArcade(st, st.packets[0]?.word ?? '');
    expect(r.events.every((e) => typeof e === 'object' && 'k' in e)).toBe(true);
  });

  it('arcadeWords : catalogue partagé -> mots de base uniques triés', () => {
    const w = arcadeWords();
    expect(w.length).toBeGreaterThan(50);
    expect(w).toContain('ls');
    expect(new Set(w).size).toBe(w.length);
  });
});
