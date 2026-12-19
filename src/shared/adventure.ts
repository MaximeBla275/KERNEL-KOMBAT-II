// KERNEL KOMBAT II — Aventure solo (RPG simple) : logique PURE, testable sans DOM.
// La carte est public/assets/maps/aventure.tmj (objets zone/trainer/boss/exit).
import { z } from 'zod';
import { RPG_MAX_HP, RPG_RECOVERY_HP } from './world/food';
import type { FighterId } from '../types/game';
import { BESTIARY_FIGHTERS } from './bestiary';

/** Créatures du bestiaire uniquement : les combattants du scénario ne sont pas tirés au hasard. */
export const WILD_FIGHTERS: readonly FighterId[] = BESTIARY_FIGHTERS;
export const BOSS_FIGHTER = 'gates' satisfies FighterId;
export const ADVENTURE_TRIALS = [
  { fighterId: 'stallman', name: 'Stallman', mapId: 'aventure' },
  { fighterId: 'redhat', name: 'Red Hat', mapId: 'aventure' },
  { fighterId: 'arch', name: 'Arch', mapId: 'aventure_parc' },
  { fighterId: 'debian', name: 'Debian', mapId: 'aventure_parc' },
  { fighterId: 'ballmer', name: 'Ballmer', mapId: 'aventure_temple' },
  { fighterId: 'explorer', name: 'Explorer', mapId: 'aventure_temple' },
] as const satisfies readonly { fighterId: FighterId; name: string; mapId: string }[];

export type AdventureEncounterKind = 'wild' | 'trainer' | 'boss';
type ChallengeKind = Exclude<AdventureEncounterKind, 'wild'>;
const STORY_DEFEATED_KEYS = [
  ...ADVENTURE_TRIALS.map(({ fighterId }) => `trainer:${fighterId}` as const),
  `boss:${BOSS_FIGHTER}` as const,
];
type ChallengeKey = typeof STORY_DEFEATED_KEYS[number];

export function adventureTrialProgress(defeated: Iterable<string>) {
  const keys = new Set(defeated);
  const remaining = ADVENTURE_TRIALS.filter(({ fighterId }) => !keys.has(`trainer:${fighterId}`));
  return {
    completed: ADVENTURE_TRIALS.length - remaining.length,
    total: ADVENTURE_TRIALS.length,
    remaining,
    unlocked: remaining.length === 0,
  };
}

/** Les monstres ne peuvent pas débloquer le boss, même s'ils réutilisent son moteur de combat. */
export function adventureChallenge(kind: ChallengeKind, id: string, defeated: ReadonlySet<string>):
  { status: 'ready'; key: ChallengeKey; fighterId: FighterId } | { status: 'locked' | 'ignored' } {
  if (kind === 'boss') {
    const key = `boss:${BOSS_FIGHTER}` as const;
    if (id !== BOSS_FIGHTER || defeated.has(key)) return { status: 'ignored' };
    if (!adventureTrialProgress(defeated).unlocked) return { status: 'locked' };
    return { status: 'ready', key, fighterId: BOSS_FIGHTER };
  }
  const trial = ADVENTURE_TRIALS.find(trial => trial.fighterId === id);
  if (!trial) return { status: 'ignored' };
  const key = `trainer:${trial.fighterId}` as const;
  if (defeated.has(key)) return { status: 'ignored' };
  return { status: 'ready', key, fighterId: trial.fighterId };
}

/** Appelée uniquement sur une victoire du joueur ; aucun crédit pour une fuite, un nul ou une défaite. */
export function adventureVictoryKey(kind: AdventureEncounterKind, fighterId: FighterId, defeated: ReadonlySet<string>) {
  if (kind === 'wild') return undefined;
  const challenge = adventureChallenge(kind, fighterId, defeated);
  return challenge.status === 'ready' ? challenge.key : undefined;
}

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

