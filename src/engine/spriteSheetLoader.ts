import { FIGHTER_SPRITE_CONFIG } from '../data/fighterSprites';
import { FighterId } from '../types/game';
import { loadSpriteSheet } from './spriteManifestLoader.ts';
import { tagFrames, type SpriteManifest } from '../shared/spritesManifest.ts';

/**
 * Chargeur des dessins fournis (trame graphique "16-bit arcade") :
 * - Portraits des 12 combattants découpés depuis la grille SELECT YOUR FIGHTER
 *   (ROSTER_SHEET_URL, boxes ROSTER_PORTRAIT_BOXES ci-dessous)
 * - Sprites d'arène pré-découpés dans des atlas PNG par personnage
 *   (public/assets/sprites/<fighter>.png, 96px par frame, une rangée de
 *   96px par pose) générés hors ligne par tools/bake_fighter_sprites.py
 *   à partir des planches originales — aucun traitement d'image au runtime.
 */

export const ROSTER_SHEET_URL = '/assets/aistudio/Gemini_Generated_Image_xunx7oxunx7oxunx_21840adc.jpeg';

export type SheetAnimKey = 'idle' | 'jab' | 'attack' | 'shield' | 'hit' | 'ko' | 'victory';

export const SPRITE_FRAME = 96;

// Normalized crop boxes [x, y, w, h] on the 16:9 Select Screen for all 12 fighter portraits (4 cols x 3 rows)
const ROSTER_PORTRAIT_BOXES: Record<FighterId, [number, number, number, number]> = {
  linus: [0.278, 0.222, 0.102, 0.178],
  tux: [0.391, 0.222, 0.102, 0.178],
  stallman: [0.506, 0.222, 0.102, 0.178],
  redhat: [0.620, 0.222, 0.102, 0.178],
  arch: [0.278, 0.468, 0.102, 0.178],
  debian: [0.391, 0.468, 0.102, 0.178],
  ballmer: [0.506, 0.468, 0.102, 0.178],
  clippy: [0.620, 0.468, 0.102, 0.178],
  bsod: [0.278, 0.718, 0.102, 0.178],
  explorer: [0.391, 0.718, 0.102, 0.178],
  cortana: [0.506, 0.718, 0.102, 0.178],
  gates: [0.620, 0.718, 0.102, 0.178],
};

let rosterImg: HTMLImageElement | null = null;
let rosterLoaded = false;

const processedFrames: Partial<Record<FighterId, Record<SheetAnimKey, HTMLCanvasElement[]>>> = {};
let initStarted = false;

/**
 * Découpe les frames d'un atlas baké (tools/bake_fighter_sprites.py) en
 * canvases individuels, mis en cache dans processedFrames.
 */
function loadAtlasFor(fighterId: FighterId, url: string, frames: Record<string, [number, number, number, number][]>) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const map = {} as Record<SheetAnimKey, HTMLCanvasElement[]>;
    (Object.keys(frames) as SheetAnimKey[]).forEach((key) => {
      map[key] = frames[key].map(([fx, fy, fw, fh]) => {
        const c = document.createElement('canvas');
        c.width = SPRITE_FRAME;
        c.height = SPRITE_FRAME;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(img, fx, fy, fw, fh, 0, 0, SPRITE_FRAME, SPRITE_FRAME);
        }
        return c;
      });
    });
    processedFrames[fighterId] = map;
  };
  img.src = url;
}

// H2 pilote : atlas 128 px pilotés par manifeste (tools/build_fighter_atlas.py), un perso à la fois.
// L'atlas 96 px (FIGHTER_SPRITE_CONFIG) reste le secours si le manifeste n'est pas chargé.
export const FIGHTER_MANIFEST_SHEET: Partial<Record<FighterId, string>> = {
  tux: 'tux_mage',
  clippy: 'clippy_atlas',
  linus: 'linus_atlas',
  stallman: 'stallman_atlas',
  redhat: 'redhat_atlas',
  arch: 'arch_atlas',
  debian: 'debian_atlas',
  ballmer: 'ballmer_atlas',
  bsod: 'bsod_atlas',
  explorer: 'explorer_atlas',
  cortana: 'cortana_atlas',
  gates: 'gates_atlas',
};

const manifestSheets = new Map<FighterId, { manifest: SpriteManifest; image: HTMLImageElement }>();

/** Frame d'animation d'un atlas manifeste (128 px) pour un combattant, ou null si absent. */
export function getManifestAnimFrame(
  fighterId: FighterId,
  anim: SheetAnimKey,
  time: number
): { sheet: { manifest: SpriteManifest; image: HTMLImageElement }; i: number } | null {
  const sheet = manifestSheets.get(fighterId);
  if (!sheet) return null;
  const frames = tagFrames(sheet.manifest, anim);
  if (frames.length === 0) return null;
  const fps = anim === 'attack' || anim === 'jab' ? 10 : 6;
  let idx = Math.floor((Number.isFinite(time) ? time : 0) * fps) % frames.length;
  if (idx < 0) idx = 0; // time négatif ou NaN (première frame) -> frame 0
  return { sheet, i: frames[idx].i };
}

export function initAttachedSpritesheets() {
  if (initStarted || typeof window === 'undefined') return;
  initStarted = true;

  // Atlas manifestes (H2) : chargement async, le 96 px reste dispo en attendant.
  for (const [fid, sheetName] of Object.entries(FIGHTER_MANIFEST_SHEET)) {
    loadSpriteSheet(sheetName)
      .then((s) => manifestSheets.set(fid as FighterId, s))
      .catch(() => {});
  }

  // Grille SELECT YOUR FIGHTER : portraits des 12 combattants
  rosterImg = new Image();
  rosterImg.crossOrigin = 'anonymous';
  rosterImg.onload = () => {
    rosterLoaded = true;
  };
  rosterImg.src = ROSTER_SHEET_URL;

  // Atlas de sprites d'arène pour tous les combattants (config générée)
  for (const [fid, cfg] of Object.entries(FIGHTER_SPRITE_CONFIG)) {
    loadAtlasFor(fid as FighterId, cfg.url, cfg.frames);
  }
}

export function getSpriteSheetFrame(
  fighterId: FighterId,
  anim: SheetAnimKey,
  time: number
): HTMLCanvasElement | null {
  const set = processedFrames[fighterId];
  if (!set) return null;
  const frames = set[anim];
  if (!frames || frames.length === 0) return null;
  const fps = anim === 'attack' || anim === 'jab' ? 10 : 6;
  const idx = Math.floor(time * fps) % frames.length;
  return frames[idx];
}

export function drawRosterPortraitFromSheet(
  ctx: CanvasRenderingContext2D,
  fighterId: FighterId,
  size: number
): boolean {
  if (!rosterLoaded || !rosterImg) return false;
  const box = ROSTER_PORTRAIT_BOXES[fighterId];
  if (!box) return false;
  const [nx, ny, nw, nh] = box;
  const sx = Math.round(nx * rosterImg.naturalWidth);
  const sy = Math.round(ny * rosterImg.naturalHeight);
  const sw = Math.round(nw * rosterImg.naturalWidth);
  const sh = Math.round(nh * rosterImg.naturalHeight);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(rosterImg, sx, sy, sw, sh, 0, 0, size, size);
  return true;
}
