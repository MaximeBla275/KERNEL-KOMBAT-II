// Profil local du joueur (démo solo) : stockage dans localStorage, logique pure testable.
// Aucune dépendance DOM : le storage est injecté (window.localStorage côté client, fake côté tests).
import { FIGHTERS } from '../shared/fighters';
import type { FighterId } from '../types/game';

export interface LocalProfile {
  pseudo: string;
  fighterId: FighterId;
  createdAt: number;
}

export const PROFILE_KEY = 'kk2.profile.v1';

/** Sous-ensemble de l'API Storage utilisable en test. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function isFighterId(v: unknown): v is FighterId {
  return typeof v === 'string' && FIGHTERS.some((f) => f.id === v);
}

/** Pseudo : 3-18 caractères, lettres/chiffres/_/- (mêmes règles que les comptes serveur). */
export function validatePseudo(raw: string): { ok: true; pseudo: string } | { ok: false; error: string } {
  const pseudo = raw.trim();
  if (!/^[a-zA-Z0-9_-]{3,18}$/.test(pseudo)) {
    return {
      ok: false,
      error: 'Le pseudo doit contenir entre 3 et 18 caractères (lettres, chiffres, _ ou -).',
    };
  }
  return { ok: true, pseudo };
}

export function saveProfile(storage: StorageLike, profile: LocalProfile): void {
  storage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

/** Charge le profil ; null si absent, illisible ou invalide (fighterId inconnu, pseudo invalide). */
export function loadProfile(storage: StorageLike, now: number = 1): LocalProfile | null {
  const raw = storage.getItem(PROFILE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LocalProfile>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.pseudo !== 'string' || !validatePseudo(parsed.pseudo).ok) return null;
    if (!isFighterId(parsed.fighterId)) return null;
    if (typeof parsed.createdAt !== 'number') return null;
    return { pseudo: parsed.pseudo, fighterId: parsed.fighterId, createdAt: parsed.createdAt || now };
  } catch {
    return null;
  }
}

export function clearProfile(storage: StorageLike): void {
  storage.removeItem(PROFILE_KEY);
}
