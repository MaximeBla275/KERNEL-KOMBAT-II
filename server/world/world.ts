import { touchesFloorObject, WORLD_PLAYER_RADIUS } from '../../src/shared/world/floorCollision.ts';
// Monde multi-salles (D4) : logique pure, testable, temps injecté.
// Le serveur fait autorité : positions, collisions (grille Tiled), portes, salle courante.
// Aucun accès réseau ici : worldWs.ts fait le câblage WebSocket.
import { isBlockedPx, isTileBlockedPx, loadAllMaps, validateMaps, type MapData } from './mapData.ts';
import { z } from 'zod';
import { WorldPlayer, TableView } from '../../src/shared/protocol/messages.ts';

/** Types inférés des schémas zod du protocole v2. */
export type WorldPlayerView = z.infer<typeof WorldPlayer>;
export type TableViewData = z.infer<typeof TableView>;
import type { FighterId } from '../../src/types/game.ts';

type Dir = 'up' | 'down' | 'left' | 'right';
type Anim = 'idle' | 'walk' | 'run' | 'sit' | 'type' | 'cheer';

export const WALK_SPEED = 90; // px/s
export const RUN_SPEED = 150; // px/s
export const SPEED_TOLERANCE = 1.2; // +20 % de tolérance (PROTOCOLE_V2.md § 4)
export const PLAYER_R = WORLD_PLAYER_RADIUS; // rayon de collision du joueur (px)
export const DEFAULT_ROOM = 'hall';

export interface WorldUser {
  id: string;
  name: string;
  avatar: FighterId;
  color: string;
  title: string;
  /** Nom du personnage affiché (salon/chat) — défaut = username. */
  displayName?: string;
  /** Avatar de salon (catalogue playerAvatars) — défaut = chibi. */
  playerAvatar?: string;
}

export interface PlayerState {
  user: WorldUser;
  roomId: string;
  x: number;
  y: number;
  dir: Dir;
  anim: Anim;
  seat: { tableId: string; side: 1 | 2 } | null;
  lastMoveAt: number;
}

export interface ChatEntry {
  id: string;
  userId: string;
  username: string;
  displayName?: string;
  color: string;
  text: string;
  timestamp: number;
}

export type MoveResult =
  | { status: 'ok'; player: PlayerState }
  | { status: 'corrected'; correct: { x: number; y: number } }
  | { status: 'ignored' };

export interface DoorResult {
  ok: boolean;
  reason?: string;
  from?: string;
  to?: string;
  x?: number;
  y?: number;
}

export class World {
  readonly maps: Map<string, MapData>;
  /** roomId -> userId -> joueur */
  readonly rooms = new Map<string, Map<string, PlayerState>>();
  /** roomId -> derniers messages de chat (30 max) */
  readonly chatLog = new Map<string, ChatEntry[]>();
  /** tableId -> { side1: userId|null, side2: userId|null } */
  readonly tableSeats = new Map<string, { side1: string | null; side2: string | null }>();
  /** roomId -> userIds dont la position a changé depuis le dernier delta */
  private readonly dirty = new Map<string, Set<string>>();
  /** D5 : fournisseur posé par server/tables/tableManager.ts — partie dynamique de la
   * TableView (phase, countdown, queue, spectators, score). null = table toujours FREE. */
  tableViewProvider:
    | ((tableId: string) => Partial<Pick<TableViewData, 'phase' | 'countdown' | 'queue' | 'spectators' | 'score'>> | null)
    | null = null;

  constructor(maps: Map<string, MapData>) {
    const errors = validateMaps(maps);
    if (errors.length > 0) {
      throw new Error('Cartes invalides (CARTES.md § 3) : ' + errors.join(' ; '));
    }
    this.maps = maps;
    for (const roomId of maps.keys()) {
      this.rooms.set(roomId, new Map());
      this.dirty.set(roomId, new Set());
      this.chatLog.set(roomId, []);
    }
    for (const map of maps.values()) {
      for (const t of map.tables) this.tableSeats.set(t.tableId, { side1: null, side2: null });
    }
  }

