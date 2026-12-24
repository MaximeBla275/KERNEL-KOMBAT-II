// Codes de secours (docs/DONNEES_PERSONNELLES.md § 3) : affichés une seule fois,
// seules leurs empreintes sont gardées. Un code utilisé est retiré de la liste.
import crypto from 'crypto';

export const RECOVERY_CODE_COUNT = 8;
// Sans I, L, O, U, 0 ni 1 : pas de confusion à la relecture d'un code recopié à la main.
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 8;

/** Un sel par lot : une tentative ne coûte qu'un seul calcul scrypt, quel que soit le nombre de codes. */
export interface StoredRecovery {
  salt: string;
  hashes: string[];
}

// Coût réduit par rapport aux mots de passe : un code est aléatoire (29^8 possibilités), et l'inscription
// en calcule huit d'un coup dans le processus qui fait aussi avancer les duels.
const SCRYPT_COST = 4096;

function digest(code: string, salt: string): string {
  return crypto.scryptSync(code, salt, 32, { N: SCRYPT_COST }).toString('hex');
}

/** Accepte minuscules, espaces et tirets oubliés ; null si ce n'est pas la forme d'un code. */
export function normalizeRecoveryCode(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length > 40) return null;
  const compact = raw.toUpperCase().replace(/[\s-]/g, '');
  if (compact.length !== CODE_LENGTH + 2 || !compact.startsWith('KK')) return null;
  const body = compact.slice(2);
  return [...body].every((c) => ALPHABET.includes(c)) ? body : null;
}

export function createRecovery(): { codes: string[]; stored: StoredRecovery } {
  const bodies = new Set<string>();
  while (bodies.size < RECOVERY_CODE_COUNT) {
    bodies.add(Array.from({ length: CODE_LENGTH }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]).join(''));
  }
  const salt = crypto.randomBytes(16).toString('hex');
  return {
    codes: [...bodies].map((b) => `KK-${b.slice(0, 4)}-${b.slice(4)}`),
    stored: { salt, hashes: [...bodies].map((b) => digest(b, salt)) },
  };
}

/** Renvoie le lot sans le code utilisé, ou null si le code est refusé. */
export function consumeRecoveryCode(stored: StoredRecovery | undefined, raw: unknown): StoredRecovery | null {
  const code = normalizeRecoveryCode(raw);
  if (!stored || !code) return null;
  const attempt = Buffer.from(digest(code, stored.salt), 'hex');
  const index = stored.hashes.findIndex((h) => {
    const known = Buffer.from(h, 'hex');
    return known.length === attempt.length && crypto.timingSafeEqual(known, attempt);
  });
  if (index < 0) return null;
  return { ...stored, hashes: stored.hashes.filter((_, i) => i !== index) };
}
