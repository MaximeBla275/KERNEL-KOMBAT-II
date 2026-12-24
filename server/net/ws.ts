// WebSocket /ws : deux protocoles cohabitent sur le même endpoint —
// v2 (monde multi-salles, enveloppe {t,d}, voir worldWs.ts) routé en premier,
// v1 (lobby, événements {event,data}) en secours. Le client v2 envoie hello en premier.
import http from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { handleV2Close, handleV2Message, startWorldDeltaLoop } from './worldWs.ts';
import type { CommandOS, ShellPack } from '../../src/types/game.ts';
import {
  activeBattleRuntime,
  checkSeatsAndTriggerCountdown,
  cleanupBattle,
  getLobbySnapshot,
  handleBattleExecute,
  handleBattleTyping,
  sideOfUser,
  startBattleNow,
  toNetState,
} from './battle.ts';
import {
  addChatMessage,
  broadcast,
  clients,
  getSpectatorCount,
  lobbyPlayers,
  pushSystemChat,
  ROOM_H,
  ROOM_W,
  SEAT1_POS,
  SEAT2_POS,
  seats,
  type ConnectedClient,
} from './state.ts';
import {
  getUsers,
  sanitizeText,
  toPublicProfile,
  verifyToken,
} from '../store/users.ts';
import type { ChatMessage, LobbyPlayer } from '../../src/types/multiplayer.ts';
import { banMessage, moderateChat, welcomeUser } from '../moderation/service.ts';
import { CLOSE_BANNED } from '../moderation/transports.ts';
import '../moderation/lobbyTransport.ts';

