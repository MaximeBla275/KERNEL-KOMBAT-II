// Configuration : variables d'environnement validées (voir .env.example).
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const PORT = Number(process.env.PORT || 3000);
export const IS_PROD = process.env.NODE_ENV === 'production';

// SESSION_SECRET est obligatoire en production : sinon chaque redémarrage déconnecte tout le monde.
if (IS_PROD && !process.env.SESSION_SECRET) {
  console.error('ERREUR: SESSION_SECRET manquant (obligatoire avec NODE_ENV=production). Arrêt.');
  process.exit(1);
}
// Hors production : secret éphémère en mémoire (développement local uniquement).
export const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Pseudos des comptes admin, séparés par des virgules. Le compte doit déjà exister (server/moderation/roles.ts).
export const ADMIN_USERNAMES = (process.env.ADMIN_USERNAMES ?? '').split(',').map((name) => name.trim()).filter(Boolean);

// Persistent data store (volume Coolify) with strict path confinement
export const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || 'data');
export const USERS_FILE = path.resolve(DATA_DIR, 'users.json');
if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid DATA_DIR path configuration');
}
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
