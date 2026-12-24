// Salon v1 vu par la modération. Son client ne connaît que le chat : les réponses privées sont
// donc des lignes système envoyées à une seule socket, jamais ajoutées à l'historique commun.
import { randomUUID } from 'crypto';
import type { ChatMessage } from '../../src/types/multiplayer.ts';
import { getLobbySnapshot } from '../net/battle.ts';
import { broadcast, clients, getChatHistory, lobbyPlayers } from '../net/state.ts';
import { registerTransport } from './transports.ts';

registerTransport('v1', {
  sockets: () => [...clients].map(([ws, client]) => [ws, client.userId] as const),
  notice(ws, notice) {
    if (ws.readyState !== ws.OPEN) return;
    for (const text of notice.text.split('\n')) {
      const line: ChatMessage = {
        id: `mod-${randomUUID()}`, userId: 'system', username: 'MODÉRATION', color: '#facc15',
        text, timestamp: Date.now(), isSystem: true,
      };
      ws.send(JSON.stringify({ event: 'lobby:chat', data: line }));
    }
  },
  history(userId) {
    return lobbyPlayers.has(userId) ? {
      room: 'salon v1',
      messages: getChatHistory().filter((m) => !m.isSystem)
        .map((m) => ({ at: m.timestamp, userId: m.userId, username: m.username, text: m.text })),
    } : null;
  },
  renamed(user) {
    const player = lobbyPlayers.get(user.id);
    if (!player) return;
    player.username = user.username;
    broadcast('lobby:snapshot', getLobbySnapshot());
  },
});
