import { FIGHTER_SHEET_CONFIG } from '../data/fighterSheets';
import { FighterId } from '../types/game';

/**
 * Chargeur officiel de la trame graphique fournie par l'utilisateur :
 * - Portraits haute fidélité des 12 combattants depuis la grille SELECT YOUR FIGHTER
 * - Frames animées détourées (flood-fill fond bleu-gris) depuis les spritesheets
 *   de tous les combattants (config générée dans src/data/fighterSheets.ts)
 */

export const ROSTER_SHEET_URL = '/assets/aistudio/Gemini_Generated_Image_xunx7oxunx7oxunx_21840adc.jpeg';
export const LINUS_SHEET_URL = '/assets/aistudio/Gemini_Generated_Image_7c9gmt7c9gmt7c9g_d2237abd.jpeg';
export const TUX_SHEET_URL = '/assets/aistudio/Gemini_Generated_Image_lue2velue2velue2_a75e5213.jpeg';

export type SheetAnimKey = 'idle' | 'jab' | 'attack' | 'shield' | 'hit' | 'ko' | 'victory';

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

// Normalized cell regions [x, y, w, h] for Linus Fighting Spritesheet
const LINUS_CELLS: Record<SheetAnimKey, [number, number, number, number][]> = {
  idle: [
    [0.04, 0.112, 0.15, 0.082],
    [0.23, 0.112, 0.15, 0.082],
    [0.42, 0.112, 0.15, 0.082],
    [0.61, 0.112, 0.15, 0.082],
  ],
  jab: [
    [0.04, 0.445, 0.15, 0.082],
    [0.23, 0.445, 0.15, 0.082],
    [0.61, 0.445, 0.15, 0.082],
  ],
  attack: [
    [0.04, 0.565, 0.145, 0.155],
    [0.19, 0.565, 0.155, 0.155],
    [0.52, 0.565, 0.145, 0.155],
    [0.68, 0.565, 0.145, 0.155],
  ],
  shield: [
    [0.43, 0.335, 0.15, 0.082],
    [0.62, 0.335, 0.15, 0.082],
  ],
  hit: [
    [0.04, 0.768, 0.15, 0.095],
    [0.23, 0.768, 0.15, 0.095],
  ],
  ko: [[0.81, 0.768, 0.15, 0.095]],
  victory: [
    [0.19, 0.892, 0.14, 0.095],
    [0.35, 0.892, 0.14, 0.095],
  ],
};

// Normalized cell regions [x, y, w, h] for Tux Fighting Spritesheet (40 frames)
const TUX_CELLS: Record<SheetAnimKey, [number, number, number, number][]> = {
  idle: [
    [0.02, 0.115, 0.13, 0.082],
    [0.19, 0.115, 0.13, 0.082],
    [0.36, 0.115, 0.13, 0.082],
    [0.53, 0.115, 0.13, 0.082],
  ],
  jab: [
    [0.02, 0.445, 0.13, 0.082],
    [0.19, 0.445, 0.13, 0.082],
    [0.68, 0.445, 0.13, 0.082],
  ],
  attack: [
    [0.19, 0.565, 0.14, 0.088],
    [0.36, 0.565, 0.14, 0.088],
    [0.53, 0.565, 0.14, 0.088],
    [0.69, 0.565, 0.15, 0.088],
  ],
  shield: [
    [0.36, 0.335, 0.13, 0.082],
    [0.53, 0.335, 0.13, 0.082],
  ],
  hit: [
    [0.02, 0.785, 0.13, 0.082],
    [0.19, 0.785, 0.13, 0.082],
  ],
  ko: [[0.69, 0.785, 0.13, 0.082]],
  victory: [
    [0.36, 0.902, 0.13, 0.084],
    [0.53, 0.902, 0.13, 0.084],
    [0.69, 0.902, 0.13, 0.084],
  ],
};

let rosterImg: HTMLImageElement | null = null;
let rosterLoaded = false;

const processedFrames: Partial<Record<FighterId, Record<SheetAnimKey, HTMLCanvasElement[]>>> = {};
let initStarted = false;

/**
 * Flood-fill corner chroma removal so blue-slate spritesheet backgrounds become crisp transparent pixels!
 */
