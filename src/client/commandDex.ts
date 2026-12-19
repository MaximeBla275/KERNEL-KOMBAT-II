import { BESTIARY, findCreature, findCreatureById } from '../shared/bestiary';
import type { FighterId } from '../types/game';
import { DEX_CARDS, DEX_FAMILIES } from '../shared/commandDexCatalog';
import type { CommandOS } from '../types/game';

const KEY = 'kk2-commande-dex-v1';
type DexStorage = Pick<Storage, 'getItem' | 'setItem'>;

const validIds = new Set([...DEX_CARDS.map(card => card.id), ...BESTIARY.map(card => 'monstre:' + card.id)]);

function storageIfAvailable(): DexStorage | undefined {
  try { return typeof window === 'undefined' ? undefined : window.localStorage; }
  catch { return undefined; }
}

export function readCommandDex(storage = storageIfAvailable()): string[] {
  try {
    const data: unknown = JSON.parse(storage?.getItem(KEY) ?? '[]');
    return Array.isArray(data) ? [...new Set(data.filter((id): id is string => typeof id === 'string' && validIds.has(id)))] : [];
  } catch { return []; }
}

function discover(id: string, storage = storageIfAvailable()): void {
  if (!validIds.has(id)) return;
  try {
    const ids = readCommandDex(storage);
    if (!ids.includes(id)) storage?.setItem(KEY, JSON.stringify([...ids, id]));
  } catch { /* Pas de sauvegarde si le navigateur bloque le stockage. */ }
}

export function recordTrainingDiscovery(cardId: string, storage = storageIfAvailable()) {
  discover('atelier:' + cardId, storage);
}

/** Appelée seulement après k=hit du moteur. Ne conserve ni saisie brute ni arguments. */
export function recordCombatDiscovery(os: CommandOS, validatedText: string, storage = storageIfAvailable()) {
  const clean = validatedText.trim().toLowerCase().replace(/[ \t]+/g, ' ');
  if (os === 'cisco') {
    const name = DEX_FAMILIES.cisco.find(command => clean === 'show ' + command);
    if (name) discover('combat:cisco:' + name, storage);
  } else {
    const base = clean.split(' ', 1)[0];
    if (DEX_FAMILIES[os].includes(base)) discover('combat:' + os + ':' + base, storage);
  }
}

/** Une rencontre complètement jouée en aventure, gagnée ou perdue ; pas à l'ouverture ni à la fuite. */
export function recordCreatureDiscovery(fighterId: FighterId, storage = storageIfAvailable()) {
  const creature = findCreature(fighterId);
  if (creature) discover('monstre:' + creature.id, storage);
}

/** Les monstres de carte ont leur ID, même s’ils partagent un modèle de combat. */
export function recordRouteCreatureDiscovery(id: string, storage = storageIfAvailable()) {
  const creature = findCreatureById(id);
  if (creature?.artTag) discover('monstre:' + creature.id, storage);
}
