// Client WebSocket du monde v2 (protocole {t,d} de src/shared/protocol) :
// connexion sur ws(s)://<host>/ws (même domaine que le HTTP), hello, puis
// welcome / room:snapshot / room:enter / room:leave / room:delta / room:correct.
// Utilise le WebSocket global (navigateur ; Node >= 22 en test).
import { z } from 'zod';
import { PROTOCOL_VERSION } from '../../shared/protocol/version.ts';
import {
  parseServerMessage,
  WorldPlayer,
  TableView,
  BattleState,
  BattleEvent,
} from '../../shared/protocol/messages.ts';

export type WorldPlayerMsg = z.infer<typeof WorldPlayer>;
export type TableViewMsg = z.infer<typeof TableView>;
export type BattleStateMsg = z.infer<typeof BattleState>;
export type BattleEventMsg = z.infer<typeof BattleEvent>;
export type BattleEndMsg = {
  battleId: string;
  winner: 0 | 1 | 2;
  reason: 'KO' | 'TIME' | 'FORFEIT' | 'DISCONNECT';
  // renseignés côté client à la réception (capture avant battle = null) :
  tableId?: string;
  p1Name?: string;
  p2Name?: string;
};

export interface ChatEntryMsg {
  displayName?: string;
  id: string;
  userId: string;
  username: string;
  color: string;
  text: string;
  timestamp: number;
}

export interface WorldSocketHandlers {
  onWelcome?: (roomId: string, serverTime: number, battle: BattleStateMsg | null) => void;
  onSnapshot?: (roomId: string, players: WorldPlayerMsg[], chat: ChatEntryMsg[]) => void;
  onChat?: (entry: ChatEntryMsg) => void;
  onNotice?: (text: string) => void;
  onEnter?: (p: WorldPlayerMsg) => void;
  onLeave?: (id: string) => void;
  onDelta?: () => void;
  onCorrect?: (x: number, y: number) => void;
  onError?: (code: string, msg: string) => void;
  onClose?: (code: number) => void;
  // D5/E5 : tables et combats v2
  onTableUpdate?: (t: TableViewMsg) => void;
  onBattleStart?: (b: BattleStateMsg) => void;
  onBattleState?: (b: BattleStateMsg) => void;
  onBattleEvent?: (e: BattleEventMsg) => void;
  onBattleEnd?: (d: BattleEndMsg) => void;
  // Lot C : réponse d'un PNJ
  onNpcSay?: (npcId: string, text: string, generated: boolean) => void;
}

/** Les refus définitifs ne doivent pas déclencher une nouvelle prise de session. */
export function worldCloseMessage(code: number): string | null {
  switch (code) {
    case 4000:
    case 4002: return 'Protocole incompatible — recharge la page.';
    case 4001: return 'Session invalide ou expirée — reconnecte-toi.';
    case 4003: return 'Session remplacée par un autre onglet — reconnecte-toi pour revenir.';
    default: return null;
  }
}

export class WorldSocket {
  private ws: WebSocket | null = null;
  /** état local : roomId + joueurs (maj par snapshot/enter/leave/delta) */
  roomId = 'hall';
  readonly players = new Map<string, WorldPlayerMsg>();
  /** D5/E5 : état des tables de la salle (maj par room:snapshot + table:update) */
  readonly tables = new Map<string, TableViewMsg>();
  /** dernière tentative d'assise (pour retry sur DENIED côté opposé) */
  lastSit: { tableId: string; side: 1 | 2 } | null = null;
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
    // Le navigateur émet close après error. Attendre le vrai code de fermeture,
    // sinon une session remplacée peut être reconnectée avant d'être classée.
    this.ws.onclose = (event) => this.handlers.onClose?.(event.code);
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
        const d = m.d as { user: { id: string }; roomId: string; serverTime: number; battle: BattleStateMsg | null };
        this.userId = d.user.id;
        this.roomId = d.roomId;
        this.handlers.onWelcome?.(d.roomId, d.serverTime, d.battle ?? null);
        break;
      }
      case 'room:snapshot': {
        const d = m.d as { roomId: string; players: WorldPlayerMsg[]; tables: TableViewMsg[]; chat: ChatEntryMsg[] };
        this.roomId = d.roomId;
        this.players.clear();
        for (const p of d.players) this.players.set(p.id, p);
        this.tables.clear();
        for (const t of d.tables ?? []) this.tables.set(t.id, t);
        this.handlers.onSnapshot?.(d.roomId, d.players, d.chat ?? []);
        break;
      }
      case 'table:update': {
        const t = m.d as TableViewMsg;
        this.tables.set(t.id, t);
        this.handlers.onTableUpdate?.(t);
        break;
      }
      case 'battle:start': {
        const b = m.d as BattleStateMsg;
        this.handlers.onBattleStart?.(b);
        break;
      }
      case 'battle:state': {
        const b = m.d as BattleStateMsg;
        this.handlers.onBattleState?.(b);
        break;
      }
      case 'battle:event': {
        const e = m.d as BattleEventMsg;
        this.handlers.onBattleEvent?.(e);
        break;
      }
      case 'battle:end': {
        const d = m.d as BattleEndMsg;
        this.handlers.onBattleEnd?.(d);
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
      case 'npc:say': {
        const d = m.d as { npcId: string; text: string; generated: boolean };
        this.handlers.onNpcSay?.(d.npcId, d.text, d.generated);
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
    this.lastSit = { tableId, side };
    this.send('table:sit', { tableId, side });
  }

  sendStand(): void {
    this.lastSit = null;
    this.send('table:stand', {});
  }

  // D5/E5 : spectateurs + combat v2 depuis une table
  sendWatch(tableId: string, watch: boolean): void {
    this.send('table:watch', { tableId, watch });
  }

  sendBattleType(text: string): void {
    this.send('battle:type', { text });
  }

  sendBattleExec(text: string): void {
    this.send('battle:exec', { text });
  }

  sendBattleForfeit(): void {
    this.send('battle:forfeit', {});
  }

  sendBattleRematch(want: boolean): void {
    this.send('battle:rematch', { want });
  }

  sendNpcTalk(npcId: string, text: string): void {
    this.send('npc:talk', { npcId, text });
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
