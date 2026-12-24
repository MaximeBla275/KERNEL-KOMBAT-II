// Modération du chat : contrôle de chaque message, sanctions, signalements, joueurs ignorés.
// Appelé par les deux protocoles WebSocket ; toute décision est prise ici, jamais par le client.
import { ADMIN_USERNAMES } from '../config.ts';
import { getUsers, saveUsersToDisk, type StoredUser } from '../store/users.ts';
import { t } from '../../src/shared/content/i18n.ts';
import {
  AUTO_MUTE_MS, createChatTrack, softenCapitals, trackFiltered, trackMessage, type ChatTrack,
} from '../../src/shared/moderation/chatGuard.ts';
import { parseChatCommand } from '../../src/shared/moderation/commands.ts';
import { containsLink } from '../../src/shared/moderation/links.ts';
import { REPORT_CONTEXT_SIZE, singleLine, type ReportReason } from '../../src/shared/moderation/reports.ts';
import type { Role } from '../../src/shared/moderation/roles.ts';
import { banText, muteText } from '../../src/shared/moderation/sanctionText.ts';
import { maskForbiddenWords } from '../../src/shared/moderation/textFilter.ts';
import { runCommand } from './commands.ts';
import { applyAdminUsernames, roleOf } from './roles.ts';
import { activeBan, activeMute, getJournal, maintainJournal, reloadJournal, updateJournal } from './store.ts';
import { connectedUserIds, eachTransport, notifyLobby, notifyUser, sendState, type ModerationState, type RoomMessage } from './transports.ts';
import { getWordFilter, reloadWords } from './words.ts';

export const TIME_ZONE = 'Europe/Paris';
const CHAT_MAX = 140;
const MAX_IGNORED = 200;
const LOGIN_SAVE_MS = 60_000;
const MAX_REPORTS = 500;
const REPORT_LIMITS = [{ windowMs: 10 * 60_000, max: 5 }, { windowMs: 86_400_000, max: 20 }];

/** Auteur d'une décision ; le filtre automatique n'est pas un compte. */
export interface Actor { id: string; name: string; role: Role }
const FILTER_ACTOR: Actor = { id: 'system', name: 'Filtre automatique', role: 'moderator' };

export function actorOf(user: StoredUser): Actor {
  return { id: user.id, name: user.username, role: roleOf(user) };
}

export const findUser = (userId: string) => getUsers().find((user) => user.id === userId);

/** Au démarrage, après `initUsers`. S'arrête si le journal est illisible, sans y toucher. */
export function initModeration(adminUsernames: readonly string[] = ADMIN_USERNAMES): void {
  reloadJournal();
  reloadWords();
  tracks.clear();
  applyAdminUsernames(adminUsernames);
  maintainJournal(Date.now());
}

/** Purge du journal une fois par heure, même quand personne ne joue. */
export function startModerationUpkeep(): void {
  setInterval(() => maintainJournal(Date.now()), 3_600_000).unref();
}

// --- Connexion ---------------------------------------------------------------------------------

/** Phrase à afficher si le compte est banni, sinon `null`. */
export function banMessage(userId: string, now: number): string | null {
  const ban = activeBan(userId, now);
  return ban && banText(ban.until, ban.reason, TIME_ZONE);
}

let loginSave: ReturnType<typeof setTimeout> | null = null;

/**
 * Date de dernière connexion pour /whois. Écrire users.json est synchrone et bloquerait tout le
 * monde à chaque arrivée : les connexions d'une même minute partagent une seule écriture. Un arrêt
 * brutal peut donc perdre une minute de dates, sans conséquence.
 */
export function recordLogin(user: StoredUser, now: number): void {
  user.lastLoginAt = now;
  if (loginSave) return;
  loginSave = setTimeout(() => {
    loginSave = null;
    saveUsersToDisk();
  }, LOGIN_SAVE_MS);
  loginSave.unref();
}

export function moderationState(user: StoredUser, now: number): ModerationState {
  const mute = activeMute(user.id, now);
  return {
    role: roleOf(user),
    muted: mute && { until: mute.until, reason: mute.reason },
    ignored: (user.ignored ?? []).flatMap((id) => {
      const other = findUser(id);
      return other ? [{ id, name: other.displayName ?? other.username }] : [];
    }),
    renameRequired: user.renamedFrom !== undefined,
  };
}

