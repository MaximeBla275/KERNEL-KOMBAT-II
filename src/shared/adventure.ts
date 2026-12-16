// KERNEL KOMBAT II — Aventure solo (RPG simple) : logique PURE, testable sans DOM.
// La carte est public/assets/maps/aventure.tmj (objets zone/trainer/boss/exit).
import type { FighterId } from '../types/game';

/** Combattants sauvages possibles (hors boss). */
export const WILD_FIGHTERS: readonly FighterId[] = [
  'tux', 'stallman', 'redhat', 'arch', 'debian',
  'ballmer', 'clippy', 'bsod', 'explorer', 'cortana',
];

export const BOSS_FIGHTER: FighterId = 'gates';

/** Probabilité de rencontre par pas dans les hautes herbes. */
export const ENCOUNTER_CHANCE = 0.14;
/** Cooldown anti-spam entre deux rencontres (ms). */
export const ENCOUNTER_COOLDOWN_MS = 2500;

/** Tirage de rencontre : true si un combat sauvage démarre. */
export function rollEncounter(rng: () => number, chance = ENCOUNTER_CHANCE): boolean {
  return rng() < chance;
}

/** Choisit un adversaire sauvage (uniforme parmi WILD_FIGHTERS). */
export function pickWildFighter(rng: () => number): FighterId {
  return WILD_FIGHTERS[Math.floor(rng() * WILD_FIGHTERS.length) % WILD_FIGHTERS.length];
}

/** Un point est-il dans un rectangle d'objet Tiled ? */
export function pointInRect(px: number, py: number, r: { x: number; y: number; width: number; height: number }): boolean {
  return px >= r.x && px <= r.x + r.width && py >= r.y && py <= r.y + r.height;
}

export const ADVENTURE_SAVE_KEY = 'kk2.aventure.v1';

export interface AdventureSave {
  battlesWon: number;
  battlesLost: number;
  bossDefeated: boolean;
}

export const DEFAULT_ADVENTURE_SAVE: AdventureSave = {
  battlesWon: 0,
  battlesLost: 0,
  bossDefeated: false,
};

export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

/** Charge la sauvegarde ; sans storage fourni (tests/SSR) -> valeurs par défaut. */
export function loadAdventureSave(storage?: StorageLike): AdventureSave {
  const s = storage;
  if (!s) return { ...DEFAULT_ADVENTURE_SAVE };
  try {
    const raw = JSON.parse(s.getItem(ADVENTURE_SAVE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_ADVENTURE_SAVE };
    return {
      battlesWon: Math.max(0, Number(raw.battlesWon) || 0),
      battlesLost: Math.max(0, Number(raw.battlesLost) || 0),
      bossDefeated: raw.bossDefeated === true,
    };
  } catch {
    return { ...DEFAULT_ADVENTURE_SAVE };
  }
}

export function saveAdventureSave(save: AdventureSave, storage?: StorageLike): void {
  const s = storage;
  if (!s) return;
  s.setItem(ADVENTURE_SAVE_KEY, JSON.stringify(save));
}
