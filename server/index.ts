// KERNEL KOMBAT II — point d'entrée du serveur (HTTP statique + REST + WebSocket /ws, un seul port).
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerAuthRoutes } from './http/auth.ts';
import { registerFoodRoutes } from './http/food.ts';
import { registerExpeditionRoutes } from './http/expedition.ts';
import { registerHuntRoutes } from './http/hunt.ts';
import { registerHealthRoute } from './http/health.ts';
import { attachWebSocketServer } from './net/ws.ts';
import { IS_PROD, PORT } from './config.ts';
import { initUsers } from './store/users.ts';
import { readLiveState } from './net/live.ts';
import { purgeDeletedAccounts } from './store/deletion.ts';
import { registerModerationRoutes } from './moderation/http.ts';
import { initModeration, startModerationUpkeep } from './moderation/service.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  initUsers();
  purgeDeletedAccounts(Date.now());
  setInterval(() => purgeDeletedAccounts(Date.now()), 60 * 60_000).unref();
  initModeration();
  startModerationUpkeep();

  const app = express();
  // Derrière Coolify (Traefik), req.ip doit refléter le vrai client, pas le proxy.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4kb' }));

  registerAuthRoutes(app);
  registerModerationRoutes(app);
  registerFoodRoutes(app);
  registerHuntRoutes(app);
  registerExpeditionRoutes(app);

  registerHealthRoute(app, readLiveState);

  const server = http.createServer(app);
  attachWebSocketServer(server);

  // Serve Vite in dev OR static dist/ in production (Coolify)
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '..', 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kernel Kombat II Multiplayer Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
