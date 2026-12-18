import { readFloorFootprint, touchesFloorObject, type FloorFootprint } from '../../src/shared/world/floorCollision.ts';
import { foodPoint, type FoodPoint } from '../../src/shared/world/food.ts';
// Lecture des cartes Tiled (.tmj) côté serveur : collisions, portes, tables, sièges, spawns.
// Format : docs/CARTES.md. Toute carte mal faite produit une erreur claire (liste de problèmes).
import fs from 'fs';
import path from 'path';

export interface DoorDef {
  doorId: string;
  rect: { x: number; y: number; w: number; h: number };
  targetRoom: string;
  targetSpawn: string;
}

export interface SeatDef {
  tableId: string;
  side: 1 | 2;
  x: number;
  y: number;
  facing: 'left' | 'right';
}

export interface TableDef {
  tableId: string;
  kind: 'free' | 'ranked' | 'bot';
  stageId?: string;
  rect: { x: number; y: number; w: number; h: number };
  seats: SeatDef[];
  screen: { x: number; y: number; w: number; h: number } | null;
}

export interface SpawnDef {
  spawnId: string;
  x: number;
  y: number;
}

export interface NpcDef {
  npcId: string;
  sprite: string;
  dialog: string;
  x: number;
  y: number;
  facing: string;
}

export interface MapData {
  roomId: string;
  displayName: string;
  music: string;
  width: number; // en tuiles
  height: number;
  tileW: number;
  tileH: number;
  collision: Uint8Array; // 1 = case bloquée
  furniture?: FloorFootprint[];
  doors: DoorDef[];
  tables: TableDef[];
  spawns: SpawnDef[];
  npcs: NpcDef[];
  food?: FoodPoint[];
  signs: { x: number; y: number; w: number; h: number; text: string }[];
  boards: { x: number; y: number; w: number; h: number; board: string }[];
  arcades: { x: number; y: number; w: number; h: number; mode: string }[];
  ambients: { x: number; y: number; sound: string }[];
}

const DEFAULT_MAPS_DIR = path.resolve(process.cwd(), 'public', 'assets', 'maps');

interface TmjObject {
  id: number;
  type?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  point?: boolean;
  properties?: { name: string; type: string; value: unknown }[];
}

interface TmjLayer {
  type: string;
  name: string;
  width?: number;
  height?: number;
  data?: number[];
  objects?: TmjObject[];
}

interface Tmj {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  properties?: { name: string; type: string; value: unknown }[];
  tilesets?: { firstgid: number; source?: string; tiles?: { id: number; properties?: { name: string; value: unknown }[] }[] }[];
  layers?: TmjLayer[];
}

function propsOf(obj: TmjObject): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of obj.properties ?? []) out[p.name] = p.value;
  return out;
}

function mapProps(m: Tmj): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const p of m.properties ?? []) out[p.name] = p.value;
  return out;
}

