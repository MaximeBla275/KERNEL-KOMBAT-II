// Client WebSocket du monde v2 (protocole {t,d} de src/shared/protocol) :
// connexion sur ws(s)://<host>/ws (même domaine que le HTTP), hello, puis
// welcome / room:snapshot / room:enter / room:leave / room:delta / room:correct.
// Utilise le WebSocket global (navigateur ; Node >= 22 en test).
import { z } from 'zod';
import { PROTOCOL_VERSION } from '../../shared/protocol/version.ts';
import { parseServerMessage, WorldPlayer } from '../../shared/protocol/messages.ts';

export type WorldPlayerMsg = z.infer<typeof WorldPlayer>;

export interface ChatEntryMsg {
  id: string;
  userId: string;
  username: string;
  color: string;
  text: string;
  timestamp: number;
}

export interface WorldSocketHandlers {
  onWelcome?: (roomId: string, serverTime: number) => void;
  onSnapshot?: (roomId: string, players: WorldPlayerMsg[], chat: ChatEntryMsg[]) => void;
  onChat?: (entry: ChatEntryMsg) => void;
  onNotice?: (text: string) => void;
  onEnter?: (p: WorldPlayerMsg) => void;
  onLeave?: (id: string) => void;
  onDelta?: () => void;
  onCorrect?: (x: number, y: number) => void;
  onError?: (code: string, msg: string) => void;
  onClose?: () => void;
}

export class WorldSocket {
  private ws: WebSocket | null = null;
  /** état local : roomId + joueurs (maj par snapshot/enter/leave/delta) */
  roomId = 'hall';
  readonly players = new Map<string, WorldPlayerMsg>();
  userId = '';

  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly handlers: WorldSocketHandlers
  ) {}

  connect(): void {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      this.send('hello', { token: this.token, protocol: PROTOCOL_VERSION, resume: false });
    };
    this.ws.onmessage = (ev) => this.onMessage(String(ev.data));
    this.ws.onclose = () => this.handlers.onClose?.();
    this.ws.onerror = () => this.handlers.onClose?.();
  }

  private send(t: string, d: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ t, d }));
    }
  }

  private onMessage(raw: string): void {
    const parsed = parseServerMessage(raw);
    if (!parsed.ok) return;
    const m = parsed.msg;
    switch (m.t) {
      case 'welcome': {
        const d = m.d as { user: { id: string }; roomId: string; serverTime: number };
        this.userId = d.user.id;
        this.roomId = d.roomId;
        this.handlers.onWelcome?.(d.roomId, d.serverTime);
        break;
      }
      case 'room:snapshot': {
        const d = m.d as { roomId: string; players: WorldPlayerMsg[]; chat: ChatEntryMsg[] };
        this.roomId = d.roomId;
        this.players.clear();
        for (const p of d.players) this.players.set(p.id, p);
        this.handlers.onSnapshot?.(d.roomId, d.players, d.chat ?? []);
        break;
      }
      case 'room:chat': {
        this.handlers.onChat?.(m.d as ChatEntryMsg);
        break;
      }
      case 'world:notice': {
        this.handlers.onNotice?.((m.d as { text: string }).text);
        break;
      }
      case 'room:enter': {
        const p = m.d as WorldPlayerMsg;
        this.players.set(p.id, p);
        this.handlers.onEnter?.(p);
        break;
      }
      case 'room:leave': {
        const d = m.d as { id: string };
        this.players.delete(d.id);
        this.handlers.onLeave?.(d.id);
        break;
      }
      case 'room:delta': {
        const d = m.d as { p: [string, number, number, WorldPlayerMsg['dir'], WorldPlayerMsg['anim']][] };
        for (const [id, x, y, dir, anim] of d.p) {
          const p = this.players.get(id);
          if (p) this.players.set(id, { ...p, x, y, dir, anim });
        }
        this.handlers.onDelta?.();
        break;
      }
      case 'room:correct': {
        const d = m.d as { x: number; y: number };
        this.handlers.onCorrect?.(d.x, d.y);
        break;
      }
      case 'error': {
        const d = m.d as { code: string; msg: string };
        this.handlers.onError?.(d.code, d.msg);
        break;
      }
    }
  }

  sendMove(x: number, y: number, dir: WorldPlayerMsg['dir'], run: boolean): void {
    this.send('room:move', { x, y, dir, run });
  }

  sendDoor(doorId: string): void {
    this.send('room:door', { doorId });
  }

  sendChat(text: string): void {
    this.send('room:chat', { text });
  }

  sendSit(tableId: string, side: 1 | 2): void {
    this.send('table:sit', { tableId, side });
  }

  sendStand(): void {
    this.send('table:stand', {});
  }

  close(): void {
    this.ws?.close();
    this.ws = null;
  }
}

/** URL du WebSocket du même domaine que la page. */
export function worldWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}
