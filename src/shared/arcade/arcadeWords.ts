// Lot B — mots de la borne arcade : noms de base des commandes du catalogue partagé.
import { ALL_COMMANDS } from '../combat/commands/multiOsCommands';

let cached: string[] | null = null;

/** Noms de commandes uniques (sans arguments), triés, prêts pour le mini-jeu. */
export function arcadeWords(): string[] {
  if (cached) return cached;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of ALL_COMMANDS) {
    const base = c.cmd.split(' ')[0].trim();
    if (base && /^[a-zA-Z0-9._-]+$/.test(base) && !seen.has(base)) {
      seen.add(base);
      out.push(base);
    }
  }
  out.sort((a, b) => a.length - b.length || a.localeCompare(b));
  cached = out;
  return out;
}
