// Anti-spam du chat (docs/MODERATION.md § 5) : règles pures, l'heure est passée en paramètre.
import { foldText } from './textFilter.ts';

export const AUTO_MUTE_MS = 5 * 60_000;
const REPEAT_WINDOW_MS = 30_000;
const REPEAT_LIMIT = 3; // le 3ᵉ message identique est refusé
const BURST_WINDOW_MS = 5_000;
const BURST_LIMIT = 5; // le 6ᵉ message est refusé
const STRIKE_WINDOW_MS = 60_000;
const SPAM_STRIKES = 2; // premier abus : message ignoré ; second dans la minute : muet
const FILTERED_LIMIT = 3; // 3ᵉ message filtré dans la minute : muet

export interface ChatTrack {
  sent: { at: number; key: string }[];
  spam: number[];
  filtered: number[];
}

export function createChatTrack(): ChatTrack {
  return { sent: [], spam: [], filtered: [] };
}

export type SpamVerdict = 'ok' | 'repeat' | 'burst' | 'mute';

const recent = (stamps: number[], now: number) => stamps.filter((at) => now - at < STRIKE_WINDOW_MS);

function messageKey(text: string): string {
  const folded = foldText(text);
  return folded.replace(/[^\p{L}\p{N}]/gu, '') || folded.replace(/\s/g, '');
}

/** À appeler pour chaque message reçu, même s'il est refusé ensuite. */
export function trackMessage(track: ChatTrack, text: string, now: number): SpamVerdict {
  const key = messageKey(text);
  track.sent = track.sent.filter(({ at }) => now - at < REPEAT_WINDOW_MS);
  track.sent.push({ at: now, key });
  const burst = track.sent.filter(({ at }) => now - at < BURST_WINDOW_MS).length > BURST_LIMIT;
  const repeat = track.sent.filter((message) => message.key === key).length >= REPEAT_LIMIT;
  if (!burst && !repeat) return 'ok';
  track.spam = [...recent(track.spam, now), now];
  if (track.spam.length >= SPAM_STRIKES) {
    track.spam = [];
    return 'mute';
  }
  return burst ? 'burst' : 'repeat';
}

/** Compte un message contenant un mot interdit ; `true` quand le muet automatique s'applique. */
export function trackFiltered(track: ChatTrack, now: number): boolean {
  track.filtered = [...recent(track.filtered, now), now];
  if (track.filtered.length < FILTERED_LIMIT) return false;
  track.filtered = [];
  return true;
}

/** Plus de 20 caractères et plus de 70 % de capitales : tout passe en minuscules. */
export function softenCapitals(text: string): string {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const capitals = text.match(/\p{Lu}/gu)?.length ?? 0;
  return text.length > 20 && letters > 0 && capitals / letters > 0.7 ? text.toLowerCase() : text;
}
