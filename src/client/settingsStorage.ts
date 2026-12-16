// Persistance locale des réglages de combat (clé JSON, tolérante à la corruption).
import { DEFAULT_SETTINGS } from '../data/fightersAndStages';
import { normalizeKeymap } from '../shared/controls/localKeymap';
import type { GameSettings } from '../types/game';

const LS_KEY = 'kk2.settings.v1';

export function loadGameSettings(storage?: { getItem(k: string): string | null }): GameSettings {
  const s = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!s) return { ...DEFAULT_SETTINGS };
  try {
    const raw = JSON.parse(s.getItem(LS_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...raw, localKeymap: normalizeKeymap(raw.localKeymap) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings, storage?: { setItem(k: string, v: string): void }): void {
  const s = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!s) return;
  s.setItem(LS_KEY, JSON.stringify(settings));
}