function extractTransparentCell(
  img: HTMLImageElement,
  nx: number,
  ny: number,
  nw: number,
  nh: number
): HTMLCanvasElement {
  const sx = Math.round(nx * img.naturalWidth);
  const sy = Math.round(ny * img.naturalHeight);
  const sw = Math.max(16, Math.round(nw * img.naturalWidth));
  const sh = Math.max(16, Math.round(nh * img.naturalHeight));

  const outW = 96;
  const outH = 96;
  const c = document.createElement('canvas');
  c.width = outW;
  c.height = outH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return c;

  ctx.imageSmoothingEnabled = false;
  // Preserve aspect ratio centered at bottom
  const scale = Math.min(outW / sw, outH / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  const dx = Math.round((outW - dw) / 2);
  const dy = outH - dh;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);

  const imgData = ctx.getImageData(0, 0, outW, outH);
  const d = imgData.data;

  // Sample average blue-slate cell background from corners inside drawn region
  const sampleIdx = ((dy + 3) * outW + (dx + 3)) * 4;
  const bgR = d[sampleIdx];
  const bgG = d[sampleIdx + 1];
  const bgB = d[sampleIdx + 2];

  const isBgLike = (idx: number) => {
    const a = d[idx + 3];
    if (a < 20) return true;
    const r = d[idx];
    const g = d[idx + 1];
    const b = d[idx + 2];
    const dist = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
    // Match steel-blue spritesheet cell background + subtle grid lines
    const isSlateBlue = b > r + 10 && g > r + 4 && r < 115 && g < 135 && b < 165;
    return dist < 56 || isSlateBlue;
  };

  // BFS flood fill from all border pixels so interior blue/cyan clothing is preserved!
  const visited = new Uint8Array(outW * outH);
  const queue = new Int32Array(outW * outH);
  let head = 0;
  let tail = 0;

  const enqueue = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= outW || y >= outH) return;
    const p = y * outW + x;
    if (visited[p]) return;
    if (!isBgLike(p * 4)) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < outW; x++) {
    enqueue(x, 0);
    enqueue(x, outH - 1);
    enqueue(x, dy + 2);
  }
  for (let y = 0; y < outH; y++) {
    enqueue(0, y);
    enqueue(outW - 1, y);
    enqueue(dx + 2, y);
    enqueue(dx + dw - 3, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const idx = p * 4;
    d[idx + 3] = 0;
    const x = p % outW;
    const y = (p - x) / outW;
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  // Strip stray top-left cell numbers ("01", "02") if any tiny pixels remain in top corner
  for (let y = 0; y < 14; y++) {
    for (let x = 0; x < 18; x++) {
      d[(y * outW + x) * 4 + 3] = 0;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return c;
}

function loadSheetFor(
  fighterId: FighterId,
  url: string,
  cellMap: Record<SheetAnimKey, [number, number, number, number][]>
) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const map = {} as Record<SheetAnimKey, HTMLCanvasElement[]>;
    (Object.keys(cellMap) as SheetAnimKey[]).forEach((key) => {
      map[key] = cellMap[key].map(([nx, ny, nw, nh]) =>
        extractTransparentCell(img, nx, ny, nw, nh)
      );
    });
    processedFrames[fighterId] = map;
  };
  img.src = url;
}

export function initAttachedSpritesheets() {
  if (initStarted || typeof window === 'undefined') return;
  initStarted = true;

  // Load 12-fighter roster portraits
  rosterImg = new Image();
  rosterImg.crossOrigin = 'anonymous';
  rosterImg.onload = () => {
    rosterLoaded = true;
  };
  rosterImg.src = ROSTER_SHEET_URL;

  // Load & process Linus and Tux spritesheets
  loadSheetFor('linus', LINUS_SHEET_URL, LINUS_CELLS);
  loadSheetFor('tux', TUX_SHEET_URL, TUX_CELLS);

  // Spritesheets des 10 autres combattants (découpage auto détecté, voir tools/)
  for (const [fid, cfg] of Object.entries(FIGHTER_SHEET_CONFIG)) {
    loadSheetFor(
      fid as FighterId,
      cfg.url,
      cfg.cells as Record<SheetAnimKey, [number, number, number, number][]>
    );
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
