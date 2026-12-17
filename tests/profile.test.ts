// Tests du profil local (créateur de combattant, démo solo).
import { describe, expect, it } from 'vitest';
import {
  clearProfile,
  isFighterId,
  loadProfile,
  PROFILE_KEY,
  saveProfile,
  validatePseudo,
  type StorageLike,
} from '../src/client/profile.ts';

function fakeStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('validatePseudo', () => {
  it('accepte un pseudo valide et le trim', () => {
    expect(validatePseudo('  Azoth_01 ')).toEqual({ ok: true, pseudo: 'Azoth_01' });
  });
  it('rejette vide, trop court, trop long, caractères interdits', () => {
    expect(validatePseudo('ab').ok).toBe(false);
    expect(validatePseudo('').ok).toBe(false);
    expect(validatePseudo('a'.repeat(19)).ok).toBe(false);
    expect(validatePseudo('pseudo avec espace').ok).toBe(false);
    expect(validatePseudo('pseudo!').ok).toBe(false);
  });
});

describe('isFighterId', () => {
  it('accepte les 12 combattants, rejette le reste', () => {
    expect(isFighterId('linus')).toBe(true);
    expect(isFighterId('gates')).toBe(true);
    expect(isFighterId('chauve')).toBe(false);
    expect(isFighterId(42)).toBe(false);
  });
});

describe('save/load/clear profile', () => {
  it('aller-retour save -> load', () => {
    const s = fakeStorage();
    saveProfile(s, { pseudo: 'Recette', fighterId: 'tux', createdAt: 123 });
    expect(loadProfile(s)).toEqual({ pseudo: 'Recette', fighterId: 'tux', createdAt: 123 });
  });
  it('null si rien en storage', () => {
    expect(loadProfile(fakeStorage())).toBeNull();
  });
  it('null si JSON corrompu', () => {
    const s = fakeStorage();
    s.setItem(PROFILE_KEY, '{oops');
    expect(loadProfile(s)).toBeNull();
  });
  it('null si fighterId inconnu', () => {
    const s = fakeStorage();
    s.setItem(PROFILE_KEY, JSON.stringify({ pseudo: 'Ok', fighterId: 'inconnu', createdAt: 1 }));
    expect(loadProfile(s)).toBeNull();
  });
  it('null si pseudo invalide', () => {
    const s = fakeStorage();
    s.setItem(PROFILE_KEY, JSON.stringify({ pseudo: 'a', fighterId: 'linus', createdAt: 1 }));
    expect(loadProfile(s)).toBeNull();
  });
  it('clearProfile supprime la clé', () => {
    const s = fakeStorage();
    saveProfile(s, { pseudo: 'Recette', fighterId: 'clippy', createdAt: 5 });
    clearProfile(s);
    expect(loadProfile(s)).toBeNull();
    expect(s.data.has(PROFILE_KEY)).toBe(false);
  });
});
