import http from 'node:http';
import express from 'express';
import { expect, it, vi } from 'vitest';
import { registerHealthRoute } from '../server/http/health.ts';

import { registerAuthRoutes } from '../server/http/auth.ts';

const sha = '0123456789abcdef0123456789abcdef01234567';

it.each([
  { source: sha, expected: sha },
  { source: sha.toUpperCase(), expected: sha },
  { source: '767fdab', expected: null },
  { source: 'x'.repeat(40), expected: null },
  { source: sha + '\n', expected: null },
  { source: '', expected: null },
  { source: undefined, expected: null },
])('GET /api/health conserve son contrat pour SOURCE_COMMIT=$source', async ({ source, expected }) => {
  vi.stubEnv('SOURCE_COMMIT', source);
  let onlinePlayers = 2;
  const app = express();
  // Même ordre que server/index.ts : une ancienne route ne doit pas masquer le SHA.
  registerAuthRoutes(app);
  registerHealthRoute(app, () => ({ onlinePlayers, matchActive: true }));
  const server = http.createServer(app);
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Port de recette introuvable');
    const url = `http://127.0.0.1:${address.port}/api/health`;
    const res = await fetch(url);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({
      status: 'ok',
      onlinePlayers: 2,
      matchActive: true,
      build: { sha: expected },
    });
    onlinePlayers = 1;
    expect(await (await fetch(url)).json()).toMatchObject({ onlinePlayers: 1 });
  } finally {
    vi.unstubAllEnvs();
    if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