  /** Ajoute un message au chat de la salle (30 derniers conservés). */
  addChat(roomId: string, entry: ChatEntry): void {
    const log = this.chatLog.get(roomId) ?? [];
    log.push(entry);
    this.chatLog.set(roomId, log.slice(-30));
  }

  /** Compte supprimé : ses messages ne sont plus envoyés aux nouveaux arrivants. */
  forgetChat(userId: string): void {
    for (const [roomId, log] of this.chatLog) this.chatLog.set(roomId, log.filter((entry) => entry.userId !== userId));
  }

  /** Siège un joueur à une table (1 ou 2) ; renvoie false si occupé. */
  sitPlayer(userId: string, tableId: string, side: 1 | 2): boolean {
    const p = this.getPlayer(userId);
    if (!p) return false;
    const seats = this.tableSeats.get(tableId);
    if (!seats) return false;
    const key = side === 1 ? 'side1' : 'side2';
    if (seats[key] && seats[key] !== userId) return false;
    seats[key] = userId;
    p.seat = { tableId, side };
    this.markDirty(p.roomId, userId);
    return true;
  }

  standPlayer(userId: string): boolean {
    const p = this.getPlayer(userId);
    if (!p || !p.seat) return false;
    const seats = this.tableSeats.get(p.seat.tableId);
    if (seats) {
      if (seats.side1 === userId) seats.side1 = null;
      if (seats.side2 === userId) seats.side2 = null;
    }
    p.seat = null;
    this.markDirty(p.roomId, userId);
    return true;
  }

  mapOf(roomId: string): MapData {
    const m = this.maps.get(roomId);
    if (!m) throw new Error(`Salle inconnue: ${roomId}`);
    return m;
  }

  /** Point d'apparition d'une salle (spawnId donné, sinon "default", sinon 1re case libre). */
  spawnPoint(roomId: string, spawnId?: string): { x: number; y: number } {
    const m = this.mapOf(roomId);
    const spawn = m.spawns.find((s) => s.spawnId === spawnId) ?? m.spawns.find((s) => s.spawnId === 'default') ?? m.spawns[0];
    if (spawn) return { x: Math.round(spawn.x), y: Math.round(spawn.y) };
    for (let ty = 0; ty < m.height; ty++) {
      for (let tx = 0; tx < m.width; tx++) {
        if (!isBlockedPx(m, tx * m.tileW + m.tileW / 2, ty * m.tileH + m.tileH / 2)) {
          return { x: tx * m.tileW + m.tileW / 2, y: ty * m.tileH + m.tileH / 2 };
        }
      }
    }
    return { x: m.tileW, y: m.tileH };
  }

  addPlayer(user: WorldUser, roomId: string = DEFAULT_ROOM, now = 0): PlayerState {
    const m = this.mapOf(roomId);
    const p = this.spawnPoint(roomId, 'default');
    const player: PlayerState = {
      user,
      roomId,
      x: p.x,
      y: p.y,
      dir: 'down',
      anim: 'idle',
      seat: null,
      lastMoveAt: now,
    };
    this.rooms.get(roomId)!.set(user.id, player);
    this.markDirty(roomId, user.id);
    void m;
    return player;
  }

  removePlayer(userId: string): { roomId: string } | null {
    // libère le siège éventuel pour que la place soit reprise après déconnexion
    this.standPlayer(userId);
    for (const [roomId, players] of this.rooms) {
      if (players.delete(userId)) {
        this.markDirty(roomId, userId);
        return { roomId };
      }
    }
    return null;
  }

  /** Met à jour les champs d'identité d'un joueur connecté (profil édité) et marque la salle dirty. */
  updateUser(userId: string, patch: Partial<WorldUser>): void {
    const p = this.getPlayer(userId);
    if (!p) return;
    Object.assign(p.user, patch);
    this.markDirty(p.roomId, userId);
  }

  getPlayer(userId: string): PlayerState | null {
    for (const players of this.rooms.values()) {
      const p = players.get(userId);
      if (p) return p;
    }
    return null;
  }

  private markDirty(roomId: string, userId: string): void {
    this.dirty.get(roomId)?.add(userId);
  }

