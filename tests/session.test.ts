import { expect, it } from 'vitest';
import { loadSession, saveSession, clearSession } from '../src/App.tsx';

function memStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
}

it('session : save -> load -> clear', () => {
  const s = memStorage();
  expect(loadSession(s)).toBeNull();
  saveSession(s, 'tok_abcdef1234567890');
  expect(loadSession(s)).toBe('tok_abcdef1234567890');
  // jamais de mot de passe stocké
  expect(JSON.stringify(s.dump())).not.toMatch(/password/i);
  clearSession(s);
  expect(loadSession(s)).toBeNull();
});

it('session : contenu corrompu -> null (pas de crash)', () => {
  const s = memStorage();
  s.setItem('kk2.session.v1', '{cassé');
  expect(loadSession(s)).toBeNull();
  s.setItem('kk2.session.v1', JSON.stringify({ token: 42 }));
  expect(loadSession(s)).toBeNull();
  s.setItem('kk2.session.v1', JSON.stringify({ token: 'court' }));
  expect(loadSession(s)).toBeNull();
});
