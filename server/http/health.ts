import type { Express } from 'express';

type LiveState = {
  onlinePlayers: number;
  matchActive: boolean;
};

export function registerHealthRoute(
  app: Express,
  readState: () => LiveState,
  sourceCommit = process.env.SOURCE_COMMIT,
) {
  // Coolify fournit le commit sélectionné au conteneur. Ne jamais refléter une valeur libre.
  const sha = sourceCommit?.length === 40 && /^[0-9a-f]{40}$/i.test(sourceCommit)
    ? sourceCommit.toLowerCase()
    : null;

  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({
      status: 'ok',
      ...readState(),
      build: { sha },
    });
  });
}
