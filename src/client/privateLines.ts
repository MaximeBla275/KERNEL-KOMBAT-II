// Salon v1 : les réponses privées de la modération ne sont pas dans l'historique du serveur.
// Chaque instantané remplace le chat : on y remet ces lignes, à leur place.
const PREFIX = 'mod-';
const KEPT = 20;

export function keepPrivateLines<T extends { id: string; timestamp: number }>(previous: readonly T[], next: readonly T[]): T[] {
  const mine = previous.filter(({ id }) => id.startsWith(PREFIX)).slice(-KEPT);
  return mine.length ? [...next, ...mine].sort((a, b) => a.timestamp - b.timestamp) : [...next];
}
