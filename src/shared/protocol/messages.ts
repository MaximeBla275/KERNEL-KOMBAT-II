// KERNEL KOMBAT II — protocole réseau v2 : schémas zod de TOUS les messages
// (docs/PROTOCOLE_V2.md § 4-6). Le serveur valide chaque message entrant ici.
import { z } from 'zod';
import { PROTOCOL_VERSION } from './version.ts';
import { ROLES } from '../moderation/roles.ts';
import { REPORT_DETAILS_MAX, REPORT_REASONS } from '../moderation/reports.ts';

/* ---------- types de base ---------- */

export const UserId = z.string().regex(/^usr_[0-9a-f]{16}$/);
export const RoomId = z.enum([
  'hall', 'linux_lab', 'redmond_office', 'noc', 'arcade', 'cafeteria', 'trophies',
  // Monde « Parc » (docs/FORMAT-MONDE-PARC-2026-12-16.md) : parc + bâtiment central (salon/arène)
  // + temples Linux/Windows + leurs cathédrales.
  'park', 'central_hall', 'arena', 'temple_linux', 'temple_windows', 'cathedrale_linux', 'cathedrale_windows',
  'parvis', 'mine',
  'route_nord', 'route_est', 'route_sud', 'route_ouest',
  'aventure', 'aventure_parc', 'aventure_temple',
  // Sanctuaire du Scripteur Ultime (boss final, île nord de la carte du monde)
  'sanctuaire',
]);
export const TableId = z.string().regex(/^[a-z_]+:\d+$/);
export const BattleId = z.string().regex(/^b_\d+_[0-9a-f]{4}$/);
export const Side = z.union([z.literal(1), z.literal(2)]);
export const Dir = z.enum(['up', 'down', 'left', 'right']);
export const FighterId = z.enum([
  'linus', 'tux', 'stallman', 'redhat', 'arch', 'debian',
  'ballmer', 'clippy', 'bsod', 'explorer', 'cortana', 'gates',
]);
export const ShellPack = z.enum(['linux', 'linux_turbo', 'windows', 'windows_turbo']);
export const StageId = z.enum(['redmond_cathedral', 'openspace', 'datacenter', 'windows_rack']);
export const CommandDomain = z.enum(['network', 'system', 'text', 'monitoring']);
export const CommandOS = z.enum(['linux', 'windows', 'cisco']);
export const Anim = z.enum(['idle', 'walk', 'run', 'sit', 'type', 'cheer']);

/* ---------- § 6 : données ---------- */

export const UserProfile = z.strictObject({
  id: UserId,
  username: z.string().min(3).max(18),
  avatarId: FighterId,
  title: z.string().max(28),
  bio: z.string().max(100),
  color: z.string().max(16),
  preferredShell: ShellPack,
  wins: z.number().int().min(0),
  losses: z.number().int().min(0),
  commandsRun: z.number().int().min(0),
  // Avatars de salon (optionnels : absents = compte d'avant la mission, fallback chibi/username)
  displayName: z.string().min(1).max(24).optional(),
  playerAvatarId: z.string().min(1).max(24).optional(),
});

export const WorldPlayer = z.strictObject({
  id: UserId,
  name: z.string(),
  avatar: FighterId,
  displayName: z.string().min(1).max(24).optional(),
  playerAvatar: z.string().min(1).max(24).optional(),
  color: z.string(),
  title: z.string(),
  x: z.number().int().min(0).max(4096),
  y: z.number().int().min(0).max(4096),
  dir: Dir,
  anim: Anim,
  seat: z.nullable(z.strictObject({ tableId: TableId, side: Side })),
});

export const SeatView = z.strictObject({
  id: UserId,
  name: z.string(),
  avatar: FighterId,
  displayName: z.string().min(1).max(24).optional(),
  playerAvatar: z.string().min(1).max(24).optional(),
});

export const TableView = z.strictObject({
  id: TableId,
  kind: z.enum(['free', 'ranked', 'bot']),
  seats: z.tuple([z.nullable(SeatView), z.nullable(SeatView)]),
  phase: z.enum(['FREE', 'WAITING', 'COUNTDOWN', 'FIGHT', 'PAUSED', 'RESULT']),
  countdown: z.number().int().min(0).max(9).nullable(),
  queue: z.array(UserId),
  spectators: z.number().int().min(0),
  score: z.optional(z.strictObject({ p1Rounds: z.number().int().min(0), p2Rounds: z.number().int().min(0) })),
});

export const ChatMessage = z.strictObject({
  id: z.string(),
  userId: z.string(),
  username: z.string(),
  displayName: z.string().min(1).max(24).optional(),
  color: z.string(),
  text: z.string().min(1).max(140),
  timestamp: z.number().int().min(0),
  isSystem: z.boolean().optional(),
});

export const FighterState = z.strictObject({
  userId: z.string(),
  name: z.string(),
  avatar: FighterId,
  shell: ShellPack,
  hp: z.number().int().min(0),
  maxHp: z.number().int().min(1),
  super: z.number().int().min(0).max(100),
  chain: z.number().int().min(0),
  overheatUntil: z.number().int().min(0),
  shield: z.number().int().min(0).max(3),
  rounds: z.number().int().min(0),
  prompt: z.string().max(160),
  isBot: z.boolean(),
  connected: z.boolean(),
});