  /**
   * Valide un déplacement client : vitesse (marche 90 / course 150 px/s, +20 %), collision,
   * limites de la carte. Retourne 'corrected' (avec la dernière position valide) si refusé.
   */
  /** Passe à 'idle' les joueurs qui n'ont plus envoyé de mouvement depuis > staleMs (anti "marche dans le vide"). */
  sweepIdle(now: number, staleMs = 1500): void {
    for (const room of this.rooms.values()) {
      for (const p of room.values()) {
        if ((p.anim === 'walk' || p.anim === 'run') && !p.seat && now - p.lastMoveAt > staleMs) {
          p.anim = 'idle';
          this.markDirty(p.roomId, p.user.id);
        }
      }
    }
  }

  movePlayer(userId: string, x: number, y: number, dir: Dir, run: boolean, now: number): MoveResult {
    const p = this.getPlayer(userId);
    if (!p) return { status: 'ignored' };
    if (p.seat) return { status: 'ignored' }; // assis : pas de déplacement
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { status: 'ignored' };
    const map = this.mapOf(p.roomId);

    const dt = Math.max(0, (now - p.lastMoveAt) / 1000);
    const speed = run ? RUN_SPEED : WALK_SPEED;
    const maxDist = speed * dt * SPEED_TOLERANCE + 2; // +2 px d'epsilon
    const dist = Math.hypot(x - p.x, y - p.y);
    if (dist > maxDist) {
      return { status: 'corrected', correct: { x: p.x, y: p.y } };
    }

    const nx = Math.max(PLAYER_R, Math.min(map.width * map.tileW - PLAYER_R, Math.round(x)));
    const ny = Math.max(PLAYER_R, Math.min(map.height * map.tileH - PLAYER_R, Math.round(y)));

    const blocked = (cx: number, cy: number) => {
      return touchesFloorObject(map.furniture, cx, cy, PLAYER_R) ||
        [[0, 0], [PLAYER_R, 0], [-PLAYER_R, 0], [0, PLAYER_R], [0, -PLAYER_R]]
          .some(([dx, dy]) => isTileBlockedPx(map, cx + dx, cy + dy));
    };
    if (blocked(nx, ny)) return { status: 'corrected', correct: { x: p.x, y: p.y } };

    // Vérifier le trajet complet dans le café, même après un temps réseau long.
    if (map.roomId === 'central_hall') {
      const steps = Math.ceil(Math.hypot(nx - p.x, ny - p.y) / 5);
      for (let i = 1; i < steps; i++) {
        const sx = p.x + (nx - p.x) * i / steps;
        const sy = p.y + (ny - p.y) * i / steps;
        if (blocked(sx, sy)) return { status: 'corrected', correct: { x: p.x, y: p.y } };
      }
    }

    p.x = nx;
    p.y = ny;
    p.dir = dir;
    p.anim = dist > 1 ? (run ? 'run' : 'walk') : 'idle';
    p.lastMoveAt = now;
    this.markDirty(p.roomId, userId);
    return { status: 'ok', player: p };
  }

  /** Passage de porte : le joueur doit être sur la zone de la porte de sa salle courante. */
  tryDoor(userId: string, doorId: string, now: number): DoorResult {
    const p = this.getPlayer(userId);
    if (!p) return { ok: false, reason: 'joueur inconnu' };
    const map = this.mapOf(p.roomId);
    const door = map.doors.find((d) => d.doorId === doorId);
    if (!door) return { ok: false, reason: `porte inconnue: ${doorId}` };
    const pad = 8;
    const inRect =
      p.x >= door.rect.x - pad && p.x <= door.rect.x + door.rect.w + pad &&
      p.y >= door.rect.y - pad && p.y <= door.rect.y + door.rect.h + pad;
    if (!inRect) return { ok: false, reason: 'joueur hors de la zone de la porte' };
    const target = this.maps.get(door.targetRoom);
    if (!target) return { ok: false, reason: `salle cible inconnue: ${door.targetRoom}` };
    const spawn = target.spawns.find((s) => s.spawnId === door.targetSpawn);
    if (!spawn) return { ok: false, reason: `spawn cible introuvable: ${door.targetSpawn}` };

    const from = p.roomId;
    this.rooms.get(from)!.delete(userId);
    this.markDirty(from, userId);
    p.roomId = door.targetRoom;
    p.x = Math.round(spawn.x);
    p.y = Math.round(spawn.y);
    p.dir = 'down';
    p.anim = 'idle';
    p.lastMoveAt = now;
    this.rooms.get(door.targetRoom)!.set(userId, p);
    this.markDirty(door.targetRoom, userId);
    return { ok: true, from, to: door.targetRoom, x: p.x, y: p.y };
  }

