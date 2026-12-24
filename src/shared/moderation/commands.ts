// Commandes de chat (docs/MODERATION.md § 4) : lecture seule du texte, sans aucun effet.
// Le serveur vérifie ensuite le rôle et exécute (server/moderation/commands.ts).
import { hasRole, type Role } from './roles.ts';

/** Commande -> rôle requis. `/void` attend le classement : il n'existe pas encore. */
export const COMMAND_ROLES = {
  help: 'player', ignore: 'player', unignore: 'player', report: 'player',
  warn: 'moderator', mute: 'moderator', unmute: 'moderator', kick: 'moderator', ban: 'moderator',
  unban: 'moderator', rename: 'moderator', reports: 'moderator', whois: 'moderator',
  announce: 'admin', role: 'admin',
} as const satisfies Record<string, Role>;
export type CommandName = keyof typeof COMMAND_ROLES;

export const COMMAND_NAMES = Object.keys(COMMAND_ROLES) as CommandName[];

export function commandsFor(role: Role): CommandName[] {
  return COMMAND_NAMES.filter((name) => hasRole(role, COMMAND_ROLES[name]));
}

export interface ChatCommand { name: string; rest: string }

/**
 * « /mute bob 5m » est une commande, connue ou non ; « /var/log est plein » reste un message.
 */
export function parseChatCommand(text: string): ChatCommand | null {
  const match = /^\s*\/([^\s/]*)(?:\s+(.*))?$/su.exec(text);
  return match ? { name: match[1].toLowerCase(), rest: (match[2] ?? '').trim() } : null;
}

/** Premier mot, ou texte entre guillemets pour un nom affiché avec des espaces. */
export function takeArgument(text: string): { value: string; rest: string } {
  const match = /^(?:"([^"]*)"|(\S+))\s*(.*)$/su.exec(text.trim());
  return match ? { value: (match[1] ?? match[2]).trim(), rest: match[3].trim() } : { value: '', rest: '' };
}

const UNITS = { m: 60_000, h: 3_600_000, d: 86_400_000, j: 86_400_000 } as const;
export const MAX_DURATION_MS = 365 * UNITS.d;

/** `5m`, `1h`, `24h`, `7d` (ou `7j`) ; `null` = `perm` ; `undefined` = durée illisible. */
export function parseDuration(text: string): number | null | undefined {
  const value = text.toLowerCase();
  if (value === 'perm') return null;
  const match = /^(\d{1,5})([mhdj])$/.exec(value);
  if (!match) return undefined;
  const duration = Number(match[1]) * UNITS[match[2] as keyof typeof UNITS];
  return duration > 0 && duration <= MAX_DURATION_MS ? duration : undefined;
}
