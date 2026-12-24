// Connexions des deux protocoles (salon v1 et monde v2) vues par la modération. Chaque protocole
// s'enregistre ici ; la modération ne l'importe jamais, ce qui évite un import circulaire.
import type { WebSocket } from 'ws';
import type { StoredUser } from '../store/users.ts';

export type NoticeKind = 'info' | 'error' | 'warning' | 'announce' | 'report' | 'kick' | 'ban';
export interface Notice { kind: NoticeKind; text: string }
export interface RoomMessage { at: number; userId: string; username: string; text: string }

export interface ModerationTransport {
  sockets(): Iterable<readonly [WebSocket, string]>; // [socket, userId]
  notice(ws: WebSocket, notice: Notice): void;
  /** État de modération du joueur ; absent en v1, qui n'a que des lignes de chat. */
  state?(ws: WebSocket, state: ModerationState): void;
  /** Messages récents de la salle où se trouve le joueur. */
  history(userId: string): { room: string; messages: RoomMessage[] } | null;
  /** Pseudo ou nom affiché modifié : mettre à jour ce que voient les autres. */
  renamed(user: StoredUser): void;
}

export interface ModerationState {
  role: 'player' | 'moderator' | 'admin';
  muted: { until: number | null; reason: string } | null;
  ignored: { id: string; name: string }[];
  renameRequired: boolean;
}

/** Codes de fermeture : le client n'essaie pas de se reconnecter tout seul. */
export const CLOSE_BANNED = 4004;
export const CLOSE_KICKED = 4005;

const transports = new Map<string, ModerationTransport>();

export function registerTransport(name: string, transport: ModerationTransport): void {
  transports.set(name, transport);
}

export function eachTransport(): Iterable<ModerationTransport> {
  return transports.values();
}

function* connections(userId?: string): Generator<[ModerationTransport, WebSocket, string]> {
  for (const transport of transports.values()) {
    for (const [ws, id] of [...transport.sockets()]) {
      if (userId === undefined || id === userId) yield [transport, ws, id];
    }
  }
}

export function connectedUserIds(): Set<string> {
  return new Set([...connections()].map(([, , id]) => id));
}

export function notifyUser(userId: string, notice: Notice): boolean {
  let reached = false;
  for (const [transport, ws] of connections(userId)) {
    transport.notice(ws, notice);
    reached = true;
  }
  return reached;
}

/** Pour le salon v1 seulement, dont le client n'a pas les fenêtres du monde. */
export function notifyLobby(userId: string, notice: Notice): void {
  for (const [transport, ws] of connections(userId)) if (!transport.state) transport.notice(ws, notice);
}

export function notifyEveryone(notice: Notice): void {
  for (const [transport, ws] of connections()) transport.notice(ws, notice);
}

export function sendState(userId: string, state: ModerationState): void {
  for (const [transport, ws] of connections(userId)) transport.state?.(ws, state);
}

/** Ferme toutes les connexions du joueur. Le délai coupe un client qui ignorerait la fermeture. */
export function disconnectUser(userId: string, code: number, notice: Notice): boolean {
  let reached = false;
  for (const [transport, ws] of connections(userId)) {
    transport.notice(ws, notice);
    ws.close(code, notice.kind);
    setTimeout(() => ws.terminate(), 2_000).unref();
    reached = true;
  }
  return reached;
}