export function refreshState(user: StoredUser, now: number): void {
  sendState(user.id, moderationState(user, now));
}

/** À appeler une fois le joueur entré dans un salon, v1 ou v2. */
export function welcomeUser(user: StoredUser, now: number): void {
  recordLogin(user, now);
  refreshState(user, now);
  if (user.renamedFrom !== undefined) notifyLobby(user.id, { kind: 'error', text: t('mod.rename_in_world') });
  const warnings = getJournal().players[user.id]?.warnings ?? [];
  for (const message of warnings) notifyUser(user.id, { kind: 'warning', text: t('mod.warned', { message }) });
  if (warnings.length) updateJournal(now, (data) => { delete data.players[user.id].warnings; });
}

// --- Chat --------------------------------------------------------------------------------------

const tracks = new Map<string, ChatTrack>();

function trackOf(userId: string, now: number): ChatTrack {
  if (tracks.size > 1000) {
    for (const [id, track] of tracks) if (now - (track.sent.at(-1)?.at ?? 0) > 60_000) tracks.delete(id);
  }
  let track = tracks.get(userId);
  if (!track) tracks.set(userId, track = createChatTrack());
  return track;
}

/**
 * Contrôle un message de chat déjà nettoyé. Renvoie le texte à diffuser, ou `null` s'il ne doit
 * partir à personne (commande, muet, lien, spam) : l'auteur seul a alors reçu une réponse.
 */
export function moderateChat(userId: string, text: string, now: number): string | null {
  const user = findUser(userId);
  if (!user) return null;
  const refuse = (message: string) => {
    notifyUser(userId, { kind: 'error', text: message });
    return null;
  };

  const command = parseChatCommand(text);
  if (command) {
    runCommand(user, command, now);
    return null;
  }
  const mute = activeMute(userId, now);
  if (mute) return refuse(muteText(mute.until, mute.reason, now, TIME_ZONE));
  if (user.renamedFrom !== undefined) {
    refuse(t('mod.rename_first'));
    notifyLobby(userId, { kind: 'error', text: t('mod.rename_in_world') });
    return null;
  }

  // Un modérateur est soumis aux filtres, mais pas au muet automatique.
  const exempt = roleOf(user) !== 'player';
  const track = trackOf(userId, now);
  const spam = trackMessage(track, text, now);
  if (spam === 'mute' && !exempt) return autoMute(user, t('mod.auto_spam'), now);
  if (spam !== 'ok') return refuse(t(spam === 'repeat' ? 'mod.spam_repeat' : 'mod.spam_burst'));
  if (containsLink(text)) return refuse(t('mod.link_refused'));

  const { text: clean, masked } = maskForbiddenWords(getWordFilter(now), text);
  if (masked && trackFiltered(track, now) && !exempt) return autoMute(user, t('mod.auto_words'), now);
  return softenCapitals(clean).slice(0, CHAT_MAX);
}

function autoMute(user: StoredUser, reason: string, now: number): null {
  applyMute(FILTER_ACTOR, user, AUTO_MUTE_MS, reason, now);
  return null;
}

/** Applique un muet, prévient le joueur, et renvoie `false` si le disque n'a pas suivi. */
export function applyMute(actor: Actor, target: StoredUser, durationMs: number | null, reason: string, now: number): boolean {
  const until = durationMs === null ? null : now + durationMs;
  const saved = updateJournal(now, (data) => {
    (data.players[target.id] ??= {}).mute = { at: now, until, reason, byName: actor.name, byRole: actor.role };
    data.log.push({ at: now, actorId: actor.id, actorName: actor.name, targetId: target.id, targetName: target.username, action: 'mute', until, reason });
  });
  refreshState(target, now);
  notifyUser(target.id, { kind: 'error', text: muteText(until, reason, now, TIME_ZONE) });
  return saved;
}

// --- Ignorer et signaler ------------------------------------------------------------------------

