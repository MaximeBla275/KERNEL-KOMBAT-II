// Sauvegarde locale du mode Arcade : partie en cours et records. Aucun appel serveur.
// Un stockage plein ou interdit ne bloque jamais le jeu : la partie continue en mémoire.
import { addRecord, parseRecords, type ArcadeRecords } from '../shared/arcadeRun/records';
import { parseRun, serializeRun, type ArcadeRun } from '../shared/arcadeRun/run';
import type { StorageLike } from './profile';

export const ARCADE_RUN_KEY = 'kk2.arcade.run.v1';
export const ARCADE_RECORDS_KEY = 'kk2.arcade.records.v1';

function attempt<T>(action: (storage: StorageLike) => T, fallback: T, storage?: StorageLike): T {
  try {
    return action(storage ?? window.localStorage);
  } catch {
    return fallback;
  }
}

export function loadArcadeRun(storage?: StorageLike): ArcadeRun | null {
  return attempt((s) => parseRun(s.getItem(ARCADE_RUN_KEY)), null, storage);
}

export function saveArcadeRun(run: ArcadeRun, storage?: StorageLike): void {
  attempt((s) => s.setItem(ARCADE_RUN_KEY, serializeRun(run)), undefined, storage);
}

export function clearArcadeRun(storage?: StorageLike): void {
  attempt((s) => s.removeItem(ARCADE_RUN_KEY), undefined, storage);
}

export function loadArcadeRecords(storage?: StorageLike): ArcadeRecords {
  return attempt((s) => parseRecords(s.getItem(ARCADE_RECORDS_KEY)), parseRecords(null), storage);
}

/** Ajoute une partie finie aux records et renvoie la liste à jour. */
export function recordArcadeRun(run: ArcadeRun, now: number, storage?: StorageLike): ArcadeRecords {
  const records = addRecord(loadArcadeRecords(storage), run, now);
  attempt((s) => s.setItem(ARCADE_RECORDS_KEY, JSON.stringify(records)), undefined, storage);
  return records;
}
