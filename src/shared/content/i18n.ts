// KERNEL KOMBAT II — accès aux textes du jeu (src/shared/content/fr.json).
// Règle : aucun texte visible par le joueur en dur dans les composants.
// Usage : t('battle.ko') ou t('table.countdown', { n: 3 }).
import fr from './fr.json';

type Vars = Record<string, string | number>;

function lookup(clé: string): string | undefined {
  let cur: unknown = fr;
  for (const part of clé.split('.')) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

/**
 * Renvoie le texte de la clé, avec remplacement des variables {nom}.
 * Clé inconnue -> la clé elle-même entre crochets (visible en test, jamais en prod).
 */
export function t(clé: string, vars?: Vars): string {
  const brut = lookup(clé) ?? `[${clé}]`;
  if (!vars) return brut;
  return brut.replace(/\{(\w+)\}/g, (m, name: string) =>
    vars[name] !== undefined ? String(vars[name]) : m
  );
}

/** Toutes les clés disponibles (utile pour les tests et l'autocomplétion). */
export function allKeys(): string[] {
  const out: string[] = [];
  const walk = (obj: unknown, prefix: string) => {
    if (obj === null || typeof obj !== 'object') return;
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const path = prefix ? `${prefix}.${k}` : k;
      if (typeof v === 'string') out.push(path);
      else walk(v, path); // tableaux de répliques -> clés indexées (rivalry.mirror.0)
    }
  };
  walk(fr, '');
  return out;
}
