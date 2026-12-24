// Liste de mots modifiable sans redéployer : DATA_DIR/moderation/words.txt, relue au plus toutes
// les 5 minutes. Présent, le fichier remplace la liste par défaut (pour pouvoir en retirer un mot).
import fs from 'fs';
import path from 'path';
import { compileWordFilter, type WordFilter } from '../../src/shared/moderation/textFilter.ts';
import { DEFAULT_FORBIDDEN_WORDS } from './defaultWords.ts';
import { MODERATION_DIR } from './store.ts';

export const WORDS_FILE = path.join(MODERATION_DIR, 'words.txt');
export const WORDS_RELOAD_MS = 5 * 60_000;
const MAX_WORDS = 2000;

let filter: WordFilter | null = null;
let checkedAt = -Infinity;
let source: string | null = null;

export function getWordFilter(now: number): WordFilter {
  if (filter && now - checkedAt < WORDS_RELOAD_MS && now >= checkedAt) return filter;
  checkedAt = now;
  let content = '';
  try {
    content = fs.readFileSync(WORDS_FILE, 'utf-8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Liste de mots interdits illisible : la dernière liste connue reste en place.');
      return filter ??= compileWordFilter(DEFAULT_FORBIDDEN_WORDS);
    }
    if (filter && source === null) return filter;
    source = null;
    return filter = compileWordFilter(DEFAULT_FORBIDDEN_WORDS);
  }
  if (filter && source === content) return filter;
  source = content;
  const words = content.split(/\r?\n/).map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  return filter = compileWordFilter(words.slice(0, MAX_WORDS));
}

/** Oublie la liste en mémoire : relue au prochain appel (démarrage et tests). */
export function reloadWords(): void {
  filter = null;
  source = null;
  checkedAt = -Infinity;
}
