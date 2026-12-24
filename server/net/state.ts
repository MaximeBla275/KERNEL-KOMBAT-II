// État partagé du salon v1 : connexions, joueurs, chat, sièges.
import { WebSocket } from 'ws';
import type { ChatMessage, LobbyPlayer } from '../../src/types/multiplayer.ts';
import { viewFor } from '../moderation/service.ts';

export const ROOM_W = 640;
export const ROOM_H = 400;
export const SEAT1_POS = { x: 234, y: 204 };
export const SEAT2_POS = { x: 406, y: 204 };

export interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  watchingBattle: boolean;
  lastChatAt: number;
  lastMoveAt: number;
}

export const clients = new Map<WebSocket, ConnectedClient>();
export const lobbyPlayers = new Map<string, LobbyPlayer>();

export const seats: { seat1: string | null; seat2: string | null } = {
  seat1: null,
  seat2: null,
};

let chatHistory: ChatMessage[] = [
  {
    id: 'sys-welcome',
    userId: 'system',
    username: 'SYSTÈME',
    color: '#facc15',
    text: 'Bienvenue dans le salon RPG ! Asseyez-vous aux 2 PC au centre pour lancer un combat !',
    timestamp: Date.now(),
    isSystem: true,
  },
];

export function addChatMessage(msg: ChatMessage): void {
  chatHistory = [...chatHistory.slice(-49), msg];
}

/** Compte supprimé : retire ses messages et les avis du salon qui citent son pseudo. */
export function forgetChat(userId: string, username: string): void {
  chatHistory = chatHistory.filter((m) => m.userId !== userId && !(m.isSystem && m.text.split(/[^\w-]+/).includes(username)));
}

export function getChatHistory(): ChatMessage[] {
  return chatHistory;
}

export function broadcast(event: string, data: unknown) {
  const payload = JSON.stringify({ event, data });
  for (const [ws, client] of clients) {
    if (ws.readyState !== WebSocket.OPEN) continue;
    const view = viewFor(client.userId, event, data); // sans les messages des joueurs ignorés
    if (view !== undefined) ws.send(view === data ? payload : JSON.stringify({ event, data: view }));
  }
}

export function getSpectatorCount(): number {
  let count = 0;
  for (const c of clients.values()) {
    if (c.watchingBattle) count++;
  }
  return count;
}

export function pushSystemChat(text: string) {
  const msg: ChatMessage = {
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: 'system',
    username: 'ARÈNE',
    color: '#facc15',
    text,
    timestamp: Date.now(),
    isSystem: true,
  };
  addChatMessage(msg);
  broadcast('lobby:chat', msg);
}
