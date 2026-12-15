// src/shared/ est importé par le client ET le serveur : il doit rester du code pur.
// Ce test lit les sources de src/shared/ et refuse tout import/interdit lié au DOM,
// au réseau, au système de fichiers ou à l'horloge système.
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';

const SHARED_DIR = path.resolve(import.meta.dirname, '../src/shared');

function listTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...listTsFiles(p));
    else if (e.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

const FORBIDDEN = [
  /from\s+['"]react['"]/,
  /\bwindow\b/, /\bdocument\b/, /\blocalStorage\b/, /\bsessionStorage\b/,
  /\bWebSocket\b/,
  /from\s+['"](node:)?fs['"]/, /from\s+['"]path['"]/,
  /\bDate\.now\s*\(/, /\bnew Date\s*\(/, /\bperformance\.now\s*\(/,
];

describe('pureté de src/shared/', () => {
  const files = listTsFiles(SHARED_DIR);
  it('src/shared/ contient au moins un fichier', () => {
    expect(files.length).toBeGreaterThan(0);
  });
  for (const f of files) {
    it(`${path.relative(SHARED_DIR, f)} est du code pur`, () => {
      const src = fs.readFileSync(f, 'utf-8');
      for (const re of FORBIDDEN) {
        expect(src.match(re), `interdit dans src/shared: ${re}`).toBeNull();
      }
    });
  }
});
