// Exécution des commandes de chat (docs/MODERATION.md § 4). Le rôle est relu sur le compte à chaque
// commande ; toute réponse, y compris un refus, ne part qu'à son auteur.
import { getUsers, saveUsersToDisk, type StoredUser } from '../store/users.ts';
import { t } from '../../src/shared/content/i18n.ts';
import {
  COMMAND_NAMES, COMMAND_ROLES, commandsFor, parseDuration, takeArgument, type ChatCommand, type CommandName,
} from '../../src/shared/moderation/commands.ts';
import { REPORT_DETAILS_MAX, reportReasonFrom, singleLine } from '../../src/shared/moderation/reports.ts';
import { canSanction, hasRole } from '../../src/shared/moderation/roles.ts';
import { banText, formatDateTime } from '../../src/shared/moderation/sanctionText.ts';
import { roleOf } from './roles.ts';
import { actorOf, applyMute, fileReport, refreshState, setIgnored, TIME_ZONE } from './service.ts';
import { activeBan, activeMute, getJournal, updateJournal, type LogEntry, type Report, type Sanction } from './store.ts';
import { CLOSE_BANNED, CLOSE_KICKED, connectedUserIds, disconnectUser, eachTransport, notifyEveryone, notifyLobby, notifyUser } from './transports.ts';

const MODERATOR_BAN_MAX_MS = 30 * 86_400_000; // au-delà, un « 365d » contournerait la règle « définitif : admin »
const REPORTS_SHOWN = 10;

/** Refus expliqué à l'auteur de la commande. */
class Refusal extends Error {}
const refuse = (message: string): never => { throw new Refusal(message); };
const date = (at: number | undefined) => at ? formatDateTime(at, TIME_ZONE) : t('mod.never');
const savedText = (saved: boolean, message: string) => saved ? message : `${message}\n${t('mod.memory_only')}`;

export function runCommand(user: StoredUser, command: ChatCommand, now: number): void {
  const name = COMMAND_NAMES.find((known) => known === command.name);
  try {
    if (!name || !hasRole(roleOf(user), COMMAND_ROLES[name])) refuse(t('mod.unknown_command'));
    const text = handlers[name!](user, command.rest, now);
    if (text) notifyUser(user.id, { kind: 'info', text });
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    notifyUser(user.id, { kind: 'error', text: error.message });
  }
}

const usage = (name: CommandName) => refuse(t('mod.usage', { usage: t(`mod.help.${name}`) }));

/**
 * Identifiant `usr_…`, pseudo, puis nom affiché. Si un pseudo est aussi le nom affiché d'un autre,
 * on refuse de deviner : sanctionner la mauvaise personne serait pire que redemander.
 */
function findTarget(actor: StoredUser, name: string): StoredUser {
  const wanted = name.toLowerCase();
  const users = getUsers();
  const byId = users.find((user) => user.id === wanted);
  if (byId) return byId;
  const matches = users.filter((user) => [user.username, user.displayName, user.renamedFrom].some((value) => value?.toLowerCase() === wanted));
  if (matches.length === 0) refuse(t('mod.unknown_player', { pseudo: name }));
  if (matches.length > 1) {
    refuse(roleOf(actor) === 'player'
      ? t('mod.ambiguous_menu')
      : t('mod.ambiguous', { liste: matches.slice(0, 5).map((user) => `${user.username} = ${user.id}`).join(', ') }));
  }
  return matches[0];
}

function readTarget(name: CommandName, actor: StoredUser, text: string): { target: StoredUser; rest: string } {
  const { value, rest } = takeArgument(text);
  if (!value) usage(name);
  return { target: findTarget(actor, value), rest };
}

function readSanctionTarget(name: CommandName, actor: StoredUser, text: string) {
  const found = readTarget(name, actor, text);
  if (!canSanction(roleOf(actor), roleOf(found.target))) refuse(t('mod.protected'));
  return found;
}