export const BattleState = z.strictObject({
  battleId: BattleId,
  tableId: TableId,
  stageId: StageId,
  round: z.number().int().min(1),
  timer: z.number().int().min(0).max(9999),
  phase: z.enum(['COUNTDOWN', 'FIGHT', 'ROUND_END', 'PAUSED', 'MATCH_OVER']),
  banner: z.string().nullable(),
  p1: FighterState,
  p2: FighterState,
});

export const BattleEvent = z.discriminatedUnion('k', [
  // D5 : domain/os optionnels sur le jab (couleurs/VFX côté client, facultatifs)
  z.strictObject({
    k: z.literal('jab'), side: Side, dmg: z.number().int().min(1), tokens: z.number().int().min(0),
    domain: CommandDomain.optional(), os: CommandOS.optional(),
  }),
  z.strictObject({
    k: z.literal('hit'), side: Side, cmd: z.string().max(160), move: z.string().max(64),
    domain: CommandDomain, os: CommandOS, stars: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
    dmg: z.number().int().min(0), heal: z.number().int().min(0), shield: z.boolean(), superCombo: z.boolean(),
    tokens: z.number().int().min(0).optional(), // D5 : nb de tokens (affichage), facultatif
  }),
  z.strictObject({ k: z.literal('syntax'), side: Side, cmd: z.string().max(160), reason: z.string().max(200) }),
  z.strictObject({ k: z.literal('overheat'), side: Side, until: z.number().int().min(0) }),
  z.strictObject({ k: z.literal('ko'), side: Side }),
  // D5 : winner 0 = round nul (égalité), comme battle:end
  z.strictObject({ k: z.literal('round'), winner: z.union([Side, z.literal(0)]), reason: z.enum(['KO', 'TIME']) }),
  z.strictObject({ k: z.literal('disconnect'), side: Side, graceUntil: z.number().int().min(0) }),
  z.strictObject({ k: z.literal('reconnect'), side: Side }),
]);

/* ---------- § 4 : client -> serveur ---------- */

const C2S = {
  hello: z.strictObject({ token: z.string().min(10), protocol: z.literal(PROTOCOL_VERSION), resume: z.boolean() }),
  'room:move': z.strictObject({
    x: z.number().min(0).max(4096), y: z.number().min(0).max(4096), dir: Dir, run: z.boolean(),
  }),
  'room:door': z.strictObject({ doorId: z.string().min(1).max(64) }),
  'room:chat': z.strictObject({ text: z.string().min(1).max(140) }),
  'room:emote': z.strictObject({ emote: z.enum(['wave', 'rage', 'laugh', 'gg']) }),
  'table:sit': z.strictObject({ tableId: TableId, side: Side }),
  'table:stand': z.strictObject({}),
  'table:queue': z.strictObject({ tableId: TableId, join: z.boolean() }),
  'table:watch': z.strictObject({ tableId: TableId, watch: z.boolean() }),
  'table:bot': z.strictObject({ tableId: TableId }),
  'battle:type': z.strictObject({ text: z.string().max(120) }),
  'battle:exec': z.strictObject({ text: z.string().min(1).max(160) }),
  'battle:forfeit': z.strictObject({}),
  'battle:rematch': z.strictObject({ want: z.boolean() }),
  // Lot C : parler à un PNJ (texte adressé volontairement au PNJ uniquement)
  'npc:talk': z.strictObject({ npcId: z.string().min(1).max(32), text: z.string().min(1).max(200) }),
  // I3 : menu d'un joueur. Les autres actions de modération sont des commandes de room:chat.
  'mod:ignore': z.strictObject({ userId: UserId, ignore: z.boolean() }),
  'mod:report': z.strictObject({ userId: UserId, reason: z.enum(REPORT_REASONS), details: z.string().trim().max(REPORT_DETAILS_MAX) }),
} as const;

/* ---------- § 5 : serveur -> client ---------- */

