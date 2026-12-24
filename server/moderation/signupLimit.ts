// Comptes en série (docs/MODERATION.md § 5) : 3 inscriptions réussies par adresse et par heure.
// Adresses gardées en mémoire une heure au plus, jamais écrites ni journalisées.
import { createRateLimit } from './rateLimit.ts';

const signups = createRateLimit(3, 3_600_000);

/** En IPv6 un foyer possède tout un /64 : on compte par préfixe, sinon la limite ne sert à rien. */
export function networkKey(ip: string | undefined): string {
  const address = (ip ?? 'inconnue').toLowerCase().replace(/^::ffff:(?=\d+\.)/, '').replace(/%.*$/, '');
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const missing = tail === undefined ? 0 : Math.max(0, 8 - left.length - right.length);
  return [...left, ...Array<string>(missing).fill('0'), ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':');
}

export function canSignUp(ip: string | undefined, now: number): boolean {
  return signups.allowed(networkKey(ip), now);
}

export function recordSignUp(ip: string | undefined, now: number): void {
  signups.record(networkKey(ip), now);
}
