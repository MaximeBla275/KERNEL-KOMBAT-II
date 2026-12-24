// Comptes en série (docs/MODERATION.md § 5) : 3 inscriptions réussies par adresse et par heure.
// Adresses gardées en mémoire une heure au plus, jamais écrites ni journalisées.
const WINDOW_MS = 3_600_000;
const MAX_SIGNUPS = 3;

const signups = new Map<string, number[]>();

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
  for (const [key, stamps] of signups) {
    const kept = stamps.filter((at) => now - at < WINDOW_MS);
    if (kept.length) signups.set(key, kept); else signups.delete(key);
  }
  return (signups.get(networkKey(ip))?.length ?? 0) < MAX_SIGNUPS;
}

export function recordSignUp(ip: string | undefined, now: number): void {
  const key = networkKey(ip);
  signups.set(key, [...(signups.get(key) ?? []), now]);
}
