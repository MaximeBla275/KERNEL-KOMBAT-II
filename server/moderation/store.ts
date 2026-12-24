// Journal de modération (docs/MODERATION.md § 7) : sanctions en cours, historique, signalements.
// Un seul fichier JSON dans DATA_DIR/moderation, remplacé de façon atomique comme users.json.
// Jamais d'adresse IP, de mot de passe ni de jeton ici.
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { DATA_DIR } from '../config.ts';
import { ROLES } from '../../src/shared/moderation/roles.ts';
import { REPORT_REASONS } from '../../src/shared/moderation/reports.ts';

export const MODERATION_DIR = path.resolve(DATA_DIR, 'moderation');
export const JOURNAL_FILE = path.join(MODERATION_DIR, 'moderation_log.json');
export const RETENTION_MS = 365 * 86_400_000;

const Stamp = z.number().int().min(0);
const Sanction = z.object({
  at: Stamp,
  until: Stamp.nullable(), // null = définitif
  reason: z.string(),
  byName: z.string(),
  byRole: z.enum(ROLES),
});
const LogEntry = z.object({
  at: Stamp,
  actorId: z.string(),
  actorName: z.string(),
  targetId: z.string().nullable(),
  targetName: z.string().nullable(),
  action: z.enum(['warn', 'mute', 'unmute', 'kick', 'ban', 'unban', 'rename', 'role', 'announce']),
  until: Stamp.nullable().optional(), // absent si l'action n'a pas de durée
  reason: z.string(),
  previousName: z.string().optional(),
  previousDisplayName: z.string().optional(),
});
const Report = z.object({
  id: z.number().int().min(1),
  at: Stamp,
  reporterId: z.string(),
  reporterName: z.string(),
  targetId: z.string(),
  targetName: z.string(),
  reason: z.enum(REPORT_REASONS),
  details: z.string(),
  room: z.string(),
  messages: z.array(z.object({ at: Stamp, userId: z.string(), username: z.string(), text: z.string() })),
  status: z.enum(['open', 'dismissed', 'sanctioned']),
  closedBy: z.string().optional(),
});
const Journal = z.object({
  version: z.literal(1),
  nextReportId: z.number().int().min(1),
  players: z.record(z.string(), z.object({
    mute: Sanction.optional(),
    ban: Sanction.optional(),
    /** Avertissements donnés hors ligne, remis à la prochaine connexion. */
    warnings: z.array(z.string()).optional(),
  })),
  log: z.array(LogEntry),
  reports: z.array(Report),
});

export type Sanction = z.infer<typeof Sanction>;
export type LogEntry = z.infer<typeof LogEntry>;
export type Report = z.infer<typeof Report>;
type Journal = z.infer<typeof Journal>;

let journal: Journal | null = null;
let unsaved = false;

function load(): Journal {
  let raw: string;
  try {
    raw = fs.readFileSync(JOURNAL_FILE, 'utf-8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { version: 1, nextReportId: 1, players: {}, log: [], reports: [] };
    }
    throw new Error('Journal de modération illisible : démarrage arrêté pour préserver le fichier.');
  }
  try {
    return Journal.parse(JSON.parse(raw));
  } catch {
    // Repartir de zéro effacerait les bannissements : on s'arrête, comme pour users.json.
    throw new Error('Journal de modération invalide : démarrage arrêté pour préserver le fichier.');
  }
}

/** Lecture seule : toute écriture passe par `updateJournal`. */
export function getJournal(): Readonly<Journal> {
  journal ??= load();
  return journal;
}

function save(data: Journal): boolean {
  let scratch: string | undefined;
  try {
    fs.mkdirSync(MODERATION_DIR, { recursive: true });
    scratch = fs.mkdtempSync(JOURNAL_FILE + '.tmp-');
    const tmp = path.join(scratch, 'journal.json');
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode: 0o600, flag: 'wx', flush: true });
    fs.renameSync(tmp, JOURNAL_FILE);
    return true;
  } catch {
    console.error('Échec de sauvegarde du journal de modération.');
    return false;
  } finally {
    if (scratch) {
      try { fs.rmSync(scratch, { recursive: true, force: true }); } catch { /* la sauvegarde a réussi */ }
    }
  }
}

/** Retire les sanctions échues et tout ce qui a plus d'un an. Les sanctions en cours restent. */
function purge(data: Journal, now: number): boolean {
  const before = data.log.length + data.reports.length;
  const oldest = now - RETENTION_MS;
  data.log = data.log.filter((entry) => entry.at > oldest);
  data.reports = data.reports.filter((report) => report.at > oldest);
  let changed = data.log.length + data.reports.length !== before;
  for (const [id, player] of Object.entries(data.players)) {
    for (const kind of ['mute', 'ban'] as const) {
      const until = player[kind]?.until;
      if (typeof until === 'number' && until <= now) {
        delete player[kind];
        changed = true;
      }
    }
    if (!player.mute && !player.ban && !player.warnings?.length) {
      delete data.players[id];
      changed = true;
    }
  }
  return changed;
}

/**
 * Applique un changement puis l'écrit. Une sanction reste active en mémoire même si le disque
 * échoue (faire taire quelqu'un ne peut pas attendre) : `false` prévient alors le modérateur.
 */
export function updateJournal(now: number, change: (data: Journal) => void): boolean {
  getJournal();
  change(journal!);
  purge(journal!, now);
  unsaved = !save(journal!);
  return !unsaved;
}

/** Purge périodique, et nouvel essai si la dernière écriture avait échoué. */
export function maintainJournal(now: number): void {
  getJournal();
  if (purge(journal!, now) || unsaved) unsaved = !save(journal!);
}

function active(kind: 'mute' | 'ban', userId: string, now: number): Sanction | null {
  const sanction = getJournal().players[userId]?.[kind];
  return sanction && (sanction.until === null || sanction.until > now) ? sanction : null;
}
export const activeMute = (userId: string, now: number) => active('mute', userId, now);
export const activeBan = (userId: string, now: number) => active('ban', userId, now);

/** Relit le fichier comme le ferait un redémarrage (démarrage du serveur et tests). */
export function reloadJournal(): void {
  journal = load();
  unsaved = false;
}
