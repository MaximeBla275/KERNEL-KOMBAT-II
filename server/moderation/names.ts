// Contrôle des pseudos, noms affichés et textes de profil, partagé par l'inscription, la fiche
// personnage et le choix d'un nouveau pseudo. Renvoie un message d'erreur, ou `null` si tout va bien.
import { t } from '../../src/shared/content/i18n.ts';
import { containsLink } from '../../src/shared/moderation/links.ts';
import { foldText, hasForbiddenWord } from '../../src/shared/moderation/textFilter.ts';
import { getUsers, type StoredUser } from '../store/users.ts';
import { listAdminNames, roleOf } from './roles.ts';
import { getJournal } from './store.ts';
import { getWordFilter } from './words.ts';

/** Noms signés par le jeu lui-même dans le chat. */
const SYSTEM_NAMES = new Set(['systeme', 'system', 'arene', 'moderation']);

/** « B.o.s.s » et « boss » se lisent pareil : on compare sans ponctuation, accent ni casse. */
const bare = (name: string) => foldText(name).replace(/[^\p{L}\p{N}]/gu, '') || name;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Pseudo retiré par la modération depuis moins d'un an : refusé à tout le monde, partout. */
function wasRemoved(name: string): boolean {
  return getJournal().log.some((entry) => entry.previousName !== undefined && bare(entry.previousName) === bare(name));
}

function isStaffName(name: string, self?: StoredUser): boolean {
  const key = bare(name);
  if (self && same(name, self.username)) return false;
  return listAdminNames().some((admin) => bare(admin) === key)
    || getUsers().some((user) => user !== self && roleOf(user) !== 'player' && bare(user.username) === key);
}

/** Pseudo de connexion : inscription ou nouveau choix après un renommage forcé. */
export function usernameProblem(username: string, now: number): string | null {
  const refused = hasForbiddenWord(getWordFilter(now), username)
    || SYSTEM_NAMES.has(bare(username))
    // Un pseudo d'ADMIN_USERNAMES sans compte est réservé ; même réponse pour ne pas le révéler.
    || isStaffName(username)
    || wasRemoved(username);
  return refused ? t('auth.name_refused') : null;
}

export function usernameTaken(username: string, self?: StoredUser): boolean {
  return getUsers().some((user) => user !== self
    && (same(user.username, username) || same(user.renamedFrom ?? '', username)));
}

/** Nom affiché : libre, mais ni choquant, ni celui d'un autre compte. */
export function displayNameProblem(name: string, now: number, self?: StoredUser): string | null {
  const text = profileTextProblem(name, now);
  if (text) return text;
  const taken = getUsers().some((user) => user !== self && same(user.username, name));
  const renamed = self && getJournal().log.some((entry) => entry.action === 'rename'
    && entry.targetId === self.id && same(entry.previousDisplayName ?? '', name));
  return taken || renamed || wasRemoved(name) || SYSTEM_NAMES.has(bare(name)) || isStaffName(name, self) ? t('auth.display_name_refused') : null;
}

/** Titre et présentation : visibles des autres joueurs, donc mêmes mots et mêmes liens interdits. */
export function profileTextProblem(text: string, now: number): string | null {
  if (containsLink(text)) return t('mod.link_refused');
  return hasForbiddenWord(getWordFilter(now), text) ? t('auth.text_refused') : null;
}