  private toWorldPlayer(p: PlayerState): WorldPlayerView {
    return {
      id: p.user.id as WorldPlayerView['id'],
      name: p.user.name,
      avatar: p.user.avatar,
      displayName: p.user.displayName ?? p.user.name,
      playerAvatar: p.user.playerAvatar ?? 'chibi',
      color: p.user.color,
      title: p.user.title,
      x: p.x,
      y: p.y,
      dir: p.dir,
      anim: p.anim,
      seat: p.seat ? { tableId: p.seat.tableId as never, side: p.seat.side } : null,
    };
  }

  private tablesOf(roomId: string): TableViewData[] {
    const m = this.mapOf(roomId);
    return m.tables.map((t) => {
      const occ = this.tableSeats.get(t.tableId) ?? { side1: null, side2: null };
      const seatView = (uid: string | null) => {
        if (!uid) return null;
        const p = this.getPlayer(uid);
        return p
          ? { id: p.user.id as never, name: p.user.name, avatar: p.user.avatar, displayName: p.user.displayName ?? p.user.name, playerAvatar: p.user.playerAvatar ?? 'chibi' }
          : null;
      };
      // D5 : phase/countdown/queue/spectators/score viennent du TableManager (provider) ;
      // les sièges restent calculés ici. Sans provider : comportement historique (FREE).
      const extra = this.tableViewProvider?.(t.tableId) ?? null;
      return {
        id: t.tableId as TableViewData['id'],
        kind: t.kind,
        seats: [seatView(occ.side1), seatView(occ.side2)] as [null, null],
        phase: extra?.phase ?? ('FREE' as const),
        countdown: extra?.countdown ?? null,
        queue: extra?.queue ?? [],
        spectators: extra?.spectators ?? 0,
        ...(extra?.score ? { score: extra.score } : {}),
      };
    });
  }

  /** Snapshot complet d'une salle (à l'arrivée d'un joueur). Chat vide : pas de chat dans ce lot. */
  snapshot(roomId: string): { roomId: string; players: WorldPlayerView[]; tables: TableViewData[]; chat: ChatEntry[] } {
    const players = [...(this.rooms.get(roomId)?.values() ?? [])].map((p) => this.toWorldPlayer(p));
    return {
      roomId,
      players,
      tables: this.tablesOf(roomId),
      chat: this.chatLog.get(roomId) ?? [],
    };
  }

  /** Draîne les deltas en attente par salle et les remet à zéro. */
  takeDeltas(): Map<string, WorldPlayerView[]> {
    const out = new Map<string, WorldPlayerView[]>();
    for (const [roomId, ids] of this.dirty) {
      if (ids.size === 0) continue;
      const players = [...ids].map((id) => this.rooms.get(roomId)?.get(id)).filter((p): p is PlayerState => Boolean(p));
      out.set(roomId, players.map((p) => this.toWorldPlayer(p)));
      ids.clear();
    }
    return out;
  }
}

/** Charge et valide toutes les cartes du dossier maps (une erreur = arrêt au démarrage). */
export function loadWorld(mapsDir?: string): World {
  const maps = loadAllMaps(mapsDir);
  if (maps.size === 0) throw new Error(`Aucune carte .tmj trouvée dans ${mapsDir ?? 'public/assets/maps'}`);
  return new World(maps);
}

let singleton: World | null = null;

/** Monde global du serveur (chargé au premier appel). */
export function getWorld(): World {
  if (!singleton) singleton = loadWorld();
  return singleton;
}

/** Pour les tests : oublie le singleton (rechargé au prochain getWorld). */
export function resetWorldForTests(): void {
  singleton = null;
}
