// Lot B — borne "Command Arcade" : cœur pur du mini-jeu COMMAND-HERO
// (porté des mécaniques de propann/MU-TH-UR-6001@0ee83dca components/command-arcade :
//  commandes qui tombent en 3 colonnes, taper le mot pour le détruire, 10 niveaux,
//  file NEXT, score, 3 boucliers). Aucune commande n'est JAMAIS exécutée :
//  le jeu ne fait que comparer des chaînes côté client.

export interface ArcadeLevelSpec {
  level: number;
  title: string;
  targetKills: number;
  baseSpeed: number; // %/s de chute
  spawnInterval: number; // s
  maxOnScreen: number;
  minLen: number;
  maxLen: number;
}

export const MAX_LEVEL = 10;
export const ARCADE_LANES = 3;
export const ARCADE_LIVES = 3;
export const NEXT_COUNT = 3;

export const LEVEL_SPECS: ArcadeLevelSpec[] = [
  { level: 1, title: 'Recrue Terminal', targetKills: 4, baseSpeed: 1.5, spawnInterval: 4.5, maxOnScreen: 2, minLen: 1, maxLen: 13 },
  { level: 2, title: 'Opérateur Junior', targetKills: 4, baseSpeed: 1.75, spawnInterval: 4.2, maxOnScreen: 2, minLen: 5, maxLen: 17 },
  { level: 3, title: 'Technicien Poste', targetKills: 4, baseSpeed: 2.0, spawnInterval: 4.0, maxOnScreen: 3, minLen: 8, maxLen: 21 },
  { level: 4, title: 'Admin Réseau L2', targetKills: 4, baseSpeed: 2.25, spawnInterval: 3.8, maxOnScreen: 3, minLen: 11, maxLen: 25 },
  { level: 5, title: 'Admin Linux', targetKills: 4, baseSpeed: 2.5, spawnInterval: 3.5, maxOnScreen: 3, minLen: 14, maxLen: 29 },
  { level: 6, title: 'Défense Pare-feu', targetKills: 5, baseSpeed: 2.8, spawnInterval: 3.3, maxOnScreen: 3, minLen: 17, maxLen: 34 },
  { level: 7, title: 'Spécialiste CLI', targetKills: 5, baseSpeed: 3.05, spawnInterval: 3.1, maxOnScreen: 4, minLen: 20, maxLen: 40 },
  { level: 8, title: 'Ingénieur Systèmes', targetKills: 5, baseSpeed: 3.3, spawnInterval: 2.9, maxOnScreen: 4, minLen: 23, maxLen: 48 },
  { level: 9, title: 'Architecte Multi-OS', targetKills: 5, baseSpeed: 3.6, spawnInterval: 2.7, maxOnScreen: 4, minLen: 26, maxLen: 60 },
  { level: 10, title: 'Boss Terminal TSSR', targetKills: 6, baseSpeed: 3.9, spawnInterval: 2.5, maxOnScreen: 4, minLen: 30, maxLen: 120 },
];

export interface FallingPacket {
  uid: string;
  word: string;
  lane: number;
  yPercent: number; // 0 (haut) -> 100 (sol = a touché)
  speed: number; // %/s
}

export type ArcadePhase = 'PLAYING' | 'GAME_OVER' | 'VICTORY';

export interface ArcadeState {
  phase: ArcadePhase;
  score: number;
  level: number;
  kills: number; // kills du niveau courant
  lives: number;
  packets: FallingPacket[];
  nextQueue: string[]; // têtes de file des prochains spawns
  spawnTimer: number; // s avant prochain spawn
  input: string; // saisie courante du joueur
  totalKills: number;
}

export type ArcadeEvent =
  | { k: 'spawn'; packet: FallingPacket }
  | { k: 'destroy'; uid: string; word: string; score: number }
  | { k: 'escaped'; uid: string; word: string; lives: number }
  | { k: 'levelup'; level: number }
  | { k: 'gameover' }
  | { k: 'victory' };

export interface ArcadeResult {
  state: ArcadeState;
  events: ArcadeEvent[];
}

let uidCounter = 0;
function nextUid(): string {
  uidCounter += 1;
  return `pkt-${uidCounter}`;
}

/** Construit le pool de mots du niveau à partir du catalogue de commandes (mots de base). */
export function levelWordPool(words: string[], level: number): string[] {
  const spec = LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, level - 1))];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of words) {
    const w2 = w.trim();
    if (w2.length >= spec.minLen && w2.length <= spec.maxLen && !seen.has(w2)) {
      seen.add(w2);
      out.push(w2);
    }
  }
  return out;
}

