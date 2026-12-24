// Actions du menu d'un joueur (`mod:ignore`, `mod:report` du monde v2) : mêmes effets que /ignore
// et /report, mais avec l'identifiant du compte, donc sans confusion entre deux noms affichés.
import type { StoredUser } from '../store/users.ts';
import { t } from '../../src/shared/content/i18n.ts';
import type { ReportReason } from '../../src/shared/moderation/reports.ts';
import { fileReport, findUser, setIgnored } from './service.ts';
import { notifyUser } from './transports.ts';

const MIN_GAP_MS = 500; // chaque action écrit sur le disque
const lastAction = new Map<string, number>();

function act(userId: string, targetId: string, now: number, action: (user: StoredUser, target: StoredUser) => string): void {
  const user = findUser(userId);
  if (!user) return;
  const target = findUser(targetId);
  const tooFast = now - (lastAction.get(userId) ?? -Infinity) < MIN_GAP_MS;
  if (!tooFast) {
    if (lastAction.size > 1000) lastAction.clear();
    lastAction.set(userId, now);
  }
  const text = tooFast ? t('mod.spam_burst') : target ? action(user, target) : t('mod.gone');
  notifyUser(userId, { kind: 'info', text });
}

export function ignoreFromMenu(userId: string, d: { userId: string; ignore: boolean }, now: number): void {
  act(userId, d.userId, now, (user, target) => setIgnored(user, target, d.ignore, now));
}

export function reportFromMenu(userId: string, d: { userId: string; reason: ReportReason; details: string }, now: number): void {
  act(userId, d.userId, now, (user, target) => fileReport(user, target, d.reason, d.details, now));
}
