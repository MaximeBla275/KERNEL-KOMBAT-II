// Lot A — duel local 2 joueurs sur un seul clavier/écran.
// Deux groupes de touches simultanés et reconfigurables :
//   - J1 par défaut : les lettres (KeyA..KeyZ) — frappes en direct quand aucun champ n'a le focus
//     (la saisie dans le terminal J1 continue de fonctionner comme avant) ;
//   - J2 par défaut : flèches + pavé numérique (Arrow*, Numpad0..9) — frappes en direct J2,
//     jamais insérées dans un champ de saisie.
// Le navigateur ne distingue pas deux claviers USB pressant la même touche : les groupes
// doivent rester disjoints (dédoublonnage au chargement, un code n'appartient qu'à un groupe).

export interface LocalKeymap {
  p1: string[];
  p2: string[];
}

export const DEFAULT_LOCAL_KEYMAP: LocalKeymap = {
  p1: Array.from({ length: 26 }, (_, i) => `Key${String.fromCharCode(65 + i)}`),
  p2: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ...Array.from({ length: 10 }, (_, i) => `Numpad${i}`)],
};

const LS_KEY = 'kk2.localKeymap.v1';

// src/shared reste pur (pas de DOM) : le storage est fourni par l'appelant (src/client).
export interface KeymapStorage {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export function loadLocalKeymapFrom(storage: KeymapStorage): LocalKeymap {
  try {
    return normalizeKeymap(JSON.parse(storage.getItem(LS_KEY) ?? 'null'));
  } catch {
    return normalizeKeymap(null);
  }
}
export function saveLocalKeymapTo(map: LocalKeymap, storage: KeymapStorage): void {
  storage.setItem(LS_KEY, JSON.stringify(normalizeKeymap(map)));
}

// Codes acceptés : lettres, chiffres, pavé numérique, flèches, F1..F12, espace.
const CODE_RE = /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|NumpadAdd|NumpadSubtract|NumpadMultiply|NumpadDivide|Arrow(Up|Down|Left|Right)|F([1-9]|1[0-2])|Space|Tab)$/;

export function isValidKeyCode(code: string): boolean {
  return CODE_RE.test(code);
}

export function normalizeKeymap(raw: unknown): LocalKeymap {
  const d = DEFAULT_LOCAL_KEYMAP;
  if (!raw || typeof raw !== 'object') return { p1: [...d.p1], p2: [...d.p2] };
  const r = raw as { p1?: unknown; p2?: unknown };
  const clean = (v: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(v)) return [...fallback];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const c of v) {
      if (typeof c === 'string' && isValidKeyCode(c) && !seen.has(c)) {
        seen.add(c);
        out.push(c);
      }
    }
    return out.length > 0 ? out : [...fallback];
  };
  const p1 = clean(r.p1, d.p1);
  const p1Set = new Set(p1);
  // Un code n'appartient qu'à un seul groupe : J2 perd les codes déjà pris par J1.
  const p2 = clean(r.p2, d.p2).filter((c) => !p1Set.has(c));
  return { p1, p2: p2.length > 0 ? p2 : [...d.p2].filter((c) => !p1Set.has(c)) };
}

export function loadLocalKeymap(storage?: KeymapStorage): LocalKeymap {
  if (!storage) return normalizeKeymap(null);
  return loadLocalKeymapFrom(storage);
}

export function saveLocalKeymap(map: LocalKeymap, storage?: KeymapStorage): void {
  if (!storage) return;
  saveLocalKeymapTo(map, storage);
}

/** "KeyA, KeyB, ArrowLeft" -> ['KeyA','KeyB','ArrowLeft'] (dédupliqué, invalides ignorés). */
export function parseKeymapInput(input: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of input.split(/[\s,;]+/)) {
    const c = part.trim();
    if (c && isValidKeyCode(c) && !seen.has(c)) {
      seen.add(c);
      out.push(c);
    }
  }
  return out;
}

export function serializeKeymap(list: string[]): string {
  return list.join(', ');
}

/**
 * Routage pur d'une touche vers un joueur en mode versus.
 * Retourne 'p1' | 'p2' | null. `typingInP1` = le focus est actuellement dans le terminal J1
 * (dans ce cas les lettres sont laissées à la saisie, pas de frappe en direct).
 */
export function keyToSide(code: string, map: LocalKeymap, typingInP1: boolean): 'p1' | 'p2' | null {
  if (map.p2.includes(code)) return 'p2'; // J2 : toujours frappe en direct (jamais du texte)
  if (map.p1.includes(code)) return typingInP1 ? null : 'p1';
  return null;
}