/** Renvoie le message à montrer au joueur. */
export function setIgnored(user: StoredUser, target: StoredUser, ignore: boolean, now: number): string {
  if (user === target) return t('mod.not_yourself');
  const nom = target.displayName ?? target.username;
  const current = user.ignored ?? [];
  if (current.includes(target.id) !== ignore) {
    if (ignore && current.length >= MAX_IGNORED) return t('mod.ignore_full');
    const ignored = ignore ? [...current, target.id] : current.filter((id) => id !== target.id);
    if (!saveUsersToDisk(getUsers().map((entry) => entry === user ? { ...user, ignored } : entry))) return t('mod.not_saved');
    user.ignored = ignored;
    refreshState(user, now);
  }
  return t(ignore ? 'mod.ignored' : 'mod.unignored', { pseudo: nom });
}

/** Enregistre un signalement avec les derniers messages de la salle, et prévient la modération. */
export function fileReport(reporter: StoredUser, target: StoredUser, reason: ReportReason, details: string, now: number): string {
  if (reporter === target) return t('mod.not_yourself');
  const mine = getJournal().reports.filter((report) => report.reporterId === reporter.id);
  if (REPORT_LIMITS.some(({ windowMs, max }) => mine.filter((report) => now - report.at < windowMs).length >= max)) {
    return t('mod.report_limit');
  }
  // Un second signalement n'apprendrait rien de plus tant que le premier attend une réponse.
  if (mine.some((report) => report.targetId === target.id && report.status === 'open')) return t('mod.report_pending');
  // À la limite, un signalement déjà traité laisse sa place ; un signalement en attente, jamais.
  const full = getJournal().reports.length >= MAX_REPORTS;
  const replaced = full ? getJournal().reports.findIndex((report) => report.status !== 'open') : -1;
  if (full && replaced < 0) return t('mod.report_limit');
  const context = roomHistory(reporter.id);
  const id = getJournal().nextReportId;
  const saved = updateJournal(now, (data) => {
    data.nextReportId = id + 1;
    if (replaced >= 0) data.reports.splice(replaced, 1);
    data.reports.push({
      id, at: now, reporterId: reporter.id, reporterName: reporter.username,
      targetId: target.id, targetName: target.username,
      reason, details: singleLine(details).replace(/[«»]/g, '"'), room: context.room, messages: context.messages, status: 'open',
    });
  });
  for (const userId of connectedUserIds()) {
    const staff = findUser(userId);
    if (!staff || roleOf(staff) === 'player' || staff === target) continue;
    notifyUser(userId, {
      kind: 'report',
      text: t('mod.report_alert', { id, pseudo: target.username, auteur: reporter.username, motif: t(`mod.reasons.${reason}`) }),
    });
  }
  return saved ? t('mod.report_sent') : t('mod.not_saved');
}

function roomHistory(userId: string): { room: string; messages: RoomMessage[] } {
  for (const transport of eachTransport()) {
    const found = transport.history(userId);
    if (found) return { room: found.room, messages: found.messages.slice(-REPORT_CONTEXT_SIZE).map((m) => ({ ...m, text: singleLine(m.text) })) };
  }
  return { room: '', messages: [] };
}

export function ignores(viewerId: string, authorId: string): boolean {
  return findUser(viewerId)?.ignored?.includes(authorId) ?? false;
}

/**
 * Ce qu'un joueur doit recevoir d'une diffusion : `undefined` si le message vient d'un joueur
 * qu'il ignore, une copie sans ses messages pour un instantané de salle, sinon la donnée telle quelle.
 */
export function viewFor(viewerId: string, event: string, data: unknown): unknown {
  if (!/^(?:room|lobby):(?:chat|bubble|snapshot)$/.test(event)) return data;
  const ignored = findUser(viewerId)?.ignored;
  if (!ignored?.length) return data;
  const hidden = (id: unknown) => typeof id === 'string' && ignored.includes(id);
  if (event === 'room:chat' || event === 'lobby:chat') return hidden((data as { userId?: unknown }).userId) ? undefined : data;
  if (event === 'lobby:bubble') return hidden((data as { id?: unknown }).id) ? undefined : data;
  const snapshot = data as { chat: { userId: string }[]; players: { id: string }[] };
  return {
    ...snapshot,
    chat: snapshot.chat.filter((message) => !hidden(message.userId)),
    ...(event === 'lobby:snapshot'
      ? { players: snapshot.players.map((player) => hidden(player.id) ? { ...player, bubbleText: undefined, bubbleUntil: undefined } : player) }
      : {}),
  };
}