/** Cartes de l'aventure solo (RPG multi-cartes), dans l'ordre du parcours. */
export const ADVENTURE_MAPS: Readonly<Record<string, { file: string; name: string }>> = {
  aventure: { file: 'aventure.tmj', name: 'Route 01' },
  aventure_parc: { file: 'aventure_parc.tmj', name: 'Parc du monde' },
  aventure_temple: { file: 'aventure_temple.tmj', name: 'Temple Linux' },
};

export interface AdventureSave {
  hp: number;
  battlesWon: number;
  battlesLost: number;
  bossDefeated: boolean;
  /** Carte courante + position persistées (reprise de l'aventure). */
  mapId: string;
  x: number;
  y: number;
  /** ids d'objets trainer/boss déjà battus (persistés). */
  defeated: string[];
}

export const DEFAULT_ADVENTURE_SAVE: AdventureSave = {
  hp: RPG_MAX_HP,
  battlesWon: 0,
  battlesLost: 0,
  bossDefeated: false,
  mapId: 'aventure',
  x: 2 * 32,
  y: 10 * 32,
  defeated: [],
};

const mapBounds = {
  aventure: [960, 640],
  aventure_parc: [1280, 832],
  aventure_temple: [896, 576],
} as const;

export const adventureSaveSchema = z.strictObject({
  hp: z.number().int().min(0).max(RPG_MAX_HP),
  battlesWon: z.number().int().min(0).max(1_000_000),
  battlesLost: z.number().int().min(0).max(1_000_000),
  bossDefeated: z.boolean(),
  mapId: z.enum(['aventure', 'aventure_parc', 'aventure_temple']),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  defeated: z.array(z.enum(STORY_DEFEATED_KEYS)).max(STORY_DEFEATED_KEYS.length),
}).refine(save => {
  const [w, h] = mapBounds[save.mapId];
  return save.x < w && save.y < h && new Set(save.defeated).size === save.defeated.length;
});

export function resumeAdventure(save: AdventureSave): AdventureSave {
  return save.hp === 0 ? { ...save, hp: RPG_RECOVERY_HP } : save;
}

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
    const mapId = typeof raw.mapId === 'string' && Object.hasOwn(ADVENTURE_MAPS, raw.mapId) ? raw.mapId : 'aventure';
    return {
      hp: Number.isInteger(raw.hp) ? Math.min(RPG_MAX_HP, Math.max(0, raw.hp)) : RPG_MAX_HP,
      battlesWon: Math.max(0, Number(raw.battlesWon) || 0),
      battlesLost: Math.max(0, Number(raw.battlesLost) || 0),
      bossDefeated: raw.bossDefeated === true,
      mapId,
      x: Number.isFinite(Number(raw.x)) ? Number(raw.x) : 2 * 32,
      y: Number.isFinite(Number(raw.y)) ? Number(raw.y) : 10 * 32,
      defeated: Array.isArray(raw.defeated) ? raw.defeated.filter((d: unknown) => typeof d === 'string') : [],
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


/** Sortie d'une carte d'aventure : transition vers une autre carte, ou quitter. */
export type AdventureExit =
  | { kind: 'map'; mapId: string; spawnId: string }
  | { kind: 'quit' };

export function resolveExit(props: Record<string, unknown>): AdventureExit {
  const tm = props.targetMap;
  if (typeof tm === 'string' && ADVENTURE_MAPS[tm]) {
    return { kind: 'map', mapId: tm, spawnId: String(props.targetSpawn ?? 'default') };
  }
  return { kind: 'quit' };
}

/** Retrouve un objet spawn par id dans les objets parsés d'une carte. */
export function findSpawn(
  objects: Array<{ type: string; properties: Record<string, unknown>; x: number; y: number }>,
  spawnId: string,
): { x: number; y: number } | null {
  const s = objects.find((o) => o.type === 'spawn' && o.properties.spawnId === spawnId)
    ?? objects.find((o) => o.type === 'spawn' && o.properties.spawnId === 'default')
    ?? objects.find((o) => o.type === 'spawn');
  return s ? { x: s.x, y: s.y } : null;
}