/** Charge et valide une carte. Lance une Error avec la liste des problèmes si invalide. */
export function loadMap(roomId: string, mapsDir: string = DEFAULT_MAPS_DIR): MapData {
  const file = path.join(mapsDir, `${roomId}.tmj`);
  if (!fs.existsSync(file)) {
    throw new Error(`Carte introuvable: ${file}`);
  }
  const m = JSON.parse(fs.readFileSync(file, 'utf-8')) as Tmj;

  const props = mapProps(m);
  if (props.roomId !== roomId) {
    throw new Error(`${roomId}.tmj: propriété roomId = ${String(props.roomId)} (attendu ${roomId})`);
  }

  const layers = m.layers ?? [];
  const tileLayers = new Map<string, TmjLayer>();
  for (const l of layers) if (l.type === 'tilelayer') tileLayers.set(l.name, l);

  // Collision : calque 'collision' (gid != 0) OU tuiles du tileset avec collides=true.
  const collision = new Uint8Array(m.width * m.height);
  const collidesGids = new Set<number>();
  for (const ts of m.tilesets ?? []) {
    if (!ts.source) continue;
    const tsjPath = path.join(mapsDir, ts.source);
    if (!fs.existsSync(tsjPath)) continue;
    const tsj = JSON.parse(fs.readFileSync(tsjPath, 'utf-8')) as { tiles?: { id: number; properties?: { name: string; value: unknown }[] }[] };
    for (const t of tsj.tiles ?? []) {
      if (t.properties?.some((p) => p.name === 'collides' && p.value === true)) {
        collidesGids.add(ts.firstgid + t.id);
      }
    }
  }
  const collisionLayer = tileLayers.get('collision');
  if (collisionLayer?.data) {
    for (let i = 0; i < collisionLayer.data.length; i++) {
      if (collisionLayer.data[i] !== 0) collision[i] = 1;
    }
  }
  // tuiles "collides" posées dans n'importe quel calque de tuiles
  for (const l of layers) {
    if (l.type !== 'tilelayer' || l.name === 'collision' || !l.data) continue;
    for (let i = 0; i < l.data.length; i++) {
      if (collidesGids.has(l.data[i])) collision[i] = 1;
    }
  }

  // Objets
  const objLayer = layers.find((l) => l.type === 'objectgroup' && l.name === 'objects');
  const objs = objLayer?.objects ?? [];
  const doors: DoorDef[] = [];
  const tables: TableDef[] = [];
  const seats: SeatDef[] = [];
  const spawns: SpawnDef[] = [];
  const npcs: NpcDef[] = [];
  const food: FoodPoint[] = [];
  const furniture: FloorFootprint[] = [];
  const signs: MapData['signs'] = [];
  const boards: MapData['boards'] = [];
  const arcades: MapData['arcades'] = [];
  const ambients: MapData['ambients'] = [];
  const screens: { tableId: string; x: number; y: number; w: number; h: number }[] = [];

  for (const o of objs) {
    const p = propsOf(o);
    if (props.furnitureCollision === 'precise') {
      const footprint = readFloorFootprint(o.type ?? '', o.x, o.y, p);
      if (footprint) furniture.push(footprint);
    }
    const rect = { x: o.x, y: o.y, w: o.width ?? 0, h: o.height ?? 0 };
    const edible = foodPoint(o.type ?? '', o.x, o.y, p);
    if (edible) food.push(edible);
    switch (o.type) {
      case 'spawn':
        spawns.push({ spawnId: String(p.spawnId ?? ''), x: o.x, y: o.y });
        break;
      case 'door':
        doors.push({
          doorId: String(p.doorId ?? ''),
          rect,
          targetRoom: String(p.targetRoom ?? ''),
          targetSpawn: String(p.targetSpawn ?? ''),
        });
        break;
      case 'table':
        tables.push({
          tableId: String(p.tableId ?? ''),
          kind: (p.kind as TableDef['kind']) ?? 'free',
          stageId: p.stageId ? String(p.stageId) : undefined,
          rect,
          seats: [],
          screen: null,
        });
        break;
      case 'seat':
        seats.push({
          tableId: String(p.tableId ?? ''),
          side: Number(p.side) === 2 ? 2 : 1,
          x: o.x,
          y: o.y,
          facing: p.facing === 'left' ? 'left' : 'right',
        });
        break;
      case 'table_screen':
        screens.push({ tableId: String(p.tableId ?? ''), ...rect });
        break;
      case 'npc':
        npcs.push({
          npcId: String(p.npcId ?? ''),
          sprite: String(p.sprite ?? ''),
          dialog: String(p.dialog ?? ''),
          x: o.x,
          y: o.y,
          facing: String(p.facing ?? 'down'),
        });
        break;
      case 'sign':
        signs.push({ ...rect, text: String(p.text ?? '') });
        break;
      case 'board':
        boards.push({ ...rect, board: String(p.board ?? '') });
        break;
      case 'arcade':
        arcades.push({ ...rect, mode: String(p.mode ?? 'arcade') });
        break;
      case 'ambient':
        ambients.push({ x: o.x, y: o.y, sound: String(p.sound ?? '') });
        break;
    }
  }

  // associe sièges et écrans aux tables
  for (const t of tables) {
    t.seats = seats.filter((s) => s.tableId === t.tableId);
    const scr = screens.find((s) => s.tableId === t.tableId);
    if (scr) t.screen = { x: scr.x, y: scr.y, w: scr.w, h: scr.h };
  }

  return {
    roomId,
    displayName: String(props.displayName ?? roomId),
    music: String(props.music ?? roomId),
    width: m.width,
    height: m.height,
    tileW: m.tilewidth,
    tileH: m.tileheight,
    collision,
    ...(props.furnitureCollision === 'precise' ? { furniture } : {}),
    doors,
    tables,
    spawns,
    npcs,
    food,
    signs,
    boards,
    arcades,
    ambients,
  };
}

