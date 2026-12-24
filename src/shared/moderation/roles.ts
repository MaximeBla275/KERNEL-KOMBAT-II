// Rôles de modération (docs/MODERATION.md § 1). Le rôle vit sur le compte, côté serveur :
// aucun message client ne permet de l'annoncer ou de le modifier directement.
export const ROLES = ['player', 'moderator', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export function normalizeRole(raw: unknown): Role {
  return ROLES.find((role) => role === raw) ?? 'player';
}

export function hasRole(role: Role, required: Role): boolean {
  return ROLES.indexOf(role) >= ROLES.indexOf(required);
}

/** Sanctionner exige un rang strictement supérieur : ni un égal, ni soi-même, ni un admin. */
export function canSanction(actor: Role, target: Role): boolean {
  return actor !== 'player' && ROLES.indexOf(actor) > ROLES.indexOf(target);
}