/** Un modérateur ne remplace ni ne lève une sanction posée par un admin. */
function checkOverride(actor: StoredUser, current: Sanction | null): void {
  if (current?.byRole === 'admin' && roleOf(actor) !== 'admin') refuse(t('mod.admin_sanction'));
}

function readDuration(name: CommandName, text: string): { duration: number | null; rest: string } {
  const { value, rest } = takeArgument(text);
  const duration = parseDuration(value);
  if (duration === undefined) return usage(name);
  return { duration, rest };
}

function logLine(actor: StoredUser, target: StoredUser | null, action: LogEntry['action'], reason: string, now: number): LogEntry {
  return {
    at: now, actorId: actor.id, actorName: actor.username,
    targetId: target?.id ?? null, targetName: target?.username ?? null, action, reason,
  };
}

/** Les messages ne servent qu'à décider : on ne les garde pas après la clôture. */
function closeReport(report: Report, status: 'dismissed' | 'sanctioned', actor: StoredUser): void {
  report.status = status;
  report.closedBy = actor.username;
  report.messages = [];
}

/** Une sanction répond aux signalements en attente contre ce joueur. */
function settleReports(reports: Report[], target: StoredUser, actor: StoredUser): void {
  for (const report of reports) {
    if (report.targetId !== target.id || report.status !== 'open') continue;
    closeReport(report, 'sanctioned', actor);
  }
}

type Handler = (user: StoredUser, rest: string, now: number) => string;