function pickFrom(pool: string[], rng: () => number): string {
  return pool[Math.floor(rng() * pool.length)];
}

export function createArcadeGame(words: string[], rng: () => number = Math.random): ArcadeState {
  const pool1 = levelWordPool(words, 1);
  const nextQueue: string[] = [];
  for (let i = 0; i < NEXT_COUNT; i++) nextQueue.push(pool1.length ? pickFrom(pool1, rng) : '');
  return {
    phase: 'PLAYING',
    score: 0,
    level: 1,
    kills: 0,
    lives: ARCADE_LIVES,
    packets: [],
    nextQueue,
    spawnTimer: 1.2,
    input: '',
    totalKills: 0,
  };
}

function refillNext(state: ArcadeState, words: string[], rng: () => number): void {
  const pool = levelWordPool(words, state.level);
  while (state.nextQueue.length < NEXT_COUNT) {
    state.nextQueue.push(pool.length ? pickFrom(pool, rng) : '');
  }
}

/** Fait tomber les paquets, spawn selon l'intervalle du niveau. Ne touche PAS à la saisie. */
export function tickArcade(state: ArcadeState, dtSec: number, words: string[], rng: () => number = Math.random): ArcadeResult {
  const events: ArcadeEvent[] = [];
  if (state.phase !== 'PLAYING') return { state, events };

  const spec = LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, state.level - 1))];

  // spawn
  state.spawnTimer -= dtSec;
  if (state.spawnTimer <= 0 && state.packets.length < spec.maxOnScreen) {
    state.spawnTimer = spec.spawnInterval;
    const word = state.nextQueue.shift() ?? '';
    refillNext(state, words, rng);
    const laneCounts = [0, 1, 2].map((l) => state.packets.filter((p) => p.lane === l && p.yPercent < 42).length);
    const minCount = Math.min(...laneCounts);
    const lanes = [0, 1, 2].filter((l) => laneCounts[l] === minCount);
    const lane = lanes[Math.floor(rng() * lanes.length)];
    const lengthFactor = Math.max(0.5, 16 / Math.max(12, word.length));
    const packet: FallingPacket = {
      uid: nextUid(),
      word,
      lane,
      yPercent: 2,
      speed: spec.baseSpeed * lengthFactor,
    };
    state.packets.push(packet);
    events.push({ k: 'spawn', packet });
  }

  // chute + fuite (sol)
  const survivors: FallingPacket[] = [];
  for (const p of state.packets) {
    p.yPercent += p.speed * dtSec;
    if (p.yPercent >= 100) {
      state.lives -= 1;
      events.push({ k: 'escaped', uid: p.uid, word: p.word, lives: state.lives });
      if (state.lives <= 0) {
        state.phase = 'GAME_OVER';
        events.push({ k: 'gameover' });
        return { state, events };
      }
    } else {
      survivors.push(p);
    }
  }
  state.packets = survivors;
  return { state, events };
}

/**
 * Saisie du joueur : on détruit le paquet dont le mot correspond exactement à la saisie
 * (la saisie partielle surligne le préfixe). Jamais d'exécution de commande.
 */
export function typeArcade(state: ArcadeState, input: string): ArcadeResult {
  const events: ArcadeEvent[] = [];
  if (state.phase !== 'PLAYING') return { state, events };
  state.input = input;
  const exact = state.packets.find((p) => p.word === input && input.length > 0);
  if (exact) {
    state.packets = state.packets.filter((p) => p.uid !== exact.uid);
    state.kills += 1;
    state.totalKills += 1;
    const gained = 10 + exact.word.length * 5;
    state.score += gained;
    state.input = '';
    events.push({ k: 'destroy', uid: exact.uid, word: exact.word, score: gained });
    const spec = LEVEL_SPECS[Math.min(MAX_LEVEL - 1, Math.max(0, state.level - 1))];
    if (state.kills >= spec.targetKills) {
      if (state.level >= MAX_LEVEL) {
        state.phase = 'VICTORY';
        events.push({ k: 'victory' });
      } else {
        state.level += 1;
        state.kills = 0;
        events.push({ k: 'levelup', level: state.level });
      }
    }
  }
  return { state, events };
}

/** Mot actuellement ciblé (préfixe le plus long correspondant à la saisie). */
export function targetedPacket(state: ArcadeState): FallingPacket | null {
  let best: FallingPacket | null = null;
  for (const p of state.packets) {
    if (state.input.length > 0 && p.word.startsWith(state.input)) {
      if (!best || p.yPercent > best.yPercent) best = p;
    }
  }
  return best;
}
