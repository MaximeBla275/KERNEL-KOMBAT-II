import { readFloorFootprint, touchesFloorObject, WORLD_PLAYER_RADIUS } from './floorCollision.ts';
// Parseur .tmj (Tiled JSON) côté client — module PUR (pas de fs/DOM) :
// le JSON est fetché par l'appelant, seul le parsing/validation est ici.
import { z } from 'zod';

const TmjProperty = z.object({ name: z.string(), type: z.string(), value: z.unknown() });
const TmjObject = z.object({
  id: z.number(),
  type: z.string().default(''),
  x: z.number(),
  y: z.number(),
  width: z.number().default(0),
  height: z.number().default(0),
  properties: z.array(TmjProperty).default([]),
});
const TmjLayer = z.object({
  type: z.string(),
  name: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
  data: z.array(z.number()).optional(),
  objects: z.array(TmjObject).optional(),
});
const TmjTilesetRef = z.object({
  firstgid: z.number(),
  source: z.string().optional(),
});

export const ClientTileLayer = z.strictObject({
  name: z.string(),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  data: z.array(z.number()),
});
export const ClientObject = z.strictObject({
  type: z.string(),
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  properties: z.record(z.string(), z.unknown()),
});
export const ClientMap = z.strictObject({
  roomId: z.string(),
  displayName: z.string(),
  music: z.string(),
  width: z.number().int().min(1),
  height: z.number().int().min(1),
  tileW: z.number().int().min(1),
  tileH: z.number().int().min(1),
  layers: z.array(ClientTileLayer),
  objects: z.array(ClientObject),
  furniture: z.array(z.strictObject({ left: z.number(), top: z.number(), right: z.number(), bottom: z.number() })).optional(),
  tilesetSources: z.array(z.strictObject({ firstgid: z.number(), source: z.string() })),
});
export type ClientMap = z.infer<typeof ClientMap>;
export type ClientTileLayer = z.infer<typeof ClientTileLayer>;
export type ClientObject = z.infer<typeof ClientObject>;

/** Parse et valide un .tmj. Lance une Error claire si invalide. */
export function parseTmj(json: unknown): ClientMap {
  const raw = z
    .object({
      width: z.number().int().min(1),
      height: z.number().int().min(1),
      tilewidth: z.number().int().min(1),
      tileheight: z.number().int().min(1),
      properties: z.array(TmjProperty).default([]),
      tilesets: z.array(TmjTilesetRef).default([]),
      layers: z.array(TmjLayer).default([]),
    })
    .safeParse(json);
  if (!raw.success) throw new Error('Carte .tmj invalide: ' + raw.error.issues[0]?.message);
  const m = raw.data;
  const props: Record<string, unknown> = {};
  for (const p of m.properties) props[p.name] = p.value;
  const roomId = String(props.roomId ?? '');
  if (!roomId) throw new Error('Carte .tmj sans propriété roomId');

  const layers: ClientMap['layers'] = [];
  const objects: ClientMap['objects'] = [];
  for (const l of m.layers) {
    if (l.type === 'tilelayer') {
      if (!l.data || !l.width || !l.height) throw new Error(`Calque tuiles "${l.name}" incomplet`);
      if (l.data.length !== l.width * l.height) throw new Error(`Calque "${l.name}": data.length != width*height`);
      layers.push({ name: l.name, width: l.width, height: l.height, data: l.data });
    } else if (l.type === 'objectgroup' && l.name === 'objects') {
      for (const o of l.objects ?? []) {
        const op: Record<string, unknown> = {};
        for (const p of o.properties ?? []) op[p.name] = p.value;
        objects.push({ type: o.type, x: o.x, y: o.y, width: o.width, height: o.height, properties: op });
      }
    }
  }
  const tilesetSources = m.tilesets
    .filter((t) => t.source)
    .map((t) => ({ firstgid: t.firstgid, source: t.source as string }));
  return {
    roomId,
    displayName: String(props.displayName ?? roomId),
    music: String(props.music ?? roomId),
    width: m.width,
    height: m.height,
    tileW: m.tilewidth,
    tileH: m.tileheight,
    layers,
    objects,
    ...(props.furnitureCollision === 'precise' ? { furniture: objects.flatMap(o => {
      const footprint = readFloorFootprint(o.type, o.x, o.y, o.properties);
      return footprint ? [footprint] : [];
    }) } : {}),
    tilesetSources,
  };
}

/** Parse un .tsj (tileset Tiled) : image + grille de tuiles. */
export function parseTsj(json: unknown): { image: string; imagewidth: number; imageheight: number; tilewidth: number; tileheight: number; columns: number; collides: number[] } {
  const r = z
    .object({
      image: z.string().min(1),
      imagewidth: z.number().int().min(1),
      imageheight: z.number().int().min(1),
      tilewidth: z.number().int().min(1),
      tileheight: z.number().int().min(1),
      columns: z.number().int().min(1),
      tiles: z.array(z.object({ id: z.number(), properties: z.array(TmjProperty).optional() })).default([]),
    })
    .safeParse(json);
  if (!r.success) throw new Error('Tileset .tsj invalide: ' + r.error.issues[0]?.message);
  const { tiles, ...rest } = r.data;
  return { ...rest, collides: tiles.filter(t => t.properties?.some(p => p.name === 'collides' && p.value === true)).map(t => t.id) };
}

/** Même empreinte du joueur que le serveur ; le calque collision reste invisible. */
export function clientWalkable(map: ClientMap, collision: Uint8Array, x: number, y: number): boolean {
  const radius = WORLD_PLAYER_RADIUS;
  if (touchesFloorObject(map.furniture, Math.round(x), Math.round(y), radius)) return false;
  return [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]].every(([dx, dy]) => {
    const tx = Math.floor((Math.round(x) + dx) / map.tileW);
    const ty = Math.floor((Math.round(y) + dy) / map.tileH);
    return tx >= 0 && ty >= 0 && tx < map.width && ty < map.height && collision[ty * map.width + tx] === 0;
  });
}

export function clientCollision(map: ClientMap, collides: number[]): Uint8Array {
  const blocked = new Uint8Array(map.width * map.height);
  const gids = new Set(collides.map(id => id + (map.tilesetSources[0]?.firstgid ?? 1)));
  for (const layer of map.layers) {
    for (let i = 0; i < layer.data.length; i++) {
      if (layer.name === 'collision' ? layer.data[i] !== 0 : gids.has(layer.data[i])) blocked[i] = 1;
    }
  }
  return blocked;
}

/** gid -> coordonnées dans l'image du tileset (0 si gid hors tileset). */
export function tileSrcRect(tsj: { imagewidth: number; tilewidth: number; tileheight: number; columns: number }, firstgid: number, gid: number): { sx: number; sy: number; sw: number; sh: number } | null {
  const local = gid - firstgid;
  if (local < 0) return null;
  const col = local % tsj.columns;
  const row = Math.floor(local / tsj.columns);
  return { sx: col * tsj.tilewidth, sy: row * tsj.tileheight, sw: tsj.tilewidth, sh: tsj.tileheight };
}