const handlers: Record<CommandName, Handler> = {
  help(user) {
    return [t('mod.help_title'), ...commandsFor(roleOf(user)).map((name) => t(`mod.help.${name}`))].join('\n');
  },

  ignore(user, rest, now) {
    return setIgnored(user, readTarget('ignore', user, rest).target, true, now);
  },

  unignore(user, rest, now) {
    return setIgnored(user, readTarget('unignore', user, rest).target, false, now);
  },

  report(user, text, now) {
    const { target, rest } = readTarget('report', user, text);
    if (!rest) usage('report');
    return fileReport(user, target, reportReasonFrom(rest), rest.slice(0, REPORT_DETAILS_MAX), now);
  },

  warn(user, text, now) {
    const { target, rest } = readSanctionTarget('warn', user, text);
    if (!rest) usage('warn');
    const reached = notifyUser(target.id, { kind: 'warning', text: t('mod.warned', { message: rest }) });
    const saved = updateJournal(now, (data) => {
      data.log.push(logLine(user, target, 'warn', rest, now));
      if (!reached) ((data.players[target.id] ??= {}).warnings ??= []).push(rest);
      settleReports(data.reports, target, user);
    });
    return savedText(saved, t(reached ? 'mod.warn_done' : 'mod.warn_later', { pseudo: target.username }));
  },

  mute(user, text, now) {
    const { target, rest } = readSanctionTarget('mute', user, text);
    const { duration, rest: reason } = readDuration('mute', rest);
    checkOverride(user, activeMute(target.id, now));
    let saved = applyMute(actorOf(user), target, duration, reason || t('mod.no_reason'), now);
    if (getJournal().reports.some((report) => report.targetId === target.id && report.status === 'open')) {
      saved = updateJournal(now, (data) => settleReports(data.reports, target, user));
    }
    return savedText(saved, duration === null
      ? t('mod.mute_done_perm', { pseudo: target.username })
      : t('mod.mute_done', { pseudo: target.username, date: date(now + duration) }));
  },

  unmute(user, text, now) {
    const { target } = readSanctionTarget('unmute', user, text);
    const mute = activeMute(target.id, now);
    if (!mute) refuse(t('mod.not_muted', { pseudo: target.username }));
    checkOverride(user, mute);
    const saved = updateJournal(now, (data) => {
      delete data.players[target.id].mute;
      data.log.push(logLine(user, target, 'unmute', '', now));
    });
    refreshState(target, now);
    notifyUser(target.id, { kind: 'info', text: t('mod.unmuted') });
    return savedText(saved, t('mod.unmute_done', { pseudo: target.username }));
  },

  kick(user, text, now) {
    const { target, rest } = readSanctionTarget('kick', user, text);
    const reason = rest || t('mod.no_reason');
    if (!disconnectUser(target.id, CLOSE_KICKED, { kind: 'kick', text: t('mod.kicked', { motif: reason }) })) {
      refuse(t('mod.offline', { pseudo: target.username }));
    }
    const saved = updateJournal(now, (data) => {
      data.log.push(logLine(user, target, 'kick', reason, now));
      settleReports(data.reports, target, user);
    });
    return savedText(saved, t('mod.kick_done', { pseudo: target.username }));
  },

  ban(user, text, now) {
    const { target, rest } = readSanctionTarget('ban', user, text);
    const { duration, rest: reason } = readDuration('ban', rest);
    if (!reason) usage('ban');
    if (roleOf(user) !== 'admin' && (duration === null || duration > MODERATOR_BAN_MAX_MS)) refuse(t('mod.ban_admin_only'));
    checkOverride(user, activeBan(target.id, now));
    const until = duration === null ? null : now + duration;
    const actor = actorOf(user);
    const saved = updateJournal(now, (data) => {
      (data.players[target.id] ??= {}).ban = { at: now, until, reason, byName: actor.name, byRole: actor.role };
      data.log.push({ ...logLine(user, target, 'ban', reason, now), until });
      settleReports(data.reports, target, user);
    });
    disconnectUser(target.id, CLOSE_BANNED, { kind: 'ban', text: banText(until, reason, TIME_ZONE) });
    return savedText(saved, until === null
      ? t('mod.ban_done_perm', { pseudo: target.username })
      : t('mod.ban_done', { pseudo: target.username, date: date(until) }));
  },

  unban(user, text, now) {
    const { target } = readSanctionTarget('unban', user, text);
    const ban = activeBan(target.id, now);
    if (!ban) refuse(t('mod.not_banned', { pseudo: target.username }));
    checkOverride(user, ban);
    const saved = updateJournal(now, (data) => {
      delete data.players[target.id].ban;
      data.log.push(logLine(user, target, 'unban', '', now));
    });
    return savedText(saved, t('mod.unban_done', { pseudo: target.username }));
  },

  rename(user, text, now) {
    const { target } = readSanctionTarget('rename', user, text);
    const previousName = target.username;
    const previousDisplayName = target.displayName ?? previousName;
    const username = neutralName();
    const renamed: StoredUser = { ...target, username, displayName: username, renamedFrom: target.renamedFrom ?? previousName };
    if (!saveUsersToDisk(getUsers().map((entry) => entry === target ? renamed : entry))) refuse(t('mod.not_saved'));
    Object.assign(target, renamed);
    const saved = updateJournal(now, (data) => {
      data.log.push({ ...logLine(user, target, 'rename', previousName, now), previousName, previousDisplayName });
      settleReports(data.reports, target, user);
    });
    for (const transport of eachTransport()) transport.renamed(target);
    refreshState(target, now);
    notifyUser(target.id, { kind: 'error', text: t('mod.renamed', { pseudo: username }) });
    notifyLobby(target.id, { kind: 'error', text: t('mod.rename_in_world') });
    return savedText(saved, t('mod.rename_done', { ancien: previousName, pseudo: username }));
  },

  reports(user, text, now) {
    // Un modérateur visé par un signalement ne le voit pas ; un admin voit tout.
    const visible = getJournal().reports.filter((report) => roleOf(user) === 'admin' || report.targetId !== user.id);
    const { value, rest } = takeArgument(text);
    if (!value) {
      const open = visible.filter((report) => report.status === 'open');
      if (!open.length) return t('mod.reports_none');
      return [t('mod.reports_title', { n: open.length }), ...open.slice(-REPORTS_SHOWN).map(reportLine)].join('\n');
    }
    const report = visible.find(({ id }) => String(id) === value.replace(/^#/, ''));
    if (!report) return refuse(t('mod.reports_unknown', { id: value }));
    if (rest.toLowerCase() === 'classer') {
      const saved = updateJournal(now, (data) => {
        const entry = data.reports.find(({ id }) => id === report.id)!;
        closeReport(entry, 'dismissed', user);
      });
      return savedText(saved, t('mod.reports_closed', { id: report.id }));
    }
    if (rest) usage('reports');
    return [reportLine(report), t('mod.reports_context', { salle: report.room }),
      ...report.messages.map((message) => `${message.username} : ${message.text}`)].join('\n');
  },

  whois(user, text, now) {
    const { target } = readTarget('whois', user, text);
    const sanctions = getJournal().log.filter((entry) => entry.targetId === target.id
      && ['warn', 'mute', 'kick', 'ban', 'rename'].includes(entry.action));
    const mute = activeMute(target.id, now);
    const ban = activeBan(target.id, now);
    const status = (sanction: Sanction) => t('mod.whois_active', {
      date: sanction.until === null ? t('mod.forever') : date(sanction.until), motif: sanction.reason, auteur: sanction.byName,
    });
    return [
      t('mod.whois_name', { pseudo: target.username, nom: singleLine(target.displayName ?? target.username), role: t(`mod.roles.${roleOf(target)}`) }),
      `id : ${target.id}`,
      t('mod.whois_dates', {
        creation: date(target.createdAt),
        connexion: connectedUserIds().has(target.id) ? t('mod.online') : date(target.lastLoginAt),
      }),
      t('mod.whois_sanctions', { n: sanctions.length }),
      ...(mute ? [`${t('mod.whois_mute')} ${status(mute)}`] : []),
      ...(ban ? [`${t('mod.whois_ban')} ${status(ban)}`] : []),
    ].join('\n');
  },

  announce(user, text, now) {
    if (!text) usage('announce');
    const saved = updateJournal(now, (data) => { data.log.push(logLine(user, null, 'announce', text, now)); });
    notifyEveryone({ kind: 'announce', text });
    return saved ? '' : t('mod.memory_only');
  },

  role(user, text, now) {
    const { target, rest } = readSanctionTarget('role', user, text);
    if (rest !== 'player' && rest !== 'moderator') return usage('role');
    if (!saveUsersToDisk(getUsers().map((entry) => entry === target ? { ...target, role: rest } : entry))) refuse(t('mod.not_saved'));
    target.role = rest;
    const saved = updateJournal(now, (data) => { data.log.push(logLine(user, target, 'role', rest, now)); });
    refreshState(target, now);
    const role = t(`mod.roles.${rest}`);
    notifyUser(target.id, { kind: 'info', text: t('mod.role_changed', { role }) });
    return savedText(saved, t('mod.role_done', { pseudo: target.username, role }));
  },
};

function reportLine(report: Report): string {
  // Les guillemets marquent ce qui vient du joueur ; fileReport retire ceux qu'il aurait tapés.
  const details = report.details && `« ${report.details} »`;
  return t('mod.reports_line', {
    id: report.id, pseudo: report.targetName, auteur: report.reporterName, date: date(report.at),
    motif: [t(`mod.reasons.${report.reason}`), details].filter(Boolean).join(' — '),
  });
}

function neutralName(): string {
  for (let digits = 4; ; digits++) {
    for (let attempt = 0; attempt < 50; attempt++) {
      const name = `joueur_${Math.floor(Math.random() * 9 * 10 ** (digits - 1)) + 10 ** (digits - 1)}`;
      if (!getUsers().some((user) => user.username.toLowerCase() === name)) return name;
    }
  }
}