export function attachWebSocketServer(server: http.Server): void {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  startWorldDeltaLoop();

  // Heartbeat : ping toutes les 15 s, on ferme les sockets sans pong (Wi-Fi coupé, onglet fantôme).
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const w = ws as WebSocket & { isAlive?: boolean };
      if (w.isAlive === false) {
        w.terminate();
        continue;
      }
      w.isAlive = false;
      ws.ping();
    }
  }, 15_000);
  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (ws) => {
    const w = ws as WebSocket & { isAlive?: boolean };
    w.isAlive = true;
    ws.on('pong', () => {
      w.isAlive = true;
    });

    // Pas d'auth sous 5 s -> fermeture de la socket.
    const authDeadline = setTimeout(() => {
      if (!clients.has(ws)) {
        ws.close(4001, 'auth timeout');
      }
    }, 5_000);

    ws.on('message', (rawBuf) => {
      if (ws.readyState !== WebSocket.OPEN) return; // connexion en cours de fermeture : plus rien n'est traité
      // v2 d'abord : enveloppe {t,d} validée par les schémas zod (D1)
      if (handleV2Message(ws, rawBuf.toString('utf-8'))) {
        clearTimeout(authDeadline); // session v2 authentifiée par hello : plus de deadline v1
        return;
      }

      let msg: { event?: string; data?: Record<string, unknown> };
      try {
        msg = JSON.parse(rawBuf.toString('utf-8'));
      } catch {
        return;
      }

      if (msg.event === 'auth') {
        const uid = verifyToken(typeof msg.data?.token === 'string' ? msg.data.token : undefined);
        const user = uid ? getUsers().find((u) => u.id === uid) : null;
        if (!user) {
          ws.send(JSON.stringify({ event: 'auth:error', data: { error: 'Session invalide' } }));
          ws.close();
          return;
        }

        const banned = banMessage(user.id, Date.now());
        if (banned) {
          ws.send(JSON.stringify({ event: 'auth:error', data: { error: banned } }));
          ws.close(CLOSE_BANNED, 'ban');
          return;
        }

        // Kick duplicate socket for same user if any
        for (const [otherWs, info] of clients.entries()) {
          if (info.userId === user.id && otherWs !== ws) {
            clients.delete(otherWs);
            otherWs.close();
          }
        }

        clearTimeout(authDeadline);
        clients.set(ws, {
          ws,
          userId: user.id,
          watchingBattle: false,
          lastChatAt: 0,
          lastMoveAt: 0,
        });

        // Place user in RPG lobby
        if (!lobbyPlayers.has(user.id)) {
          lobbyPlayers.set(user.id, {
            id: user.id,
            username: user.username,
            avatarId: user.avatarId,
            title: user.title,
            color: user.color,
            preferredShell: user.preferredShell,
            x: 160 + Math.round(Math.random() * 320),
            y: 295 + Math.round(Math.random() * 55),
            facing: 'up',
            seat: null,
          });
        }

        ws.send(JSON.stringify({ event: 'auth:ok', data: { user: toPublicProfile(user) } }));
        pushSystemChat(`${user.username} a rejoint le salon !`);
        broadcast('lobby:snapshot', getLobbySnapshot());
        welcomeUser(user, Date.now());
        return;
      }

      const client = clients.get(ws);
      if (!client) return;
      const player = lobbyPlayers.get(client.userId);
      if (!player) return;

      switch (msg.event) {
        case 'lobby:move': {
          if (player.seat !== null) return; // stand up first to walk
          const now = Date.now();
          if (now - client.lastMoveAt < 30) return;
          client.lastMoveAt = now;
          const nx = Number(msg.data?.x);
          const ny = Number(msg.data?.y);
          if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
          player.x = Math.max(36, Math.min(ROOM_W - 36, Math.round(nx)));
          player.y = Math.max(76, Math.min(ROOM_H - 36, Math.round(ny)));
          const f = msg.data?.facing;
          if (f === 'up' || f === 'down' || f === 'left' || f === 'right') player.facing = f;
          broadcast('lobby:player_moved', {
            id: player.id,
            x: player.x,
            y: player.y,
            facing: player.facing,
          });
          break;
        }

        case 'lobby:chat': {
          const now = Date.now();
          if (now - client.lastChatAt < 450) return;
          client.lastChatAt = now;
          const raw = sanitizeText(msg.data?.text, 140);
          const text = raw && moderateChat(player.id, raw, now); // commande, muet, filtres
          if (!text) return;

          const chatMsg: ChatMessage = {
            id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
            userId: player.id,
            username: player.username,
            color: player.color,
            text,
            timestamp: now,
          };
          addChatMessage(chatMsg);
          player.bubbleText = text;
          player.bubbleUntil = now + 5500;
          broadcast('lobby:chat', chatMsg);
          broadcast('lobby:bubble', {
            id: player.id,
            text,
            until: player.bubbleUntil,
          });
          break;
        }

        case 'lobby:sit': {
          if (activeBattleRuntime) return;
          const desired = msg.data?.seat === 2 ? 2 : 1;
          if (desired === 1 && (!seats.seat1 || seats.seat1 === player.id)) {
            if (seats.seat2 === player.id) seats.seat2 = null;
            seats.seat1 = player.id;
            player.seat = 1;
            player.x = SEAT1_POS.x;
            player.y = SEAT1_POS.y;
            player.facing = 'right';
            broadcast('lobby:snapshot', getLobbySnapshot());
            checkSeatsAndTriggerCountdown();
          } else if (desired === 2 && (!seats.seat2 || seats.seat2 === player.id)) {
            if (seats.seat1 === player.id) seats.seat1 = null;
            seats.seat2 = player.id;
            player.seat = 2;
            player.x = SEAT2_POS.x;
            player.y = SEAT2_POS.y;
            player.facing = 'left';
            broadcast('lobby:snapshot', getLobbySnapshot());
            checkSeatsAndTriggerCountdown();
          }
          break;
        }

        case 'lobby:stand': {
          if (activeBattleRuntime) return;
          if (seats.seat1 === player.id) seats.seat1 = null;
          if (seats.seat2 === player.id) seats.seat2 = null;
          player.seat = null;
          player.y = 278;
          checkSeatsAndTriggerCountdown();
          broadcast('lobby:snapshot', getLobbySnapshot());
          break;
        }

        case 'lobby:start_bot': {
          if (activeBattleRuntime) return;
          // Seat player at PC #1 and spawn CPU Boss at PC #2 for instant match (still spectatable!)
          if (seats.seat2 === player.id) seats.seat2 = null;
          seats.seat1 = player.id;
          player.seat = 1;
          player.x = SEAT1_POS.x;
          player.y = SEAT1_POS.y;
          player.facing = 'right';

          const playerIsWin =
            player.preferredShell === 'windows' || player.preferredShell === 'windows_turbo';
          const playerIsTurbo =
            player.preferredShell === 'linux_turbo' || player.preferredShell === 'windows_turbo';

          const botPlayer: LobbyPlayer = playerIsWin
            ? {
                id: 'bot-cpu',
                username: 'LINUS_BOT',
                avatarId: 'linus',
                title: 'CAMP LINUX IA',
                color: '#4ade80',
                preferredShell: playerIsTurbo ? 'linux_turbo' : 'linux',
                x: SEAT2_POS.x,
                y: SEAT2_POS.y,
                facing: 'left',
                seat: 2,
                isBot: true,
              }
            : {
                id: 'bot-cpu',
                username: 'BILL_GATES_BOT',
                avatarId: 'gates',
                title: 'CAMP WINDOWS IA',
                color: '#60a5fa',
                preferredShell: playerIsTurbo ? 'windows_turbo' : 'windows',
                x: SEAT2_POS.x,
                y: SEAT2_POS.y,
                facing: 'left',
                seat: 2,
                isBot: true,
              };
          lobbyPlayers.set('bot-cpu', botPlayer);
          seats.seat2 = 'bot-cpu';
          startBattleNow(player, botPlayer);
          break;
        }

        case 'lobby:spectate': {
          client.watchingBattle = Boolean(msg.data?.watching);
          if (activeBattleRuntime) {
            broadcast('battle:state', toNetState(activeBattleRuntime));
          }
          break;
        }

        case 'battle:typing': {
          if (!activeBattleRuntime) return;
          const side = sideOfUser(activeBattleRuntime, player.id);
          if (!side) return;
          handleBattleTyping(activeBattleRuntime, side, String(msg.data?.text ?? ''));
          break;
        }

        case 'battle:execute': {
          if (!activeBattleRuntime) return;
          const side = sideOfUser(activeBattleRuntime, player.id);
          if (!side) return;
          handleBattleExecute(activeBattleRuntime, side, String(msg.data?.text ?? ''));
          break;
        }

        case 'battle:leave': {
          if (!activeBattleRuntime) return;
          const side = sideOfUser(activeBattleRuntime, player.id);
          if (side) {
            cleanupBattle(`${player.username} a quitté le combat.`);
          } else {
            client.watchingBattle = false;
            broadcast('battle:state', toNetState(activeBattleRuntime));
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      if (handleV2Close(ws)) return; // session v2 : le monde gère le retrait du joueur
      clearTimeout(authDeadline);
      const client = clients.get(ws);
      if (!client) return;
      clients.delete(ws);

      const player = lobbyPlayers.get(client.userId);
      if (player) {
        if (seats.seat1 === player.id) seats.seat1 = null;
        if (seats.seat2 === player.id) seats.seat2 = null;
        lobbyPlayers.delete(player.id);
        checkSeatsAndTriggerCountdown();

        if (
          activeBattleRuntime &&
          sideOfUser(activeBattleRuntime, player.id) !== null
        ) {
          cleanupBattle(`${player.username} s'est déconnecté en plein combat.`);
        } else {
          pushSystemChat(`${player.username} a quitté le salon.`);
          broadcast('lobby:snapshot', getLobbySnapshot());
        }
      }
    });
  });


}
