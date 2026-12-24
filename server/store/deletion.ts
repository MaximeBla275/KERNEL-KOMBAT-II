// Suppression de compte en deux temps (docs/DONNEES_PERSONNELLES.md § 4) :
// désactivé tout de suite, effacé après 7 jours sauf reconnexion.
import type { RecentTableMatch } from '../../src/types/multiplayer.ts';
import { getUsers, saveUsersToDisk, type StoredUser } from './users.ts';

export const DELETION_GRACE_MS = 7 * 24 * 60 * 60_000;
export const DELETED_OPPONENT = 'joueur supprimé';

/** Liste sans les comptes arrivés à échéance ; leur nom disparaît de l'historique des adversaires. */
export function withoutExpiredAccounts(users: readonly StoredUser[], now: number): StoredUser[] {
  const expired = users.filter((u) => u.deletionRequestedAt !== undefined && now - u.deletionRequestedAt >= DELETION_GRACE_MS);
  if (expired.length === 0) return [...users];
  const ids = new Set(expired.map((u) => u.id));
  // Les duels d'avant ce lot n'ont pas d'opponentId : l'identifiant du duel est commun aux deux joueurs.
  const matchIds = new Set(expired.flatMap((u) => (u.recentTableMatches ?? []).map((m) => m.id)));
  const kept = users.filter((u) => !ids.has(u.id));
  // Dernier recours pour un duel sorti de l'historique du compte effacé : son nom, si personne d'autre ne le porte.
  const namesOf = (list: readonly StoredUser[]) => new Set(list.flatMap((u) => [u.username, u.displayName]));
  const keptNames = namesOf(kept);
  const goneNames = [...namesOf(expired)].filter((name) => name && !keptNames.has(name));
  const isGone = (m: RecentTableMatch) => m.opponentId
    ? ids.has(m.opponentId)
    : matchIds.has(m.id) || goneNames.includes(m.opponent);
  return kept.map((u) => {
    const matches = u.recentTableMatches;
    if (!matches?.some(isGone)) return u;
    return {
      ...u,
      recentTableMatches: matches.map((m) => {
        if (!isGone(m)) return m;
        const { opponentId: _removed, ...rest } = m;
        return { ...rest, opponent: DELETED_OPPONENT };
      }),
    };
  });
}

/** Efface les comptes échus. En cas d'échec disque, rien ne change en mémoire : nouvel essai au prochain passage. */
export function purgeDeletedAccounts(now: number): number {
  const users = getUsers();
  const kept = withoutExpiredAccounts(users, now);
  const removed = users.length - kept.length;
  if (removed === 0) return 0;
  if (!saveUsersToDisk(kept)) return 0;
  // Les objets déjà référencés ailleurs (requêtes en cours) restent les mêmes.
  const byId = new Map(users.map((u) => [u.id, u]));
  const live = kept.map((u) => Object.assign(byId.get(u.id)!, u));
  users.splice(0, users.length, ...live);
  return removed;
}
