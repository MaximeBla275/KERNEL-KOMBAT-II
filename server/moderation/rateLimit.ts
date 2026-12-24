// Limiteur en mémoire : `max` actions par clé sur une fenêtre glissante.
export function createRateLimit(max: number, windowMs: number) {
  const stamps = new Map<string, number[]>();
  const recent = (key: string, now: number) => (stamps.get(key) ?? []).filter((at) => now - at < windowMs);
  return {
    allowed: (key: string, now: number) => recent(key, now).length < max,
    record(key: string, now: number): void {
      // Oublie les clés expirées : une adresse ou un compte ne reste jamais plus que la fenêtre.
      for (const other of stamps.keys()) if (!recent(other, now).length) stamps.delete(other);
      stamps.set(key, [...recent(key, now), now]);
    },
  };
}
