// Phrases datées des sanctions, identiques côté serveur (heure de Paris) et navigateur (heure locale).
import { t } from '../content/i18n.ts';

const format = (at: number, options: Intl.DateTimeFormatOptions, timeZone?: string) =>
  new Intl.DateTimeFormat('fr-FR', { ...options, timeZone }).format(at);

const day = (at: number, timeZone?: string) => format(at, { day: '2-digit', month: '2-digit', year: 'numeric' }, timeZone);
const hour = (at: number, timeZone?: string) => format(at, { hour: '2-digit', minute: '2-digit' }, timeZone);

export function formatDateTime(at: number, timeZone?: string): string {
  return t('mod.date', { jour: day(at, timeZone), heure: hour(at, timeZone) });
}

export function muteText(until: number | null, reason: string, now: number, timeZone?: string): string {
  if (until === null) return t('mod.muted_perm', { motif: reason });
  return day(until, timeZone) === day(now, timeZone)
    ? t('mod.muted', { heure: hour(until, timeZone), motif: reason })
    : t('mod.muted_date', { date: formatDateTime(until, timeZone), motif: reason });
}

export function banText(until: number | null, reason: string, timeZone?: string): string {
  return until === null
    ? t('auth.banned_perm', { motif: reason })
    : t('auth.banned', { date: formatDateTime(until, timeZone), motif: reason });
}
