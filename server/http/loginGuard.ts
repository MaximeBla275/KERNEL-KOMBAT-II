// Limite les essais par compte, en plus de la limite par IP (docs/DONNEES_PERSONNELLES.md § 5) :
// 10 échecs -> 15 minutes d'attente. En mémoire, le temps est passé en paramètre.
export const MAX_FAILURES = 10;
export const LOCK_MS = 15 * 60_000;

export class LoginGuard {
  private readonly failures = new Map<string, { count: number; until: number }>();

  /** Minutes d'attente restantes, 0 si le compte peut essayer. */
  waitMinutes(username: string, now: number): number {
    const rec = this.failures.get(username.toLowerCase());
    if (!rec || rec.count < MAX_FAILURES || rec.until <= now) return 0;
    return Math.ceil((rec.until - now) / 60_000);
  }

  fail(username: string, now: number): void {
    const key = username.toLowerCase();
    const rec = this.failures.get(key);
    const count = rec && rec.until > now ? rec.count + 1 : 1;
    this.failures.set(key, { count, until: now + LOCK_MS });
  }

  succeed(username: string): void {
    this.failures.delete(username.toLowerCase());
  }

  sweep(now: number): void {
    for (const [key, rec] of this.failures) if (rec.until <= now) this.failures.delete(key);
  }
}