/** Charge toutes les cartes du dossier. */
export function loadAllMaps(mapsDir: string = DEFAULT_MAPS_DIR): Map<string, MapData> {
  const out = new Map<string, MapData>();
  if (!fs.existsSync(mapsDir)) return out;
  for (const f of fs.readdirSync(mapsDir)) {
    if (!f.endsWith('.tmj')) continue;
    const roomId = f.slice(0, -4);
    out.set(roomId, loadMap(roomId, mapsDir));
  }
  return out;
}

/** true si la case (en tuiles) est bloquée. */
export function isBlocked(map: MapData, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return true;
  return map.collision[ty * map.width + tx] === 1;
}

/** true si le point (px) est dans une case bloquée. */
export function isTileBlockedPx(map: MapData, x: number, y: number): boolean {
  return isBlocked(map, Math.floor(x / map.tileW), Math.floor(y / map.tileH));
}

export function isBlockedPx(map: MapData, x: number, y: number): boolean {
  return isTileBlockedPx(map, x, y) || touchesFloorObject(map.furniture, x, y, 0);
}

/**
 * Valide un ensemble de cartes selon CARTES.md § 3.
 * Renvoie la liste des problèmes (vide = OK).
 */
export function validateMaps(maps: Map<string, MapData>): string[] {
  const errors: string[] = [];
  const allTableIds = new Set<string>();

  for (const [roomId, map] of maps) {
    // spawns et sièges hors collision
    for (const s of map.spawns) {
      if (isBlockedPx(map, s.x, s.y)) errors.push(`${roomId}: spawn "${s.spawnId}" sur une case bloquée`);
    }
    for (const t of map.tables) {
      for (const s of t.seats) {
        if (isBlockedPx(map, s.x, s.y)) errors.push(`${roomId}: siège de ${t.tableId} (side ${s.side}) sur une case bloquée`);
      }
    }

    // portes : cible existe + spawn cible existe
    for (const d of map.doors) {
      const target = maps.get(d.targetRoom);
      if (!target) {
        errors.push(`${roomId}: porte "${d.doorId}" -> salle inconnue "${d.targetRoom}"`);
      } else if (!target.spawns.some((s) => s.spawnId === d.targetSpawn)) {
        errors.push(`${roomId}: porte "${d.doorId}" -> spawn "${d.targetSpawn}" introuvable dans ${d.targetRoom}`);
      }
    }

    // tables : sièges (2, ou 1 pour bot) + écran + id unique
    for (const t of map.tables) {
      if (!t.tableId) errors.push(`${roomId}: table sans tableId`);
      if (allTableIds.has(t.tableId)) errors.push(`${roomId}: tableId "${t.tableId}" en double dans le monde`);
      allTableIds.add(t.tableId);
      const wantSeats = t.kind === 'bot' ? 1 : 2;
      if (t.seats.length !== wantSeats) {
        errors.push(`${roomId}: table ${t.tableId} a ${t.seats.length} siège(s), ${wantSeats} attendu(s) (kind=${t.kind})`);
      }
      if (!t.screen) errors.push(`${roomId}: table ${t.tableId} sans table_screen`);
    }
  }

  // hall doit avoir un spawn "default"
  const hall = maps.get('hall');
  if (hall && !hall.spawns.some((s) => s.spawnId === 'default')) {
    errors.push('hall: aucun spawn avec spawnId="default"');
  }

  return errors;
}
