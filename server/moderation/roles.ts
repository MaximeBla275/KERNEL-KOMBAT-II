// Rôles des comptes. ADMIN_USERNAMES est la seule source du rôle admin : relue à chaque démarrage,
// elle nomme les comptes existants et retire le rôle à ceux qui n'y figurent plus.
//
// Un pseudo listé sans compte ne donne rien : il est réservé, et l'inscription avec ce pseudo est
// refusée. Sinon, le premier venu qui le devinerait serait admin au redémarrage suivant.
// L'ordre à suivre est donc : créer le compte, puis l'ajouter à la liste, puis redémarrer.
import { ADMIN_USERNAMES } from '../config.ts';
import { getUsers, saveUsersToDisk, type StoredUser } from '../store/users.ts';
import { normalizeRole, type Role } from '../../src/shared/moderation/roles.ts';

let adminNames = new Set(ADMIN_USERNAMES.map((name) => name.toLowerCase()));

export function roleOf(user: StoredUser): Role {
  return normalizeRole(user.role);
}

export function listAdminNames(): string[] {
  return [...adminNames];
}

/** Au démarrage, après la lecture des comptes. */
export function applyAdminUsernames(names: readonly string[] = ADMIN_USERNAMES): void {
  adminNames = new Set(names.map((name) => name.toLowerCase()));
  let changed = false;
  const missing = new Set(adminNames);
  for (const user of getUsers()) {
    const listed = missing.delete(user.username.toLowerCase());
    if (listed && user.role !== 'admin') {
      user.role = 'admin';
      changed = true;
    } else if (!listed && user.role === 'admin') {
      delete user.role;
      changed = true;
    }
    // La date aide à repérer un compte créé par quelqu'un d'autre avant la mise en place de la liste.
    if (listed) console.log(`Modération : « ${user.username} » est admin (compte créé le ${new Date(user.createdAt || 0).toISOString().slice(0, 10)}).`);
  }
  if (missing.size) console.warn(`Modération : ${missing.size} pseudo(s) d'ADMIN_USERNAMES sans compte, réservé(s) et sans effet.`);
  if (changed) saveUsersToDisk();
}
