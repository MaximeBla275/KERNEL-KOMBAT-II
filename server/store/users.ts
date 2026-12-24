import { parseAccountSettings } from '../../src/shared/accountSettings.ts';
import type { FoodInventory } from '../../src/shared/world/food.ts';
import { normalizeTrainingSystems } from '../../src/shared/trainingAffinities.ts';
// Comptes utilisateurs : stockage JSON persistant (DATA_DIR), hash scrypt, jetons HMAC signés.
import crypto from 'crypto';
import fs from 'fs';
import type { FighterId, ShellPack, StageId } from '../../src/types/game.ts';
import type { RecentTableMatch, UserProfile } from '../../src/types/multiplayer.ts';
import { SESSION_SECRET, USERS_FILE } from '../config.ts';
import { normalizeDisplayName, normalizePlayerAvatarId } from '../../src/shared/playerAvatars.ts';
import { normalizeRole, type Role } from '../../src/shared/moderation/roles.ts';

export interface StoredUser extends UserProfile {
  expedition?: import('../http/expedition.ts').ExpeditionRecord;
  food?: FoodInventory;
  gradeProgress?: import('../../src/shared/world/grades.ts').GradeProgress;
  huntWinsAt?: Partial<Record<import('../../src/shared/world/hunt.ts').RouteMonster, number>>;
  passwordHash: string; // salt:scryptHex
  createdAt: number;
  recentTableMatches?: RecentTableMatch[];
  recovery?: import('./recovery.ts').StoredRecovery;
  /** Augmente à chaque changement de mot de passe : les anciens jetons deviennent invalides. */
  sessionVersion?: number;
  /** Date de demande de suppression ; effacement définitif 7 jours plus tard. */
  deletionRequestedAt?: number;
  // Modération (server/moderation) : jamais dans le profil public, jamais lus depuis le client.
  role?: Role;
  lastLoginAt?: number;
  rulesAcceptedAt?: number;
  /** Comptes ignorés par ce joueur. */
  ignored?: string[];
  /** Ancien pseudo après un renommage forcé, tant que le joueur n'en a pas choisi un autre. */
  renamedFrom?: string;
}

export const VALID_AVATARS = new Set<FighterId>([
  'linus', 'tux', 'stallman', 'redhat', 'arch', 'debian',
  'ballmer', 'clippy', 'bsod', 'explorer', 'cortana', 'gates',
]);
export const VALID_SHELLS = new Set<ShellPack>(['linux', 'linux_turbo', 'windows', 'windows_turbo']);
export const WINDOWS_AVATARS = new Set<FighterId>(['ballmer', 'clippy', 'bsod', 'explorer', 'cortana', 'gates']);
export const VALID_STAGES: StageId[] = ['redmond_cathedral', 'openspace', 'datacenter'];

export function normalizeShellPack(raw: unknown, avatarId: FighterId): ShellPack {
  if (typeof raw === 'string' && VALID_SHELLS.has(raw as ShellPack)) {
    return raw as ShellPack;
  }
  const isWin = WINDOWS_AVATARS.has(avatarId);
  if (raw === 'turbo' || raw === 'cisco') {
    return isWin ? 'windows_turbo' : 'linux_turbo';
  }
  return isWin ? 'windows' : 'linux';
}

let usersCache: StoredUser[] = [];

export function getUsers(): StoredUser[] {
  return usersCache;
}

function loadUsersFromDisk(): StoredUser[] {
  let raw: string;
  try {
    raw = fs.readFileSync(USERS_FILE, 'utf-8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw new Error('Stockage des comptes illisible : démarrage arrêté pour préserver users.json.');
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.some((row) =>
      !row || typeof row.id !== 'string' || typeof row.username !== 'string' ||
      typeof row.passwordHash !== 'string',
    )) throw new Error('Format invalide');
    return parsed.map((u) => ({
      ...u,
      preferredShell: normalizeShellPack(u.preferredShell, u.avatarId),
      // comptes d'avant la mission avatars : fallback displayName=username, avatar=chibi
      displayName: normalizeDisplayName(u.displayName, u.username),
      playerAvatarId: normalizePlayerAvatarId(u.playerAvatarId),
      trainingSystems: normalizeTrainingSystems(u.trainingSystems),
      accountSettings: parseAccountSettings(u.accountSettings),
      role: normalizeRole(u.role),
      ignored: Array.isArray(u.ignored) ? u.ignored.filter((id: unknown) => typeof id === 'string') : undefined,
    }));
  } catch {
    // Ne jamais prendre un fichier existant et illisible pour une base vide.
    throw new Error('Fichier des comptes invalide : démarrage arrêté pour préserver users.json.');
  }
}

export function initUsers(): void {
  usersCache = loadUsersFromDisk();
}

export function saveUsersToDisk(users: readonly StoredUser[] = usersCache): boolean {
  let scratch: string | undefined;
  try {
    // Temporaire privé sur le même volume pour que le remplacement soit atomique.
    scratch = fs.mkdtempSync(USERS_FILE + '.tmp-');
    const tmp = scratch + '/users.json';
    fs.writeFileSync(tmp, JSON.stringify(users, null, 2), {
      encoding: 'utf-8', mode: 0o600, flag: 'wx', flush: true,
    });
    fs.renameSync(tmp, USERS_FILE);
    return true;
  } catch {
    console.error('Échec de sauvegarde des comptes.');
    return false;
  } finally {
    if (scratch) {
      try { fs.rmSync(scratch, { recursive: true, force: true }); } catch { /* ne pas annuler une sauvegarde réussie */ }
    }
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sessionVersionOf(userId: string): number {
  return usersCache.find((u) => u.id === userId)?.sessionVersion ?? 0;
}

export function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, v: sessionVersionOf(userId), exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      v?: number; // absent des jetons émis avant les sessions révocables
      exp: number;
    };
    if (!data.uid || data.exp < Date.now()) return null;
    if ((data.v ?? 0) !== sessionVersionOf(data.uid)) return null;
    return data.uid;
  } catch {
    return null;
  }
}

export function toPublicProfile(u: StoredUser): UserProfile {
  return {
    id: u.id,
    username: u.username,
    avatarId: u.avatarId,
    title: u.title,
    bio: u.bio,
    color: u.color,
    preferredShell: u.preferredShell,
    wins: u.wins,
    losses: u.losses,
    commandsRun: u.commandsRun,
    displayName: normalizeDisplayName(u.displayName, u.username),
    playerAvatarId: normalizePlayerAvatarId(u.playerAvatarId),
  };
}

export function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}
