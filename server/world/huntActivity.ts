// Garde serveur : aucune consommation pendant une chasse active.
const expiry = new Map<string, number>();
export function markHuntActive(user: string) { expiry.set(user, Date.now() + 90_000); }
export function clearHuntActive(user: string) { expiry.delete(user); }
export function isHuntActive(user: string) {
  const end = expiry.get(user);
  if (!end || end <= Date.now()) { expiry.delete(user); return false; }
  return true;
}
