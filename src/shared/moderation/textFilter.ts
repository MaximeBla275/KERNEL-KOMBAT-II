// Filtre de mots interdits (docs/MODERATION.md § 5) : accents, l33t, lettres répétées ou
// séparées, avec frontières de mots pour ne pas toucher « dispute », « technique » ou « retard ».
//
// Une entrée est un mot (`salope`). `*` au début ou à la fin accepte aussi les mots qui le
// contiennent (`*connard*` attrape « groconnard42 »). Une espace accepte tout séparateur.

const HOMOGLYPHS: Record<string, string> = {
  а: 'a', е: 'e', о: 'o', р: 'p', с: 'c', х: 'x', у: 'y', і: 'i', ѕ: 's', ԁ: 'd', ո: 'n',
  œ: 'oe', æ: 'ae', ß: 'ss', ı: 'i',
};
const LETTERS: Record<string, string> = {
  a: 'a4@', b: 'b8', e: 'e3€', i: 'i1!', l: 'l1', o: 'o0', s: 's5$', t: 't7',
};
const INVISIBLE = /[\p{M}\p{Cf}\u034f\u3164]/u;
const MASK = '****';

interface Folded { text: string; source: number[] }

/** Minuscules sans accent ni caractère invisible ; `source` relie chaque lettre au texte d'origine. */
function fold(input: string): Folded {
  let text = '';
  const source: number[] = [];
  let index = 0;
  for (const char of input) {
    for (const part of char.normalize('NFKD').toLowerCase()) {
      if (INVISIBLE.test(part)) continue;
      const plain = HOMOGLYPHS[part] ?? part;
      text += plain;
      for (let i = 0; i < plain.length; i++) source.push(index);
    }
    index += char.length;
  }
  return { text, source };
}

export function foldText(input: string): string {
  return fold(input).text;
}

const escape = (char: string) => char.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&');
const variants = (char: string) => LETTERS[char] ? `[${LETTERS[char]}]` : escape(char);

function wordPattern(word: string): string {
  const runs = [...word.matchAll(/(.)\1*/gsu)].map(([run]) => ({ char: run[0], count: run.length }));
  // Ponctuation facultative entre les lettres : « c.o.n.n.a.r.d », « con_nard ».
  const compact = runs.map(({ char, count }) => {
    if (char === ' ') return '[\\s._*-]+';
    const one = variants(char);
    // Une lettre simple reste simple (« conn » n'est pas une insulte), mais « cooool » est replié.
    return count === 1 ? `(?:${one}{3,}|${one})` : `${one}(?:[._*-]?${one})+`;
  }).join('[._*-]?');
  // Toutes les lettres espacées : « c o n n a r d ».
  const spaced = word.length < 4 || word.includes(' ') ? '' : [...word].map(variants).join('[\\s._*-]+');
  return spaced ? `(?:${compact}|${spaced})` : compact;
}

export interface WordFilter { readonly rules: readonly RegExp[] }

export function compileWordFilter(entries: readonly string[]): WordFilter {
  const rules: RegExp[] = [];
  for (const raw of new Set(entries.map((entry) => foldText(entry).trim().replace(/\s+/g, ' ')))) {
    const word = raw.replace(/^\*+|\*+$/g, '').trim();
    if (word.length < 2) continue; // une lettre seule bloquerait presque tout
    const before = raw.startsWith('*') ? '(?<!\\p{L})\\p{L}*' : '(?<!\\p{L})'; // toujours depuis un début de mot : temps linéaire
    const after = raw.endsWith('*') ? '\\p{L}*' : `${/[sx]$/.test(word) ? '' : '[sx]?'}(?!\\p{L})`;
    rules.push(new RegExp(before + wordPattern(word) + after, 'gu'));
  }
  return { rules };
}

function findRanges(filter: WordFilter, input: string): [number, number][] {
  const { text, source } = fold(input);
  const ranges: [number, number][] = [];
  for (const rule of filter.rules) {
    for (const match of text.matchAll(rule)) {
      if (!/\p{L}/u.test(match[0])) continue; // un nombre n'est pas un mot en l33t
      const start = source[match.index];
      const last = source[match.index + match[0].length - 1];
      ranges.push([start, last + (input.codePointAt(last)! > 0xffff ? 2 : 1)]);
    }
  }
  return ranges.sort((a, b) => a[0] - b[0]);
}

/** Remplace chaque mot interdit par `****`. */
export function maskForbiddenWords(filter: WordFilter, input: string): { text: string; masked: boolean } {
  const ranges = findRanges(filter, input);
  if (ranges.length === 0) return { text: input, masked: false };
  let text = '';
  let end = 0;
  for (const [from, to] of ranges) {
    if (from >= end) text += input.slice(end, from) + MASK;
    end = Math.max(end, to);
  }
  return { text: text + input.slice(end), masked: true };
}

/** Pour un pseudo ou un nom affiché : « LeConnard42 » est aussi lu « Le Connard42 ». */
export function hasForbiddenWord(filter: WordFilter, input: string): boolean {
  return findRanges(filter, input).length > 0
    || findRanges(filter, input.replace(/(\p{Ll})(?=\p{Lu})/gu, '$1 ')).length > 0;
}