const S2C = {
  welcome: z.strictObject({
    user: UserProfile,
    serverTime: z.number().int().min(0),
    roomId: RoomId,
    battle: z.nullable(BattleState),
  }),
  error: z.strictObject({
    code: z.enum(['AUTH', 'PROTOCOL', 'REPLACED', 'RATE', 'INVALID', 'DENIED']),
    msg: z.string().max(200),
    s: z.number().int().min(0).optional(),
  }),
  'room:snapshot': z.strictObject({
    roomId: RoomId,
    players: z.array(WorldPlayer),
    tables: z.array(TableView),
    chat: z.array(ChatMessage).max(30),
  }),
  'room:enter': WorldPlayer,
  'room:leave': z.strictObject({ id: UserId }),
  'room:delta': z.strictObject({
    p: z.array(z.tuple([UserId, z.number(), z.number(), Dir, Anim])).max(64),
  }),
  'room:correct': z.strictObject({ x: z.number().min(0).max(4096), y: z.number().min(0).max(4096) }),
  'room:chat': ChatMessage,
  'room:emote': z.strictObject({ id: UserId, emote: z.enum(['wave', 'rage', 'laugh', 'gg']) }),
  'table:update': TableView,
  'world:notice': z.strictObject({ text: z.string().max(200) }),
  'battle:start': BattleState,
  'battle:state': BattleState,
  'battle:event': BattleEvent,
  'battle:end': z.strictObject({
    battleId: BattleId,
    winner: z.union([Side, z.literal(0)]),
    reason: z.enum(['KO', 'TIME', 'FORFEIT', 'DISCONNECT']),
    stats: z.record(z.string(), z.number()).optional(),
  }),
  // Lot C : réponse d'un PNJ (generated = produite par le LLM ; sinon réplique locale)
  'npc:say': z.strictObject({
    npcId: z.string().min(1).max(32),
    text: z.string().max(400),
    generated: z.boolean(),
  }),
  // I1/I3 : messages privés de la modération (une version antérieure du client les ignore)
  'mod:state': z.strictObject({
    role: z.enum(ROLES),
    muted: z.nullable(z.strictObject({ until: z.nullable(z.number().int().min(0)), reason: z.string().max(200) })),
    ignored: z.array(z.strictObject({ id: UserId, name: z.string() })).max(200),
    renameRequired: z.boolean(),
  }),
  'mod:notice': z.strictObject({
    kind: z.enum(['info', 'error', 'warning', 'announce', 'report', 'kick', 'ban']),
    text: z.string().min(1).max(5000),
  }),
} as const;

/* ---------- enveloppe ---------- */

function envelope<T extends z.ZodType>(t: string, d: T) {
  // strict : un champ inconnu rend le message invalide (ignoré + error INVALID côté serveur).
  return z.strictObject({ t: z.literal(t), d, s: z.number().int().min(0).optional() });
}

export const ClientMessage = z.discriminatedUnion('t', [
  envelope('hello', C2S.hello),
  envelope('room:move', C2S['room:move']),
  envelope('room:door', C2S['room:door']),
  envelope('room:chat', C2S['room:chat']),
  envelope('room:emote', C2S['room:emote']),
  envelope('table:sit', C2S['table:sit']),
  envelope('table:stand', C2S['table:stand']),
  envelope('table:queue', C2S['table:queue']),
  envelope('table:watch', C2S['table:watch']),
  envelope('table:bot', C2S['table:bot']),
  envelope('battle:type', C2S['battle:type']),
  envelope('battle:exec', C2S['battle:exec']),
  envelope('battle:forfeit', C2S['battle:forfeit']),
  envelope('battle:rematch', C2S['battle:rematch']),
  envelope('npc:talk', C2S['npc:talk']),
  envelope('mod:ignore', C2S['mod:ignore']),
  envelope('mod:report', C2S['mod:report']),
]);

export const ServerMessage = z.discriminatedUnion('t', [
  envelope('welcome', S2C.welcome),
  envelope('error', S2C.error),
  envelope('room:snapshot', S2C['room:snapshot']),
  envelope('room:enter', S2C['room:enter']),
  envelope('room:leave', S2C['room:leave']),
  envelope('room:delta', S2C['room:delta']),
  envelope('room:correct', S2C['room:correct']),
  envelope('room:chat', S2C['room:chat']),
  envelope('room:emote', S2C['room:emote']),
  envelope('table:update', S2C['table:update']),
  envelope('world:notice', S2C['world:notice']),
  envelope('battle:start', S2C['battle:start']),
  envelope('battle:state', S2C['battle:state']),
  envelope('battle:event', S2C['battle:event']),
  envelope('battle:end', S2C['battle:end']),
  envelope('npc:say', S2C['npc:say']),
  envelope('mod:state', S2C['mod:state']),
  envelope('mod:notice', S2C['mod:notice']),
]);

export type ClientMessage = z.infer<typeof ClientMessage>;
export type ServerMessage = z.infer<typeof ServerMessage>;
export type ClientMessageType = ClientMessage['t'];
export type ServerMessageType = ServerMessage['t'];

/**
 * Valide un message brut reçu d'un client (JSON texte).
 * Jamais d'exception : retourne { ok: false } sur entrée invalide.
 */
export function parseClientMessage(raw: string): { ok: true; msg: ClientMessage } | { ok: false; error: string } {
  if (raw.length > 4096) return { ok: false, error: 'message > 4 Ko' };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'JSON invalide' };
  }
  const r = ClientMessage.safeParse(json);
  if (!r.success) return { ok: false, error: 'schéma invalide: ' + r.error.issues[0]?.message };
  return { ok: true, msg: r.data };
}

/** Valide un message à envoyer au client (utile en test / debug). */
export function parseServerMessage(raw: string): { ok: true; msg: ServerMessage } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'JSON invalide' };
  }
  const r = ServerMessage.safeParse(json);
  if (!r.success) return { ok: false, error: 'schéma invalide: ' + r.error.issues[0]?.message };
  return { ok: true, msg: r.data };
}
