import {
  AssistSpriteVfx,
  CommandDomain,
  FighterCombatState,
  FighterId,
  FloatingTextVfx,
  ParticleVfx,
  ProjectileVfx,
  StageId,
} from '../types/game';
import { STAGE_IMAGES } from '../data/screens';
import { getManifestAnimFrame, getSpriteSheetFrame, initAttachedSpritesheets, SheetAnimKey } from './spriteSheetLoader';
import { drawSpriteFrame, loadSpriteSheet } from './spriteManifestLoader.ts';
import { tagFrames, type SpriteManifest } from '../shared/spritesManifest.ts';

// --- Lot VFX 16/12 : UN effet image par événement de combat (visuel uniquement) ---
// attaque/jab -> vfx_flammes/poing_feu au poing de l'attaquant ; impact (pose hit) ->
// vfx_combat/explosion sur le touché ; victoire (banner) -> vfx_combat/anneau_etoiles.
// Aucun changement de règles : on ne fait que dessiner par-dessus la scène existante.
interface ActiveVfx {
  sheet: string;
  tag: string;
  x: number;
  y: number;
  start: number;
  dur: number;
  size: number;
}
const activeVfx: ActiveVfx[] = [];
const lastPose = new WeakMap<object, string>();
const lastBanner: { v: string | null } = { v: null };
const vfxSheets: Record<string, { manifest: SpriteManifest; image: HTMLImageElement } | null | undefined> = {};
let vfxPreloadStarted = false;

function preloadVfxSheets(): void {
  if (vfxPreloadStarted) return;
  vfxPreloadStarted = true;
  for (const n of ['vfx_flammes', 'vfx_combat']) {
    loadSpriteSheet(n)
      .then((s) => { vfxSheets[n] = s; })
      .catch(() => { vfxSheets[n] = null; });
  }
}

function pushVfx(v: ActiveVfx): void {
  activeVfx.push(v);
  if (activeVfx.length > 8) activeVfx.shift();
}

function updateCombatEventVfx(scene: RenderSceneState, nowMs: number): void {
  preloadVfxSheets();
  for (const f of [scene.p1, scene.p2]) {
    const prev = lastPose.get(f);
    if (prev !== f.pose) {
      if (f.pose === 'jab' || f.pose.startsWith('attack')) {
        pushVfx({ sheet: 'vfx_flammes', tag: 'poing_feu', x: f.x + f.facing * 26, y: GROUND_Y - 58, start: nowMs, dur: 420, size: 60 });
      } else if (f.pose === 'hit') {
        pushVfx({ sheet: 'vfx_combat', tag: 'explosion', x: f.x, y: GROUND_Y - 46, start: nowMs, dur: 520, size: 76 });
      }
      if (f.pose === 'victory') {
        pushVfx({ sheet: 'vfx_combat', tag: 'anneau_etoiles', x: f.x, y: GROUND_Y - 70, start: nowMs, dur: 900, size: 110 });
      }
      lastPose.set(f, f.pose);
    }
  }
  if (scene.bannerText !== lastBanner.v) {
    if (scene.bannerText && /WIN|VICTOIRE/i.test(scene.bannerText)) {
      pushVfx({ sheet: 'vfx_combat', tag: 'anneau_etoiles', x: CANVAS_W / 2, y: 92, start: nowMs, dur: 900, size: 110 });
    }
    lastBanner.v = scene.bannerText;
  }
}

function drawCombatEventVfx(ctx: CanvasRenderingContext2D, nowMs: number): void {
  for (let i = activeVfx.length - 1; i >= 0; i--) {
    const v = activeVfx[i];
    const t = nowMs - v.start;
    if (t > v.dur) {
      activeVfx.splice(i, 1);
      continue;
    }
    const sheet = vfxSheets[v.sheet];
    if (!sheet) continue;
    const frames = tagFrames(sheet.manifest, v.tag);
    if (frames.length === 0) continue;
    const f = frames[Math.floor((t / 70) % frames.length)];
    drawSpriteFrame(ctx, sheet, f.i, Math.round(v.x - v.size / 2), Math.round(v.y - v.size / 2), v.size, v.size);
  }
}

export const CANVAS_W = 480;
export const CANVAS_H = 240;
export const GROUND_Y = 206;

/* Fonds de scène issus des dessins (public/assets/stages/*.jpg), chargés à
   la volée ; tant que l'image n'est pas prête, on retombe sur le rendu
   procédural historique. */
const stageImageCache: Partial<Record<StageId, HTMLImageElement | null>> = {};

function getStageImage(stageId: StageId): HTMLImageElement | null {
  if (typeof window === 'undefined') return null;
  const cached = stageImageCache[stageId];
  if (cached !== undefined) {
    return cached && cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.src = STAGE_IMAGES[stageId];
  stageImageCache[stageId] = img;
  return null;
}

function drawStageImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  camX: number
) {
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;
  const scale = Math.max(CANVAS_W / iw, CANVAS_H / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  // parallaxe légère, clampée dans la zone de dépassement
  const baseX = (CANVAS_W - dw) / 2;
  const dx = Math.max(CANVAS_W - dw, Math.min(0, baseX - camX * 0.15));
  const dy = (CANVAS_H - dh) / 2;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, dx, dy, dw, dh);
  // voile sombre en bas pour détacher les sprites du décor
  const grad = ctx.createLinearGradient(0, GROUND_Y - 60, 0, CANVAS_H);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, GROUND_Y - 60, CANVAS_W, CANVAS_H - (GROUND_Y - 60));
}

export interface RenderSceneState {
  stageId: StageId;
  time: number;
  camX: number; // dynamic camera parallax offset (-36..+36)
  p1: FighterCombatState;
  p2: FighterCombatState;
  opponentSkin?: CreatureSkin;
  assists: AssistSpriteVfx[];
  isBonusRack: boolean;
  rackHp: number;
  rackMaxHp: number;
  rackHitFlash: number;
  rackShake: number;
  /** Habillage du rack bonus ; Windows par défaut. */
  rackTheme?: 'windows' | 'linux';
  projectiles: ProjectileVfx[];
  particles: ParticleVfx[];
  floatingTexts: FloatingTextVfx[];
  screenShake: number;
  superFlashTimer: number;
  superFlashOwner: 'p1' | 'p2' | null;
  superFlashLabel: string;
  crowdCheerTimer: number;
  bannerText: string | null;
  bannerSubtext?: string | null;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawOutlinedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  outline = '#090b12'
) {
  px(ctx, x - 1, y - 1, w + 2, h + 2, outline);
  px(ctx, x, y, w, h, fill);
}

/* ============================================================================
   ANIMATED SPECTATOR CROWD HELPER (PARALLAX LAYER 2)
   ============================================================================ */

interface SpectatorSpec {
  x: number;
  shirt: string;
  hair: string;
  skin: string;
  phase: number;
  prop?: 'mug' | 'laptop' | 'banner' | 'hood';
}

function drawCrowdSpectator(
  ctx: CanvasRenderingContext2D,
  sp: SpectatorSpec,
  baseY: number,
  time: number,
  cheering: boolean
) {
  const jump = cheering
    ? Math.round(Math.abs(Math.sin(time * 18 + sp.phase)) * 7)
    : Math.round(Math.sin(time * 3.4 + sp.phase) * 1.6);
  const sway = Math.round(Math.sin(time * 2.2 + sp.phase) * 1.2);
  const x = sp.x + sway;
  const y = baseY - jump;

  // Head
  px(ctx, x, y - 20, 10, 10, sp.skin);
  if (sp.prop === 'hood') {
    px(ctx, x - 2, y - 23, 14, 7, sp.shirt);
    px(ctx, x - 2, y - 18, 2, 8, sp.shirt);
    px(ctx, x + 10, y - 18, 2, 8, sp.shirt);
  } else {
    px(ctx, x - 1, y - 22, 12, 4, sp.hair);
    // Headset
    px(ctx, x - 2, y - 17, 2, 5, '#0f172a');
    px(ctx, x + 10, y - 17, 2, 5, '#0f172a');
  }
  // Eyes & excited mouth when cheering
  px(ctx, x + 2, y - 15, 2, 2, '#0f172a');
  px(ctx, x + 6, y - 15, 2, 2, '#0f172a');
  if (cheering) {
    px(ctx, x + 3, y - 12, 4, 2, '#7f1d1d');
  }
  // Torso
  px(ctx, x - 2, y - 10, 14, 15, sp.shirt);

  // Arms
  if (cheering) {
    px(ctx, x - 6, y - 19, 4, 11, sp.shirt);
    px(ctx, x - 6, y - 22, 4, 3, sp.skin);
    px(ctx, x + 12, y - 19, 4, 11, sp.shirt);
    px(ctx, x + 12, y - 22, 4, 3, sp.skin);
    if (sp.prop === 'banner') {
      px(ctx, x - 10, y - 30, 30, 8, '#facc15');
      px(ctx, x - 8, y - 28, 26, 4, '#0f172a');
      px(ctx, x - 6, y - 27, 22, 2, '#4ade80');
    } else if (sp.prop === 'mug') {
      px(ctx, x + 12, y - 27, 5, 5, '#f8fafc');
    }
  } else {
    const armWave = Math.round(Math.sin(time * 4 + sp.phase) * 2);
    px(ctx, x - 5, y - 8 + armWave, 3, 9, sp.shirt);
    px(ctx, x + 12, y - 8 - armWave, 3, 9, sp.shirt);
    if (sp.prop === 'laptop') {
      px(ctx, x + 1, y - 6, 8, 5, '#94a3b8');
      px(ctx, x + 2, y - 5, 6, 3, '#38bdf8');
    }
  }
}

/* ============================================================================
   4 MULTI-LAYER PARALLAX STAGES (0.15x FAR / 0.45x MID / 0.72x CROWD / 1.0x FLOOR)
   ============================================================================ */

export function drawStageBackground(
  ctx: CanvasRenderingContext2D,
  stageId: StageId,
  time: number,
  camX: number,
  crowdCheerTimer: number
) {
  const stageImg = getStageImage(stageId);
  if (stageImg) {
    drawStageImageCover(ctx, stageImg, camX);
    return;
  }
  if (stageId === 'redmond_cathedral') {
    drawRedmondCathedralStage(ctx, time, camX, crowdCheerTimer);
  } else if (stageId === 'openspace') {
    drawOpenSpaceStage(ctx, time, camX, crowdCheerTimer);
  } else if (stageId === 'datacenter') {
    drawDatacenterStage(ctx, time, camX, crowdCheerTimer);
  } else {
    drawWindowsRackStage(ctx, time, camX, crowdCheerTimer);
  }
}

function drawRedmondCathedralStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  camX: number,
  crowdCheerTimer: number
) {
  const cheering = crowdCheerTimer > 0;

  // LAYER 0 (Far 0.15x): Gothic Vaulted Cathedral Backdrop & Stained Glass Tux Windows
  px(ctx, 0, 0, CANVAS_W, 178, '#141326');
  ctx.save();
  ctx.translate(Math.round(-camX * 0.15), 0);

  // Vaulted stone arches
  for (let ax = -40; ax < CANVAS_W + 60; ax += 96) {
    px(ctx, ax, 0, 14, 174, '#1f1d38');
    px(ctx, ax + 14, 0, 4, 174, '#2c294f');
    px(ctx, ax + 14, 10, 78, 12, '#1a1830');
  }

  // Central Sacred Tux Stained-Glass Window
  const drawStainedWindow = (wx: number, wy: number, ww: number, wh: number, hasTux: boolean) => {
    drawOutlinedRect(ctx, wx, wy, ww, wh, '#0f172a', '#312e81');
    const colors = ['#7c3aed', '#2563eb', '#0ea5e9', '#eab308', '#ec4899'];
    for (let gy = 0; gy < wh - 4; gy += 8) {
      for (let gx = 0; gx < ww - 4; gx += 8) {
        const c = colors[(Math.floor(gx / 8) + Math.floor(gy / 8)) % colors.length];
        px(ctx, wx + 2 + gx, wy + 2 + gy, 6, 6, c);
      }
    }
    if (hasTux) {
      const cx = wx + ww / 2;
      const cy = wy + wh / 2 + 4;
      // Glowing halo + Tux pixel emblem in stained glass
      px(ctx, cx - 10, cy - 16, 20, 32, '#fef08a');
      px(ctx, cx - 7, cy - 11, 14, 22, '#0f172a');
      px(ctx, cx - 5, cy - 3, 10, 12, '#f8fafc'); // white belly
      px(ctx, cx - 3, cy - 7, 6, 3, '#f97316'); // beak
      px(ctx, cx - 6, cy + 9, 4, 3, '#f97316');
      px(ctx, cx + 2, cy + 9, 4, 3, '#f97316');
    }
    // Subtle divine glow shaft
    ctx.fillStyle = 'rgba(250, 204, 21, 0.05)';
    ctx.fillRect(wx - 8, wy + wh, ww + 16, 75);
  };

  drawStainedWindow(202, 22, 76, 98, true);
  drawStainedWindow(76, 36, 48, 76, true);
  drawStainedWindow(356, 36, 48, 76, true);
  ctx.restore();

  // LAYER 1 (Midground 0.45x): Server Rack Pillars, Purple Tux Banners, Candles & BSOD Desk
  ctx.save();
  ctx.translate(Math.round(-camX * 0.45), 0);

  // Purple & Gold Hanging Tux Banners
  [168, 294].forEach((bx) => {
    drawOutlinedRect(ctx, bx, 38, 18, 62, '#581c87', '#facc15');
    px(ctx, bx + 4, 46, 10, 14, '#facc15');
    px(ctx, bx + 6, 49, 6, 8, '#0f172a');
    px(ctx, bx + 4, 88, 10, 6, '#eab308');
  });

  // Left & Right Gothic Server Racks
  [-12, 26, 412, 450].forEach((rx, idx) => {
    drawOutlinedRect(ctx, rx, 66, 34, 108, '#111827', '#020617');
    for (let u = 0; u < 8; u++) {
      const uy = 72 + u * 12;
      px(ctx, rx + 4, uy, 26, 8, '#1e293b');
      const blink = Math.sin(time * 10 + idx * 3 + u * 2) > 0;
      px(ctx, rx + 22, uy + 2, 2, 2, blink ? '#22c55e' : '#14532d');
      px(ctx, rx + 26, uy + 2, 2, 2, u % 2 === 0 ? '#38bdf8' : '#f59e0b');
    }
  });

  // Flickering Candles
  [66, 152, 326].forEach((cx, idx) => {
    px(ctx, cx, 102, 4, 12, '#fef3c7');
    const fh = 4 + (Math.floor(time * 14 + idx) % 3);
    px(ctx, cx + 1, 102 - fh, 2, fh, '#fb923c');
    px(ctx, cx + 1, 103 - fh, 2, 2, '#fef08a');
  });

  // Retro CRT PC Desk with BSOD on right side (direct homage to screenshot 2!)
  drawOutlinedRect(ctx, 354, 134, 52, 34, '#78350f', '#090b12');
  drawOutlinedRect(ctx, 366, 114, 28, 20, '#cbd5e1', '#1e293b');
  px(ctx, 369, 117, 22, 14, Math.sin(time * 10) > -0.6 ? '#1d4ed8' : '#1e40af');
  px(ctx, 372, 120, 14, 2, '#ffffff');
  px(ctx, 372, 124, 10, 2, '#93c5fd');
  ctx.restore();

  // LAYER 2 (Crowd 0.72x): Animated Linux Monks & Sysadmin Spectators behind Gothic Pews!
  ctx.save();
  ctx.translate(Math.round(-camX * 0.72), 0);
  const cathedralCrowd: SpectatorSpec[] = [
    { x: 108, shirt: '#6b21a8', hair: '#78350f', skin: '#f5c7a3', phase: 0.2, prop: 'hood' },
    { x: 148, shirt: '#1d4ed8', hair: '#0f172a', skin: '#d49a73', phase: 1.5, prop: 'banner' },
    { x: 224, shirt: '#15803d', hair: '#451a03', skin: '#f5c7a3', phase: 2.8, prop: 'laptop' },
    { x: 266, shirt: '#7e22ce', hair: '#1e1b4b', skin: '#f5c7a3', phase: 3.9, prop: 'hood' },
    { x: 312, shirt: '#b91c1c', hair: '#0f172a', skin: '#8d5524', phase: 5.1, prop: 'mug' },
  ];
  cathedralCrowd.forEach((sp) => drawCrowdSpectator(ctx, sp, 160, time, cheering));

  // Wooden Cathedral Pews in front of crowd
  px(ctx, 88, 154, 112, 22, '#5c2d16');
  px(ctx, 88, 154, 112, 3, '#92400e');
  px(ctx, 212, 154, 126, 22, '#5c2d16');
  px(ctx, 212, 154, 126, 3, '#92400e');
  ctx.restore();

  // LAYER 3 (Foreground Floor 1.0x): Stone + Golden Circuit Board Cathedral Floor
  ctx.save();
  ctx.translate(Math.round(-camX), 0);
  px(ctx, -60, 176, CANVAS_W + 120, CANVAS_H - 176, '#1f1e33');
  px(ctx, -60, 176, CANVAS_W + 120, 3, '#facc15');
  for (let fy = 184; fy < CANVAS_H; fy += 12) {
    px(ctx, -60, fy, CANVAS_W + 120, 1, '#312e54');
  }
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.25)';
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2 + i * 38, 178);
    ctx.lineTo(CANVAS_W / 2 + i * 78, CANVAS_H);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOpenSpaceStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  camX: number,
  crowdCheerTimer: number
) {
  const cheering = crowdCheerTimer > 0;

  // LAYER 0 (Far 0.15x): Twilight City Skyline
  px(ctx, 0, 0, CANVAS_W, 130, '#10182d');
  px(ctx, 0, 18, CANVAS_W, 95, '#172546');
  px(ctx, 0, 68, CANVAS_W, 55, '#253966');

  ctx.save();
  ctx.translate(Math.round(-camX * 0.15), 0);
  const buildings = [
    { x: -16, w: 38, h: 66 },
    { x: 28, w: 32, h: 84 },
    { x: 68, w: 42, h: 60 },
    { x: 118, w: 36, h: 78 },
    { x: 164, w: 48, h: 64 },
    { x: 222, w: 32, h: 88 },
    { x: 262, w: 46, h: 70 },
    { x: 316, w: 38, h: 82 },
    { x: 364, w: 46, h: 62 },
    { x: 420, w: 44, h: 76 },
    { x: 470, w: 34, h: 68 },
  ];
  buildings.forEach((b, idx) => {
    const by = 122 - b.h;
    px(ctx, b.x, by, b.w, b.h, '#0d1426');
    for (let wy = by + 6; wy < 116; wy += 8) {
      for (let wx = b.x + 4; wx < b.x + b.w - 4; wx += 7) {
        if ((wx * 13 + wy * 7 + idx * 5) % 5 !== 0) {
          px(ctx, wx, wy, 3, 4, (wx + idx) % 3 === 0 ? '#fde047' : '#93c5fd');
        }
      }
    }
  });
  ctx.restore();

  // LAYER 1 (Midground 0.45x): Ceiling Neons, Window Mullions, VLAN Whiteboard, Coffee Machine
  ctx.save();
  ctx.translate(Math.round(-camX * 0.45), 0);
  px(ctx, -40, 0, CANVAS_W + 80, 20, '#1e2538');
  for (let lx = 14; lx < CANVAS_W + 40; lx += 108) {
    const flicker = Math.sin(time * 24 + lx) > -0.96 ? '#e0f2fe' : '#7dd3fc';
    px(ctx, lx, 8, 56, 5, '#334155');
    px(ctx, lx + 3, 10, 50, 3, flicker);
  }
  for (let mx = -40; mx <= CANVAS_W + 60; mx += 120) {
    px(ctx, mx - 3, 20, 6, 105, '#27314a');
  }
  px(ctx, -40, 122, CANVAS_W + 80, 52, '#1e293b');
  px(ctx, -40, 122, CANVAS_W + 80, 4, '#475569');

  // VLAN Whiteboard
  drawOutlinedRect(ctx, 155, 56, 122, 62, '#f8fafc', '#334155');
  px(ctx, 162, 62, 48, 3, '#2563eb');
  px(ctx, 166, 76, 20, 10, '#3b82f6');
  px(ctx, 206, 74, 20, 10, '#16a34a');
  px(ctx, 242, 78, 20, 10, '#dc2626');
  px(ctx, 186, 80, 20, 2, '#334155');
  px(ctx, 226, 81, 16, 2, '#334155');
  px(ctx, 162, 98, 64, 2, '#0f172a');
  px(ctx, 162, 105, 48, 2, '#dc2626');

  // Steaming Coffee Machine
  px(ctx, 14, 134, 52, 38, '#334155');
  drawOutlinedRect(ctx, 24, 106, 26, 28, '#1e293b', '#090b12');
  px(ctx, 29, 110, 4, 3, '#22c55e');
  px(ctx, 33, 123, 8, 7, '#f8fafc');
  for (let s = 0; s < 3; s++) {
    const sy = 102 - ((Math.floor(time * 12) + s * 6) % 18);
    px(ctx, 35 + Math.round(Math.sin(time * 5 + s) * 2), sy, 2, 3, 'rgba(241,245,249,0.55)');
  }
  ctx.restore();

  // LAYER 2 (Crowd 0.72x): Cheering Coworkers & Dual-Screen Dev Desks
  ctx.save();
  ctx.translate(Math.round(-camX * 0.72), 0);
  const coworkers: SpectatorSpec[] = [
    { x: 94, shirt: '#3b82f6', hair: '#451a03', skin: '#f5c7a3', phase: 0, prop: 'mug' },
    { x: 196, shirt: '#10b981', hair: '#1e1b4b', skin: '#d49a73', phase: 1.4, prop: 'banner' },
    { x: 298, shirt: '#a855f7', hair: '#b45309', skin: '#f5c7a3', phase: 2.7, prop: 'laptop' },
    { x: 394, shirt: '#f97316', hair: '#0f172a', skin: '#8d5524', phase: 4.1, prop: 'mug' },
  ];
  coworkers.forEach((cw) => {
    drawCrowdSpectator(ctx, cw, 152, time, cheering);
    // Desk & Dual Monitors in front
    px(ctx, cw.x - 18, 152, 48, 22, '#334155');
    px(ctx, cw.x - 18, 152, 48, 3, '#64748b');
    drawOutlinedRect(ctx, cw.x - 14, 136, 18, 12, '#0f172a', '#475569');
    px(ctx, cw.x - 12, 138, 10, 2, '#4ade80');
    px(ctx, cw.x - 12, 142, 13, 2, '#38bdf8');
    drawOutlinedRect(ctx, cw.x + 8, 136, 18, 12, '#0f172a', '#475569');
    px(ctx, cw.x + 10, 138, 12, 2, '#c084fc');
    px(ctx, cw.x + 10, 142, 9, 2, '#fb923c');
  });
  ctx.restore();

  // LAYER 3 (Foreground Floor 1.0x)
  ctx.save();
  ctx.translate(Math.round(-camX), 0);
  px(ctx, -60, 174, CANVAS_W + 120, CANVAS_H - 174, '#1f2a40');
  px(ctx, -60, 174, CANVAS_W + 120, 3, '#38bdf8');
  for (let fy = 180; fy < CANVAS_H; fy += 12) {
    px(ctx, -60, fy, CANVAS_W + 120, 1, '#2b3a57');
  }
  ctx.strokeStyle = '#2b3a57';
  ctx.lineWidth = 1;
  for (let i = -7; i <= 7; i++) {
    ctx.beginPath();
    ctx.moveTo(CANVAS_W / 2 + i * 38, 176);
    ctx.lineTo(CANVAS_W / 2 + i * 74, CANVAS_H);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDatacenterStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  camX: number,
  crowdCheerTimer: number
) {
  const cheering = crowdCheerTimer > 0;

  // LAYER 0 (Far 0.15x): Deep Server Corridor & Overhead Fiber Trays
  px(ctx, 0, 0, CANVAS_W, 174, '#0a0f1c');
  ctx.save();
  ctx.translate(Math.round(-camX * 0.15), 0);
  px(ctx, -40, 6, CANVAS_W + 80, 14, '#1e293b');
  px(ctx, -40, 8, CANVAS_W + 80, 2, '#0ea5e9');
  px(ctx, -40, 12, CANVAS_W + 80, 2, '#facc15');
  px(ctx, -40, 16, CANVAS_W + 80, 2, '#3b82f6');
  for (let tx = 0; tx < CANVAS_W + 60; tx += 36) {
    px(ctx, tx, 4, 4, 18, '#475569');
  }
  ctx.restore();

  // LAYER 1 (Midground 0.45x): 19" Blinking Server Racks & Giant Live Grafana/Zabbix Wall
  ctx.save();
  ctx.translate(Math.round(-camX * 0.45), 0);
  const rackXs = [-10, 38, 88, 344, 394, 444];
  rackXs.forEach((rx, rIdx) => {
    drawOutlinedRect(ctx, rx, 28, 42, 144, '#111827', '#020617');
    px(ctx, rx + 2, 30, 38, 140, '#162033');
    for (let u = 0; u < 11; u++) {
      const uy = 34 + u * 12;
      px(ctx, rx + 4, uy, 34, 9, '#0b1120');
      px(ctx, rx + 5, uy + 1, 20, 7, '#1e293b');
      const blink1 = Math.sin(time * 9 + rIdx * 3 + u * 1.7) > -0.2;
      const blink2 = Math.sin(time * 14 + rIdx * 5 + u * 2.9) > 0.1;
      px(ctx, rx + 28, uy + 2, 2, 2, blink1 ? '#22c55e' : '#14532d');
      px(ctx, rx + 32, uy + 2, 2, 2, blink2 ? '#38bdf8' : '#1e3a8a');
    }
  });

  // Giant Grafana Live Chart
  drawOutlinedRect(ctx, 152, 30, 174, 62, '#090d16', '#334155');
  px(ctx, 155, 33, 168, 8, '#1e293b');
  px(ctx, 158, 36, 36, 2, '#f97316');
  px(ctx, 288, 36, 32, 2, '#22c55e');
  for (let gx = 0; gx < 160; gx += 3) {
    const wave1 = Math.sin((gx + time * 42) * 0.08) * 12 + Math.cos((gx + time * 20) * 0.18) * 5;
    const h1 = Math.max(4, Math.min(34, Math.round(20 + wave1)));
    px(ctx, 158 + gx, 86 - h1, 2, h1, 'rgba(34, 197, 94, 0.35)');
    px(ctx, 158 + gx, 86 - h1, 2, 2, '#4ade80');
    const wave2 = Math.cos((gx + time * 55) * 0.11) * 9;
    px(ctx, 158 + gx, 86 - Math.max(3, Math.round(14 + wave2)), 2, 2, '#38bdf8');
  }

  // Zabbix Bars
  drawOutlinedRect(ctx, 152, 98, 174, 52, '#090d16', '#334155');
  for (let b = 0; b < 11; b++) {
    const val = Math.round(12 + Math.sin(time * 4 + b * 0.9) * 10 + Math.cos(time * 7 + b) * 4);
    px(ctx, 160 + b * 14, 144 - val, 10, val, val > 22 ? '#f97316' : val > 16 ? '#facc15' : '#38bdf8');
  }
  ctx.restore();

  // LAYER 2 (Crowd 0.72x): Cheering NOC Engineers along the glass rail!
  ctx.save();
  ctx.translate(Math.round(-camX * 0.72), 0);
  const nocCrowd: SpectatorSpec[] = [
    { x: 138, shirt: '#0284c7', hair: '#0f172a', skin: '#f5c7a3', phase: 0.4, prop: 'laptop' },
    { x: 224, shirt: '#16a34a', hair: '#78350f', skin: '#d49a73', phase: 1.9, prop: 'banner' },
    { x: 312, shirt: '#ca8a04', hair: '#1e1b4b', skin: '#f5c7a3', phase: 3.2, prop: 'mug' },
  ];
  nocCrowd.forEach((sp) => drawCrowdSpectator(ctx, sp, 166, time, cheering));
  px(ctx, 118, 160, 244, 14, 'rgba(15, 23, 42, 0.85)');
  px(ctx, 118, 160, 244, 2, '#38bdf8');
  ctx.restore();

  // LAYER 3 (Foreground Floor 1.0x)
  ctx.save();
  ctx.translate(Math.round(-camX), 0);
  px(ctx, -60, 174, CANVAS_W + 120, CANVAS_H - 174, '#0d1526');
  px(ctx, -60, 174, CANVAS_W + 120, 3, '#22c55e');
  px(ctx, 148, 177, 4, CANVAS_H - 177, '#0ea5e9');
  px(ctx, 328, 177, 4, CANVAS_H - 177, '#0ea5e9');
  for (let fy = 182; fy < CANVAS_H; fy += 10) {
    px(ctx, -60, fy, CANVAS_W + 120, 1, '#1e293b');
  }
  ctx.restore();
}

function drawWindowsRackStage(
  ctx: CanvasRenderingContext2D,
  time: number,
  camX: number,
  crowdCheerTimer: number
) {
  const cheering = crowdCheerTimer > 0;

  // LAYER 0 (Far 0.15x): Sunset Loading Bay Windows & Corrugated Shutter
  px(ctx, 0, 0, CANVAS_W, 168, '#1c2434');
  ctx.save();
  ctx.translate(Math.round(-camX * 0.15), 0);
  for (let sy = 16; sy < 142; sy += 8) {
    px(ctx, 0, sy, CANVAS_W + 40, 5, '#273248');
    px(ctx, 0, sy + 5, CANVAS_W + 40, 3, '#171f2e');
  }
  for (let wx = 34; wx < 430; wx += 112) {
    drawOutlinedRect(ctx, wx, 30, 68, 28, '#f59e0b', '#0f172a');
    px(ctx, wx + 2, 32, 64, 14, '#fb923c');
    px(ctx, wx + 2, 46, 64, 10, '#fde047');
  }
  ctx.restore();

  // LAYER 1 (Midground 0.45x): Girders, Hazard Stripes, Crates
  ctx.save();
  ctx.translate(Math.round(-camX * 0.45), 0);
  px(ctx, -40, 0, CANVAS_W + 80, 18, '#0f172a');
  for (let sx = -40; sx < CANVAS_W + 80; sx += 24) {
    px(ctx, sx, 16, 12, 5, '#facc15');
    px(ctx, sx + 12, 16, 12, 5, '#090b12');
  }
  drawOutlinedRect(ctx, 16, 128, 46, 38, '#b45309', '#090b12');
  px(ctx, 26, 138, 26, 6, '#fde68a');
  const beaconOn = Math.sin(time * 8) > 0;
  px(ctx, 438, 24, 10, 8, beaconOn ? '#ef4444' : '#7f1d1d');
  ctx.restore();

  // LAYER 2 (Crowd 0.72x): Cheering IT Techs behind yellow caution tape!
  ctx.save();
  ctx.translate(Math.round(-camX * 0.72), 0);
  const bayCrowd: SpectatorSpec[] = [
    { x: 108, shirt: '#eab308', hair: '#0f172a', skin: '#f5c7a3', phase: 0.5, prop: 'banner' },
    { x: 182, shirt: '#2563eb', hair: '#78350f', skin: '#d49a73', phase: 1.7, prop: 'mug' },
    { x: 248, shirt: '#16a34a', hair: '#0f172a', skin: '#8d5524', phase: 3.1, prop: 'laptop' },
  ];
  bayCrowd.forEach((sp) => drawCrowdSpectator(ctx, sp, 162, time, cheering));
  // Caution barrier tape
  for (let tx = 70; tx < 290; tx += 16) {
    px(ctx, tx, 154, 8, 4, '#facc15');
    px(ctx, tx + 8, 154, 8, 4, '#090b12');
  }
  ctx.restore();

  // LAYER 3 (Foreground Floor 1.0x)
  ctx.save();
  ctx.translate(Math.round(-camX), 0);
  px(ctx, -60, 172, CANVAS_W + 120, CANVAS_H - 172, '#334155');
  for (let fx = -60; fx < CANVAS_W + 120; fx += 20) {
    px(ctx, fx, 174, 10, 4, '#eab308');
    px(ctx, fx + 10, 174, 10, 4, '#1e293b');
  }
  ctx.restore();
}

/* ============================================================================
   WINDOWS SERVER 42U RACK (BONUS STAGE TARGET)
   ============================================================================ */

export function drawWindowsServerRack(
  ctx: CanvasRenderingContext2D,
  hp: number,
  maxHp: number,
  time: number,
  hitFlash: number,
  shake: number,
  theme: 'windows' | 'linux' = 'windows'
) {
  const isLinux = theme === 'linux';
  const ratio = Math.max(0, hp / Math.max(1, maxHp));
  const rx = 316 + (shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0);
  const ry = GROUND_Y - 102;

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(rx - 8, GROUND_Y - 4, 86, 10);

  if (ratio <= 0) {
    drawOutlinedRect(ctx, rx + 4, GROUND_Y - 26, 64, 26, '#334155', '#090b12');
    px(ctx, rx + 10, GROUND_Y - 22, 22, 8, isLinux ? '#15803d' : '#1d4ed8');
    px(ctx, rx + 42, GROUND_Y - 18, 16, 12, '#0f172a');
    px(ctx, rx + 8, GROUND_Y - 48, 6, 24, '#475569');
    px(ctx, rx + 56, GROUND_Y - 38, 6, 16, '#475569');
    px(ctx, rx - 18, GROUND_Y - 6, 14, 6, '#1e293b');
    px(ctx, rx + 76, GROUND_Y - 7, 16, 4, '#15803d');
    for (let s = 0; s < 5; s++) {
      const sy = GROUND_Y - 32 - ((Math.floor(time * 24) + s * 14) % 56);
      px(ctx, rx + 18 + s * 8 + Math.round(Math.sin(time * 4 + s) * 4), sy, 8, 8, 'rgba(100,116,139,0.65)');
    }
    return;
  }

  const tilt = ratio < 0.35 ? 2 : 0;
  const bodyColor = hitFlash > 0 ? '#ffffff' : ratio < 0.3 ? '#475569' : '#64748b';
  drawOutlinedRect(ctx, rx + tilt, ry, 72, 100, bodyColor, '#090b12');
  px(ctx, rx + 4 + tilt, ry + 4, 64, 92, '#1e293b');

  // En-tête : quatre carreaux pour Windows, une invite « > _ » pour Linux
  px(ctx, rx + 6 + tilt, ry + 6, 60, 10, '#0f172a');
  if (isLinux) {
    px(ctx, rx + 10 + tilt, ry + 8, 2, 2, '#4ade80');
    px(ctx, rx + 12 + tilt, ry + 10, 2, 2, '#4ade80');
    px(ctx, rx + 10 + tilt, ry + 12, 2, 2, '#4ade80');
    px(ctx, rx + 15 + tilt, ry + 13, 4, 1, '#4ade80');
  } else {
    px(ctx, rx + 10 + tilt, ry + 8, 3, 3, '#ef4444');
    px(ctx, rx + 14 + tilt, ry + 8, 3, 3, '#22c55e');
    px(ctx, rx + 10 + tilt, ry + 12, 3, 3, '#3b82f6');
    px(ctx, rx + 14 + tilt, ry + 12, 3, 3, '#facc15');
  }
  px(ctx, rx + 22 + tilt, ry + 10, 38, 3, '#94a3b8');

  const isBsod = ratio <= 0.55;
  const bsodBlink = isBsod && Math.sin(time * 16) > -0.4;
  drawOutlinedRect(ctx, rx + 8 + tilt, ry + 20, 56, 30, '#090b12', '#475569');
  if (isLinux) {
    // Terminal : lignes vertes, puis rouges quand le noyau panique
    px(ctx, rx + 10 + tilt, ry + 22, 52, 26, '#020617');
    for (let l = 0; l < 5; l++) {
      px(ctx, rx + 13 + tilt, ry + 25 + l * 4, 16 + ((l * 13) % 28), 2, isBsod ? (bsodBlink ? '#f87171' : '#991b1b') : '#4ade80');
    }
  } else if (isBsod) {
    px(ctx, rx + 10 + tilt, ry + 22, 52, 26, bsodBlink ? '#0050ef' : '#0036a8');
    px(ctx, rx + 14 + tilt, ry + 25, 2, 2, '#ffffff');
    px(ctx, rx + 14 + tilt, ry + 30, 2, 2, '#ffffff');
    px(ctx, rx + 20 + tilt, ry + 25, 2, 7, '#ffffff');
    px(ctx, rx + 27 + tilt, ry + 26, 30, 2, '#ffffff');
    px(ctx, rx + 14 + tilt, ry + 38, 42, 2, '#ffffff');
  } else {
    px(ctx, rx + 10 + tilt, ry + 22, 52, 26, '#0284c7');
    px(ctx, rx + 10 + tilt, ry + 43, 52, 5, '#1e3a8a');
    px(ctx, rx + 22 + tilt, ry + 28, 28, 10, '#f8fafc');
  }

  for (let b = 0; b < 4; b++) {
    const by = ry + 54 + b * 10;
    const bent = ratio < 0.7 && b % 2 === 1 ? 3 : 0;
    px(ctx, rx + 8 + tilt + bent, by, 56, 8, '#0f172a');
    px(ctx, rx + 10 + tilt + bent, by + 2, 34, 4, '#334155');
    px(ctx, rx + 50 + tilt + bent, by + 3, 3, 2, ratio < 0.45 ? '#ef4444' : '#22c55e');
  }

  if (ratio < 0.75) {
    px(ctx, rx + 18, ry + 28, 2, 10, '#090b12');
    px(ctx, rx + 20, ry + 36, 8, 2, '#090b12');
  }
  if (ratio < 0.45) {
    for (let s = 0; s < 3; s++) {
      const sy = ry - ((Math.floor(time * 28) + s * 16) % 36);
      px(ctx, rx + 18 + s * 16, sy, 6, 6, 'rgba(148,163,184,0.65)');
    }
  }
}

/* ============================================================================
   ALL 12 ICONIC 16-BIT PIXEL ART FIGHTERS (DIRECTLY FROM USER'S PALETTE!)
   ============================================================================ */

export function drawFighterSpriteById(
  ctx: CanvasRenderingContext2D,
  id: FighterId,
  time: number,
  breath: number,
  isAttacking: boolean,
  isJabbing: boolean,
  isVictory: boolean,
  flashWhite: boolean
) {
  const strike = isAttacking || isJabbing;
  switch (id) {
    case 'linus':
      drawLinus(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'tux':
      drawTuxArchimage(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'stallman':
      drawStallman(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'redhat':
      drawRedHat(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'arch':
      drawArchShinobi(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'debian':
      drawDebianMonk(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'ballmer':
      drawBallmer(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'clippy':
      drawClippy(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'bsod':
      drawBsodEntity(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'explorer':
      drawExplorerPaladin(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'cortana':
      drawCortana(ctx, time, breath, strike, isVictory, flashWhite);
      break;
    case 'gates':
      drawBillGatesBoss(ctx, time, breath, strike, isVictory, flashWhite);
      break;
  }
}

type CreatureSkin = { sheet: Parameters<typeof drawSpriteFrame>[1]; tag: string };

export function drawFighter(
  ctx: CanvasRenderingContext2D,
  state: FighterCombatState,
  time: number,
  nowMs: number,
  skin?: CreatureSkin,
) {
  ctx.save();
  ctx.translate(Math.round(state.x), GROUND_Y);
  ctx.scale(state.facing, 1);

  const isHit = state.pose === 'hit';
  const isKo = state.pose === 'ko';
  const isJab = state.pose === 'jab';
  const isAttacking =
    state.pose === 'attack_network' || state.pose === 'attack_system' || state.pose === 'attack_text';
  const isShielding = state.pose === 'shield';
  const isVictory = state.pose === 'victory';
  const isOverheat = state.overheatUntil > nowMs;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(-24, -4, 48, 8);

  // Live Typing Power Charge Aura (glows and crackles dynamically WHILE typing!)
  if (state.isTyping && state.typingCharge > 0.05 && !isKo) {
    const auraColor = getDomainColor(state.typingDomain);
    const pulse = 1 + Math.sin(time * 22) * 0.15;
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.35 + state.typingCharge * 0.45;
    ctx.beginPath();
    ctx.ellipse(0, -40, 26 * pulse, 44 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Rising charge pixels
    for (let i = 0; i < 4; i++) {
      const cy = -8 - ((Math.floor(time * 60) + i * 19) % 76);
      const cx = Math.round(Math.sin(time * 12 + i * 2) * 22);
      px(ctx, cx, cy, 3, 5, auraColor);
    }
    ctx.globalAlpha = 1;
  }

  const breath = isKo ? 0 : Math.round(Math.sin(time * 7) * 1.5);
  const flashWhite = isHit && Math.floor(time * 30) % 2 === 0;

  initAttachedSpritesheets();
  const sheetAnim: SheetAnimKey = isKo
    ? 'ko'
    : isHit
      ? 'hit'
      : isVictory
        ? 'victory'
        : isShielding
          ? 'shield'
          : isAttacking
            ? 'attack'
            : isJab
              ? 'jab'
              : 'idle';
  // H2 pilote : atlas 128 px piloté par manifeste (poses déjà directionnelles, K.O. déjà couché
  // dans la planche -> pas de rotation ni de translation de pose). Secours = atlas 96 px.
  const manifestAnim = skin ? null : getManifestAnimFrame(state.fighterId, sheetAnim, time);
  if (!manifestAnim) {
    if (isKo) {
      ctx.translate(0, -10);
      ctx.rotate(-Math.PI / 2);
    } else if (isHit) {
      ctx.translate(-6, 0);
    } else if (isAttacking) {
      ctx.translate(10, 0);
    } else if (isJab) {
      ctx.translate(6, 0);
    }
  }
  if (skin) {
    ctx.save();
    if (flashWhite) ctx.filter = 'brightness(2.2)';
    const suffix = isKo || isHit ? '_hit' : isShielding ? '_guard' : isAttacking ? '_attack' : isJab ? '_jab' : '';
    const frames = skin.sheet.manifest.tags;
    const pose = frames[skin.tag + suffix] ?? frames[skin.tag];
    if (pose) drawSpriteFrame(ctx, skin.sheet, pose.from, -55, -103 + breath, 110, 110);
    ctx.restore();
  } else if (manifestAnim) {
    ctx.save();
    if (flashWhite) {
      ctx.filter = 'brightness(2.2)';
    }
    // case 128 px, pieds à y=120 -> origine au sol : -64 en x, 2-120 = -118 en y
    drawSpriteFrame(ctx, manifestAnim.sheet, manifestAnim.i, -64, -118 + breath, 128, 128);
    ctx.restore();
  } else {
    const sheetFrame = getSpriteSheetFrame(state.fighterId, sheetAnim, time);
    if (sheetFrame) {
      ctx.save();
      if (flashWhite) {
        ctx.filter = 'brightness(2.2)';
      }
      ctx.drawImage(sheetFrame, -48, -94 + breath, 96, 96);
      ctx.restore();
    } else {
      drawFighterSpriteById(ctx, state.fighterId, time, breath, isAttacking, isJab, isVictory, flashWhite);
    }
  }

  // Active Monitoring Cyber-Shield Hex Aura
  if (state.shieldCharges > 0 || isShielding) {
    const pulse = 0.55 + Math.sin(time * 8) * 0.2;
    ctx.strokeStyle = `rgba(192, 132, 252, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const r = 40;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + time * 1.4;
      const hx = Math.cos(a) * r;
      const hy = -44 + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // CPU OVERHEAT Steam
  if (isOverheat && !isKo) {
    for (let i = 0; i < 3; i++) {
      const sy = -90 - ((Math.floor(time * 36) + i * 10) % 24);
      const sx = -8 + i * 8 + Math.round(Math.sin(time * 10 + i) * 3);
      px(ctx, sx, sy, 4, 4, i % 2 === 0 ? '#fca5a5' : '#e2e8f0');
    }
  }

  ctx.restore();
}

/* --- 1. LINUS (Flaming Bald Kernel Rage Fighter in Black Turtleneck & Cargo Pants) --- */
function drawLinus(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  const tick = Math.floor(time * 18);

  // Roaring Fire Aura behind Linus (just like the reference images!)
  for (let f = -22; f <= 22; f += 7) {
    const fh = 16 + ((tick + Math.abs(f) * 3) % 14);
    px(ctx, f - 3, -78 + y - fh * 0.5, 8, 76 + fh * 0.5, 'rgba(249,115,22,0.55)');
    px(ctx, f - 1, -72 + y - fh * 0.3, 4, 68, 'rgba(250,204,21,0.55)');
  }

  // Combat boots & dark cargo pants
  drawOutlinedRect(ctx, -16, -28, 12, 28, flashWhite ? '#fff' : '#1f2937');
  drawOutlinedRect(ctx, 4, -28, 12, 28, flashWhite ? '#fff' : '#1f2937');
  px(ctx, -17, -9, 14, 9, '#111827');
  px(ctx, 3, -9, 14, 9, '#111827');

  // Black Zip Sweater / Turtleneck Torso
  drawOutlinedRect(ctx, -17, -60 + y, 34, 34, flashWhite ? '#fff' : '#1e293b');
  px(ctx, -14, -57 + y, 28, 28, '#334155');
  px(ctx, -2, -57 + y, 4, 28, '#0f172a'); // jacket zipper

  // Bald Fierce Head
  drawOutlinedRect(ctx, -10, -78 + y, 20, 19, flashWhite ? '#fff' : '#f1b894');
  px(ctx, -8, -76 + y, 16, 15, '#f5c7a3');
  px(ctx, -6, -72 + y, 13, 2, '#451a03'); // angry brow
  px(ctx, -5, -70 + y, 3, 3, '#0f172a');
  px(ctx, 4, -70 + y, 3, 3, '#0f172a');
  px(ctx, -4, -64 + y, 9, 4, '#7f1d1d'); // shouting mouth

  // Flaming Fists!
  if (isAttacking) {
    drawOutlinedRect(ctx, 10, -54 + y, 24, 12, '#1e293b');
    drawOutlinedRect(ctx, 30, -56 + y, 14, 15, '#f97316', '#7c2d12');
    px(ctx, 33, -53 + y, 8, 9, '#fef08a');
  } else if (isVictory) {
    drawOutlinedRect(ctx, -26, -76 + y, 10, 22, '#1e293b');
    drawOutlinedRect(ctx, 16, -76 + y, 10, 22, '#1e293b');
    px(ctx, -27, -82 + y, 12, 8, '#f97316');
    px(ctx, 15, -82 + y, 12, 8, '#f97316');
  } else {
    drawOutlinedRect(ctx, -24, -52 + y, 9, 18, '#1e293b');
    drawOutlinedRect(ctx, -25, -40 + y, 11, 10, '#f5c7a3');
    px(ctx, -26, -42 + y, 12, 4, '#facc15');
    drawOutlinedRect(ctx, 14, -52 + y, 10, 16, '#1e293b');
    drawOutlinedRect(ctx, 18, -44 + y, 11, 11, '#f5c7a3');
    px(ctx, 18, -46 + y, 12, 4, '#f97316');
  }
}

/* --- 2. TUX ARCHIMAGE (Halo, Brown Hair/Beard, Glasses, Headset, Purple/Gold Robe, CPU, RJ45 & SSD!) --- */
function drawTuxArchimage(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  const haloBob = Math.round(Math.sin(time * 7) * 2);

  // Floating Golden Halo
  px(ctx, -12, -84 + y + haloBob, 24, 3, '#facc15');
  px(ctx, -14, -82 + y + haloBob, 28, 2, '#fef08a');

  // Penguin Orange Feet
  drawOutlinedRect(ctx, -15, -8, 12, 8, '#f59e0b');
  drawOutlinedRect(ctx, 4, -8, 12, 8, '#f59e0b');

  // Purple & Gold Mage Robe + White Penguin Belly
  drawOutlinedRect(ctx, -18, -54 + y, 36, 46, flashWhite ? '#fff' : '#581c87');
  px(ctx, -15, -52 + y, 30, 42, '#6b21a8');
  px(ctx, -9, -48 + y, 18, 36, '#f8fafc'); // white penguin belly
  px(ctx, -18, -12 + y, 36, 4, '#facc15'); // gold hem
  px(ctx, -18, -54 + y, 36, 5, '#eab308'); // gold collar

  // Golden CPU Medallion
  drawOutlinedRect(ctx, -6, -44 + y, 12, 12, '#facc15', '#422006');
  px(ctx, -4, -42 + y, 8, 8, '#0f172a');
  px(ctx, -2, -40 + y, 4, 4, Math.sin(time * 12) > 0 ? '#38bdf8' : '#fde047');

  // Rope Belt + Blue RJ45 Ethernet Cable + Black SSD Box!
  px(ctx, -16, -26 + y, 32, 4, '#b45309');
  px(ctx, -16, -24 + y, 6, 12, '#0ea5e9');
  px(ctx, -15, -12 + y, 4, 4, '#e2e8f0'); // RJ45 plug
  drawOutlinedRect(ctx, 9, -24 + y, 10, 12, '#0f172a', '#475569');
  px(ctx, 15, -16 + y, 2, 2, '#22c55e'); // SSD LED

  // Penguin Head with Brown Hair, Gaming Headset, Glasses, Orange Beak & Brown Beard
  drawOutlinedRect(ctx, -12, -74 + y, 24, 21, flashWhite ? '#fff' : '#0f172a');
  px(ctx, -9, -68 + y, 18, 13, '#f8fafc'); // white face patch
  // Brown tousled hair
  px(ctx, -12, -78 + y, 24, 7, '#78350f');
  px(ctx, -9, -80 + y, 18, 4, '#92400e');
  // Gaming Headset
  drawOutlinedRect(ctx, -15, -71 + y, 5, 11, '#1e293b', '#090b12');
  px(ctx, -14, -68 + y, 3, 5, '#facc15');
  drawOutlinedRect(ctx, 10, -71 + y, 5, 11, '#1e293b', '#090b12');
  px(ctx, 11, -68 + y, 3, 5, '#facc15');
  // Glasses & Eyes
  px(ctx, -7, -68 + y, 6, 5, '#1e293b');
  px(ctx, -6, -67 + y, 4, 3, '#38bdf8');
  px(ctx, 2, -68 + y, 6, 5, '#1e293b');
  px(ctx, 3, -67 + y, 4, 3, '#38bdf8');
  // Orange Penguin Beak + Brown Beard
  px(ctx, -3, -63 + y, 8, 4, '#f59e0b');
  px(ctx, -10, -59 + y, 20, 7, '#78350f');
  px(ctx, -7, -54 + y, 14, 4, '#92400e');

  if (isAttacking || isVictory) {
    drawOutlinedRect(ctx, 12, -48 + y, 16, 9, '#6b21a8');
    // Rotating Golden Runic CPU Circle!
    ctx.save();
    ctx.translate(40, -44 + y);
    ctx.rotate(time * 5);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.strokeRect(-10, -10, 20, 20);
    px(ctx, -4, -4, 8, 8, '#38bdf8');
    ctx.restore();
  } else {
    drawOutlinedRect(ctx, -22, -46 + y, 8, 16, '#6b21a8');
    drawOutlinedRect(ctx, 14, -46 + y, 9, 14, '#6b21a8');
  }
}

/* --- 3. STALLMAN (Horned GNU Druid Wizard with Long Grey Beard & Glowing Cyan Staff) --- */
function drawStallman(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  drawOutlinedRect(ctx, -14, -10, 10, 10, '#451a03');
  drawOutlinedRect(ctx, 4, -10, 10, 10, '#451a03');
  // Brown Druid Robes
  drawOutlinedRect(ctx, -16, -54 + y, 32, 46, flashWhite ? '#fff' : '#78350f');
  px(ctx, -12, -52 + y, 24, 42, '#92400e');
  px(ctx, -3, -52 + y, 6, 42, '#d97706');
  // Head + Long Grey Hair + GNU Horns!
  drawOutlinedRect(ctx, -10, -74 + y, 20, 20, flashWhite ? '#fff' : '#f5c7a3');
  px(ctx, -13, -76 + y, 26, 8, '#64748b');
  // Curved GNU Horns
  px(ctx, -16, -82 + y, 5, 8, '#cbd5e1');
  px(ctx, -18, -86 + y, 4, 5, '#f8fafc');
  px(ctx, 11, -82 + y, 5, 8, '#cbd5e1');
  px(ctx, 14, -86 + y, 4, 5, '#f8fafc');
  // Long Wise Beard
  px(ctx, -10, -61 + y, 20, 14, '#94a3b8');
  px(ctx, -6, -48 + y, 12, 8, '#cbd5e1');
  px(ctx, -5, -68 + y, 3, 3, '#0f172a');
  px(ctx, 4, -68 + y, 3, 3, '#0f172a');
  // Glowing Cyan GPL Staff
  const sx = isAttacking ? 26 : 18;
  px(ctx, sx, -76 + y, 4, 74, '#78350f');
  px(ctx, sx - 4, -84 + y, 12, 12, '#38bdf8');
  px(ctx, sx - 2, -82 + y, 8, 8, Math.sin(time * 12) > 0 ? '#e0f2fe' : '#7dd3fc');
}

/* --- 4. RED HAT (Shadow Agent in Iconic Red Fedora, Glowing Red Shades & Trenchcoat) --- */
function drawRedHat(
  ctx: CanvasRenderingContext2D,
  _time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  drawOutlinedRect(ctx, -14, -22, 10, 22, '#0f172a');
  drawOutlinedRect(ctx, 4, -22, 10, 22, '#0f172a');
  // Dark Charcoal Trenchcoat + White Shirt + Red Tie
  drawOutlinedRect(ctx, -16, -56 + y, 32, 38, flashWhite ? '#fff' : '#1e293b');
  px(ctx, -5, -54 + y, 10, 20, '#f8fafc');
  px(ctx, -2, -54 + y, 4, 22, '#dc2626'); // red tie
  // Head in Shadow + Glowing Red Shades
  drawOutlinedRect(ctx, -9, -73 + y, 18, 17, '#e2b290');
  px(ctx, -9, -73 + y, 18, 8, '#0f172a'); // shadow under brim
  px(ctx, -6, -68 + y, 5, 3, '#ef4444'); // glowing red shades
  px(ctx, 2, -68 + y, 5, 3, '#ef4444');
  // Iconic Red Fedora Hat!
  drawOutlinedRect(ctx, -18, -76 + y, 36, 4, '#dc2626');
  drawOutlinedRect(ctx, -11, -85 + y, 22, 10, '#dc2626');
  px(ctx, -11, -78 + y, 22, 3, '#7f1d1d'); // hat band
  if (isAttacking) {
    drawOutlinedRect(ctx, 12, -50 + y, 22, 9, '#1e293b');
    px(ctx, 32, -52 + y, 10, 12, '#ef4444');
  } else {
    drawOutlinedRect(ctx, -22, -48 + y, 8, 18, '#1e293b');
    drawOutlinedRect(ctx, 14, -48 + y, 8, 18, '#1e293b');
  }
}

/* --- 5. ARCH SHINOBI (Dark Ninja with Cyan Arch Triangle Headband & Katana) --- */
function drawArchShinobi(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  // Katana hilt on back
  px(ctx, -18, -82 + y, 4, 34, '#94a3b8');
  px(ctx, -20, -76 + y, 8, 3, '#22d3ee');
  // Ninja Suit
  drawOutlinedRect(ctx, -14, -26, 9, 26, '#0f172a');
  drawOutlinedRect(ctx, 5, -26, 9, 26, '#0f172a');
  drawOutlinedRect(ctx, -13, -56 + y, 26, 32, flashWhite ? '#fff' : '#0f172a');
  px(ctx, -10, -54 + y, 20, 28, '#1e293b');
  px(ctx, -2, -52 + y, 4, 24, '#0ea5e9');
  // Hood + Arch Cyan Triangle Emblem!
  drawOutlinedRect(ctx, -10, -76 + y, 20, 20, '#0f172a');
  px(ctx, -4, -74 + y, 8, 5, '#22d3ee'); // Arch 'A' triangle glow
  px(ctx, -6, -66 + y, 12, 3, '#38bdf8'); // ninja eyes
  // Energy Chakra Hand / Katana Slash
  if (isAttacking) {
    px(ctx, 14, -52 + y, 16, 8, '#1e293b');
    px(ctx, 28, -70 + y, 5, 38, '#22d3ee');
    px(ctx, 29, -68 + y, 3, 34, '#e0f2fe');
  } else {
    px(ctx, 14, -50 + y, 8, 14, '#1e293b');
    px(ctx, 19, -56 + y, 6, 6, Math.sin(time * 12) > 0 ? '#22d3ee' : '#38bdf8');
  }
}

/* --- 6. DEBIAN MONK (Bald Monk with White Beard, Orange Robe, Prayer Beads & Swirl) --- */
function drawDebianMonk(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  drawOutlinedRect(ctx, -14, -10, 10, 10, '#7c2d12');
  drawOutlinedRect(ctx, 4, -10, 10, 10, '#7c2d12');
  // Saffron Orange Monk Robe
  drawOutlinedRect(ctx, -16, -54 + y, 32, 46, flashWhite ? '#fff' : '#d97706');
  px(ctx, -13, -52 + y, 26, 42, '#f59e0b');
  // Prayer Beads Diagonal
  for (let i = 0; i < 6; i++) {
    px(ctx, -12 + i * 4, -50 + i * 4 + y, 3, 3, '#78350f');
  }
  // Bald Monk Head & Long White Beard
  drawOutlinedRect(ctx, -10, -74 + y, 20, 20, '#f5c7a3');
  px(ctx, -5, -67 + y, 3, 2, '#0f172a');
  px(ctx, 4, -67 + y, 3, 2, '#0f172a');
  px(ctx, -8, -60 + y, 16, 16, '#f8fafc');
  px(ctx, -5, -45 + y, 10, 8, '#e2e8f0');
  // Floating Debian Swirl Orb!
  const ox = isAttacking ? 34 : 24;
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox, -48 + y, 9 + Math.sin(time * 8) * 1.5, 0, Math.PI * 1.7);
  ctx.stroke();
  px(ctx, ox - 2, -50 + y, 4, 4, '#38bdf8');
}

/* --- 7. BALLMER (Sweating Furious Exec in White Shirt & Red Tie Shouting DEVELOPERS!) --- */
function drawBallmer(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  drawOutlinedRect(ctx, -15, -24, 12, 24, '#1e293b');
  drawOutlinedRect(ctx, 3, -24, 12, 24, '#1e293b');
  // White Dress Shirt with Sweat Patches & Red Tie
  drawOutlinedRect(ctx, -17, -58 + y, 34, 36, flashWhite ? '#fff' : '#f1f5f9');
  px(ctx, -15, -52 + y, 6, 10, '#cbd5e1'); // sweat patch
  px(ctx, 9, -52 + y, 6, 10, '#cbd5e1');
  px(ctx, -3, -56 + y, 6, 26, '#dc2626'); // red tie
  // Reddened Bald Shouting Head + Sweat Drops
  drawOutlinedRect(ctx, -11, -78 + y, 22, 20, '#f87171');
  px(ctx, -9, -76 + y, 18, 16, '#fca5a5');
  px(ctx, -5, -71 + y, 3, 3, '#0f172a');
  px(ctx, 4, -71 + y, 3, 3, '#0f172a');
  px(ctx, -5, -65 + y, 10, 6, '#7f1d1d'); // giant shouting mouth
  // Flying sweat droplets
  px(ctx, -14, -74 + y + (Math.floor(time * 12) % 6), 2, 3, '#38bdf8');
  px(ctx, 13, -72 + y + (Math.floor(time * 14) % 6), 2, 3, '#38bdf8');
  // Clenched Fists
  if (isAttacking || isVictory) {
    drawOutlinedRect(ctx, 14, -64 + y, 16, 12, '#f1f5f9');
    drawOutlinedRect(ctx, 26, -66 + y, 12, 12, '#fca5a5');
  } else {
    drawOutlinedRect(ctx, -25, -50 + y, 10, 16, '#f1f5f9');
    drawOutlinedRect(ctx, 15, -50 + y, 10, 16, '#f1f5f9');
  }
}

/* --- 8. CLIPPY (Giant Metallic Paperclip with Googly Eyes & Razor Spider Legs!) --- */
function drawClippy(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath - 10;
  const legWiggle = Math.round(Math.sin(time * 14) * 3);
  const metal = flashWhite ? '#ffffff' : '#cbd5e1';

  // Razor mechanical spider legs
  px(ctx, -26, -34 + y + legWiggle, 16, 4, '#64748b');
  px(ctx, -28, -28 + y + legWiggle, 4, 16, '#94a3b8');
  px(ctx, 10, -34 + y - legWiggle, 16, 4, '#64748b');
  px(ctx, 24, -28 + y - legWiggle, 4, 16, '#94a3b8');
  if (isAttacking) {
    px(ctx, 16, -52 + y, 22, 4, '#e2e8f0');
    px(ctx, 34, -56 + y, 8, 12, '#38bdf8'); // razor claw
  }

  // Iconic Giant Paperclip Loops
  drawOutlinedRect(ctx, -12, -72 + y, 24, 56, metal, '#0f172a');
  px(ctx, -7, -66 + y, 14, 44, '#0b0e17'); // hollow interior
  drawOutlinedRect(ctx, -5, -54 + y, 10, 34, '#94a3b8', '#0f172a');
  px(ctx, -2, -50 + y, 4, 26, '#0b0e17');

  // Huge Googly Eyes + Eyebrows
  drawOutlinedRect(ctx, -11, -66 + y, 9, 10, '#ffffff', '#0f172a');
  drawOutlinedRect(ctx, 2, -66 + y, 9, 10, '#ffffff', '#0f172a');
  px(ctx, -7, -62 + y, 4, 4, '#0f172a');
  px(ctx, 5, -62 + y, 4, 4, '#0f172a');
  px(ctx, -12, -70 + y, 10, 2, '#0f172a');
  px(ctx, 2, -70 + y, 10, 2, '#0f172a');
}

/* --- 9. BSOD (Glitching Holographic Blue Error Humanoid with Sad Face & Scanlines) --- */
function drawBsodEntity(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  const glitch = Math.sin(time * 24) > 0.7 ? 3 : 0;
  const blue = flashWhite ? '#ffffff' : '#2563eb';
  const cyan = '#60a5fa';

  drawOutlinedRect(ctx, -14 + glitch, -26, 10, 26, '#1d4ed8');
  drawOutlinedRect(ctx, 4 - glitch, -26, 10, 26, '#1d4ed8');
  drawOutlinedRect(ctx, -16, -58 + y, 32, 34, blue, '#0f172a');
  // Glitch code bars on torso
  px(ctx, -12 + glitch, -50 + y, 22, 2, '#bfdbfe');
  px(ctx, -10, -43 + y, 16, 2, '#ffffff');
  px(ctx, -12 - glitch, -36 + y, 24, 2, '#93c5fd');
  // Glowing Sad-Face Head
  drawOutlinedRect(ctx, -11, -78 + y, 22, 20, cyan, '#1e3a8a');
  px(ctx, -6, -73 + y, 4, 4, '#ffffff');
  px(ctx, 3, -73 + y, 4, 4, '#ffffff');
  px(ctx, -5, -64 + y, 10, 3, '#ffffff');
  px(ctx, -7, -62 + y, 3, 3, '#ffffff');
  px(ctx, 4, -62 + y, 3, 3, '#ffffff');
  if (isAttacking) {
    px(ctx, 16, -54 + y, 24, 14, '#3b82f6');
    px(ctx, 20, -50 + y, 16, 6, '#e0f2fe');
  }
}

/* --- 10. EXPLORER (IE6 Steel Paladin Knight with Iconic Blue/Gold 'e' Shield & Hourglass!) --- */
function drawExplorerPaladin(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath;
  // Floating Golden Hourglass above shoulder
  const hb = Math.round(Math.sin(time * 5) * 3);
  drawOutlinedRect(ctx, -26, -76 + y + hb, 10, 14, '#facc15', '#0f172a');
  px(ctx, -24, -73 + y + hb, 6, 8, '#fef9c3');

  // Heavy Medieval Steel Armor
  drawOutlinedRect(ctx, -16, -24, 13, 24, '#475569');
  drawOutlinedRect(ctx, 3, -24, 13, 24, '#475569');
  drawOutlinedRect(ctx, -18, -60 + y, 36, 38, flashWhite ? '#fff' : '#64748b');
  px(ctx, -14, -56 + y, 28, 30, '#94a3b8');
  // Knight Visor Helmet
  drawOutlinedRect(ctx, -11, -78 + y, 22, 19, '#94a3b8');
  px(ctx, -7, -71 + y, 14, 3, '#0f172a'); // visor slit
  px(ctx, -2, -74 + y, 4, 10, '#0f172a');
  // Iconic Internet Explorer Shield!
  const sx = isAttacking ? 20 : 10;
  drawOutlinedRect(ctx, sx, -56 + y, 22, 28, '#1d4ed8', '#facc15');
  px(ctx, sx + 4, -50 + y, 14, 14, '#38bdf8');
  px(ctx, sx + 7, -45 + y, 10, 4, '#1d4ed8'); // 'e' cut
  px(ctx, sx + 1, -40 + y, 20, 3, '#facc15'); // golden orbit ring
}

/* --- 11. CORTANA (Glowing Translucent Blue Hologram AI Warrior) --- */
function drawCortana(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  _isVictory: boolean,
  flashWhite: boolean
) {
  const y = breath - 4;
  const glow = Math.sin(time * 10) > 0 ? '#38bdf8' : '#60a5fa';
  drawOutlinedRect(ctx, -11, -24 + y, 8, 24, '#1d4ed8');
  drawOutlinedRect(ctx, 3, -24 + y, 8, 24, '#1d4ed8');
  drawOutlinedRect(ctx, -12, -56 + y, 24, 34, flashWhite ? '#fff' : glow, '#1e3a8a');
  px(ctx, -6, -48 + y, 12, 12, '#e0f2fe'); // glowing core ring
  px(ctx, -3, -45 + y, 6, 6, '#3b82f6');
  // Bob-cut holographic head
  drawOutlinedRect(ctx, -10, -74 + y, 20, 18, '#7dd3fc', '#1e3a8a');
  px(ctx, -11, -75 + y, 22, 8, '#3b82f6');
  px(ctx, -5, -67 + y, 3, 2, '#ffffff');
  px(ctx, 3, -67 + y, 3, 2, '#ffffff');
  if (isAttacking) {
    px(ctx, 12, -50 + y, 26, 8, '#38bdf8');
    px(ctx, 34, -54 + y, 10, 16, '#e0f2fe');
  }
}

/* --- 12. BILL GATES FINAL BOSS (Hovering Disc, Cyber Suit, Robotic Arms, Windows Shields & Floppy Disks!) --- */
function drawBillGatesBoss(
  ctx: CanvasRenderingContext2D,
  time: number,
  breath: number,
  isAttacking: boolean,
  isVictory: boolean,
  flashWhite: boolean
) {
  const hover = Math.round(Math.sin(time * 6) * 4) - 10 + breath;

  // Hovering Glowing Energy Disc Platform underneath!
  drawOutlinedRect(ctx, -24, -10, 48, 8, '#334155', '#0f172a');
  px(ctx, -18, -8, 36, 4, '#38bdf8');
  px(ctx, -12, -2, 24, 4, 'rgba(56, 189, 248, 0.55)');

  // Robotic Doc-Ock Mechanical Arms behind back!
  const armBob = Math.round(Math.sin(time * 8) * 4);
  px(ctx, -28, -62 + hover + armBob, 14, 4, '#64748b');
  px(ctx, -32, -72 + hover + armBob, 5, 14, '#94a3b8');
  px(ctx, -35, -76 + hover + armBob, 10, 4, '#38bdf8'); // claw
  px(ctx, 14, -66 + hover - armBob, 14, 4, '#64748b');
  px(ctx, 25, -78 + hover - armBob, 5, 14, '#94a3b8');

  // Cyber Suit Legs & Torso with Glowing Blue CPU Core
  drawOutlinedRect(ctx, -13, -32 + hover, 10, 22, '#1e293b');
  drawOutlinedRect(ctx, 3, -32 + hover, 10, 22, '#1e293b');
  px(ctx, -12, -22 + hover, 8, 5, '#38bdf8');
  px(ctx, 4, -22 + hover, 8, 5, '#38bdf8');

  drawOutlinedRect(ctx, -16, -62 + hover, 32, 32, flashWhite ? '#fff' : '#1e3a8a');
  px(ctx, -12, -60 + hover, 24, 28, '#334155');
  px(ctx, -4, -58 + hover, 8, 22, '#f8fafc'); // white shirt
  px(ctx, -2, -56 + hover, 4, 20, '#3b82f6'); // blue tie
  // Glowing Chest CPU Core
  drawOutlinedRect(ctx, -5, -52 + hover, 10, 10, '#38bdf8', '#0f172a');
  px(ctx, -3, -50 + hover, 6, 6, '#e0f2fe');

  // Head with Glasses & Boss Smirk
  drawOutlinedRect(ctx, -10, -80 + hover, 20, 18, '#f5c7a3');
  px(ctx, -10, -82 + hover, 20, 6, '#78350f'); // brown parted hair
  // Iconic Glasses
  px(ctx, -8, -74 + hover, 7, 5, '#0f172a');
  px(ctx, -7, -73 + hover, 5, 3, '#e0f2fe');
  px(ctx, 1, -74 + hover, 7, 5, '#0f172a');
  px(ctx, 2, -73 + hover, 5, 3, '#e0f2fe');
  px(ctx, -1, -72 + hover, 2, 1, '#0f172a');
  px(ctx, -4, -66 + hover, 8, 2, '#ffffff'); // smirk

  // Cyber Arms
  drawOutlinedRect(ctx, -23, -56 + hover, 8, 16, '#38bdf8');
  drawOutlinedRect(ctx, 15, -56 + hover, isAttacking ? 18 : 9, 12, '#38bdf8');

  // Orbiting Holographic Windows Shield & 3.5" Floppy Disks (direct from screenshots 2 & 3!)
  const shieldX = isAttacking ? 34 : 24;
  ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.fillRect(shieldX - 8, -56 + hover, 16, 22);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(shieldX - 8, -56 + hover, 16, 22);
  // 4-pane logo inside holographic shield
  px(ctx, shieldX - 5, -51 + hover, 4, 5, '#e0f2fe');
  px(ctx, shieldX + 1, -51 + hover, 4, 5, '#e0f2fe');
  px(ctx, shieldX - 5, -44 + hover, 4, 5, '#e0f2fe');
  px(ctx, shieldX + 1, -44 + hover, 4, 5, '#e0f2fe');

  // Floating 3.5" Floppy Disk orbiting Boss
  const fx = Math.round(Math.cos(time * 4) * 28);
  const fy = -34 + hover + Math.round(Math.sin(time * 4) * 12);
  drawOutlinedRect(ctx, fx, fy, 10, 10, '#2563eb', '#0f172a');
  px(ctx, fx + 2, fy + 1, 6, 4, '#cbd5e1');
  px(ctx, fx + 2, fy + 6, 6, 3, '#f8fafc');
  if (isVictory) {
    px(ctx, -16, -90 + hover, 32, 3, '#facc15');
  }
}

/* ============================================================================
   PROJECTILES, PARTICLES, ASSIST STRIKERS, SUPER FLASH & COMBO CALLOUTS
   ============================================================================ */

function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: ProjectileVfx[], time: number) {
  projectiles.forEach((p) => {
    const dir = p.owner === 'p1' ? 1 : -1;
    const size = p.isSuper ? 22 : 9 + p.stars * 3;

    ctx.save();
    ctx.translate(Math.round(p.x), Math.round(p.y));

    if (p.style === 'jab_spark') {
      // Live keystroke / token micro-bolt while typing!
      px(ctx, -6, -3, 12, 6, p.color);
      px(ctx, -3, -1, 6, 2, '#ffffff');
    } else if (p.style === 'floppy') {
      // Flying 3.5" Floppy Disk Barrage (Bill Gates / Windows special!)
      ctx.rotate(time * 16 * dir);
      drawOutlinedRect(ctx, -7, -7, 14, 14, '#2563eb', '#090b12');
      px(ctx, -4, -6, 8, 5, '#cbd5e1');
      px(ctx, -4, 1, 8, 5, '#f8fafc');
    } else if (p.style === 'cisco_packet') {
      // Cisco IOS Golden/Cyan BGP Packet Beam!
      px(ctx, -dir * (size + 14), -5, size + 16, 10, '#f59e0b');
      drawOutlinedRect(ctx, -size * 0.7, -size * 0.55, size * 1.4, size * 1.1, '#0ea5e9', '#facc15');
      px(ctx, -4, -3, 8, 6, '#ffffff');
    } else if (p.domain === 'network') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, size + 6, 0, Math.PI * 2);
      ctx.fill();
      px(ctx, -dir * (size + 14), -size * 0.4, size + 14, size * 0.8, '#0284c7');
      px(ctx, -size * 0.7, -size * 0.7, size * 1.4, size * 1.4, '#38bdf8');
      px(ctx, -size * 0.4, -size * 0.4, size * 0.8, size * 0.8, '#ffffff');
    } else if (p.domain === 'system') {
      const pillarH = p.isSuper ? 80 : 34 + p.stars * 10;
      const py = GROUND_Y - p.y;
      px(ctx, -size * 0.8, py - pillarH, size * 1.6, pillarH, '#dc2626');
      px(ctx, -size * 0.55, py - pillarH + 4, size * 1.1, pillarH - 4, '#f97316');
      px(ctx, -size * 0.3, py - pillarH + 10, size * 0.6, pillarH - 10, '#fef08a');
    } else if (p.domain === 'text') {
      for (let b = 0; b < 3; b++) {
        const bx = -dir * b * 14;
        const by = Math.sin(time * 25 + b * 2) * 12;
        px(ctx, bx - 3, by - size, 6, size * 2, b % 2 === 0 ? '#4ade80' : '#facc15');
        px(ctx, bx - 1, by - size + 3, 2, size * 2 - 6, '#ffffff');
      }
    } else {
      px(ctx, -5, -size, 10, size * 2, '#c084fc');
      px(ctx, -2, -size + 4, 4, size * 2 - 8, '#f5d0fe');
    }

    ctx.restore();
  });
}

function drawAssists(ctx: CanvasRenderingContext2D, assists: AssistSpriteVfx[], time: number) {
  assists.forEach((a) => {
    const alpha = Math.min(1, a.life / 0.25);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(a.x), GROUND_Y);
    ctx.scale(a.facing * 0.86, 0.86);
    drawFighterSpriteById(ctx, a.fighterId, time, 0, true, false, false, false);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090b12';
    ctx.fillText(a.label, Math.round(a.x) + 1, GROUND_Y - 82 + 1);
    ctx.fillStyle = '#facc15';
    ctx.fillText(a.label, Math.round(a.x), GROUND_Y - 82);
    ctx.restore();
  });
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: ParticleVfx[]) {
  particles.forEach((pt) => {
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.globalAlpha = alpha;
    if (pt.shape === 'ring') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(
        Math.round(pt.x - pt.size),
        Math.round(pt.y - pt.size),
        Math.round(pt.size * 2),
        Math.round(pt.size * 2)
      );
    } else if (pt.shape === 'slash') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x - pt.size, pt.y - pt.size);
      ctx.lineTo(pt.x + pt.size, pt.y + pt.size);
      ctx.stroke();
    } else {
      px(ctx, pt.x, pt.y, pt.size, pt.size, pt.color);
    }
  });
  ctx.globalAlpha = 1;
}

function drawSuperComboFlash(
  ctx: CanvasRenderingContext2D,
  owner: 'p1' | 'p2',
  timer: number,
  label: string,
  p1x: number,
  p2x: number
) {
  const cx = owner === 'p1' ? p1x : p2x;
  const cy = GROUND_Y - 46;

  ctx.fillStyle = 'rgba(7, 11, 28, 0.74)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + timer * 6;
    ctx.strokeStyle = i % 2 === 0 ? '#facc15' : '#38bdf8';
    ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 24, Math.sin(angle) * 24);
    ctx.lineTo(Math.cos(angle) * 320, Math.sin(angle) * 320);
    ctx.stroke();
  }
  ctx.restore();

  px(ctx, 0, 24, CANVAS_W, 24, 'rgba(15, 23, 42, 0.94)');
  px(ctx, 0, 24, CANVAS_W, 2, '#facc15');
  px(ctx, 0, 46, CANVAS_W, 2, '#facc15');
  ctx.font = '10px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fef08a';
  ctx.fillText(`SUPER COMBO! ${label}`, CANVAS_W / 2, 41);
}

function drawLiveComboBadge(ctx: CanvasRenderingContext2D, hits: number, side: 'p1' | 'p2') {
  if (hits < 2) return;
  const bx = side === 'p1' ? 76 : CANVAS_W - 76;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.fillStyle = '#090b12';
  ctx.fillText('HIT!', bx + 1, 74);
  ctx.fillStyle = '#fef08a';
  ctx.fillText('HIT!', bx, 73);

  ctx.font = '16px "Press Start 2P", monospace';
  ctx.fillStyle = '#7c2d12';
  ctx.fillText(`${hits}`, bx + 2, 95);
  ctx.fillStyle = '#facc15';
  ctx.fillText(`${hits}`, bx, 93);

  ctx.font = '7px "Press Start 2P", monospace';
  ctx.fillStyle = '#090b12';
  ctx.fillText('COMBO!', bx + 1, 106);
  ctx.fillStyle = '#fb923c';
  ctx.fillText('COMBO!', bx, 105);
  ctx.restore();
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingTextVfx[]) {
  ctx.textAlign = 'center';
  texts.forEach((ft) => {
    const progress = ft.age / ft.maxAge;
    const alpha = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;
    ctx.globalAlpha = Math.max(0, alpha);

    const fontSize = Math.round(9 * ft.scale);
    ctx.font = `${fontSize}px "Press Start 2P", monospace`;
    ctx.fillStyle = '#090b12';
    ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));

    if (ft.subtext) {
      ctx.font = '6px "Press Start 2P", monospace';
      ctx.fillStyle = '#090b12';
      ctx.fillText(ft.subtext, Math.round(ft.x) + 1, Math.round(ft.y) + 11);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(ft.subtext, Math.round(ft.x), Math.round(ft.y) + 10);
    }
  });
  ctx.globalAlpha = 1;
}

function drawCenterBanner(ctx: CanvasRenderingContext2D, text: string, subtext?: string | null) {
  px(ctx, 0, 82, CANVAS_W, 56, 'rgba(9, 11, 20, 0.85)');
  px(ctx, 0, 82, CANVAS_W, 2, '#facc15');
  px(ctx, 0, 136, CANVAS_W, 2, '#facc15');

  ctx.textAlign = 'center';
  ctx.font = '17px "Press Start 2P", monospace';
  ctx.fillStyle = '#7c2d12';
  ctx.fillText(text, CANVAS_W / 2 + 2, 115 + 2);
  ctx.fillStyle = '#facc15';
  ctx.fillText(text, CANVAS_W / 2, 115);

  if (subtext) {
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(subtext, CANVAS_W / 2, 130);
  }
}

export function renderBattleScene(ctx: CanvasRenderingContext2D, scene: RenderSceneState, nowMs: number) {
  ctx.imageSmoothingEnabled = false;
  ctx.save();

  if (scene.screenShake > 0.1) {
    const sx = Math.round((Math.random() - 0.5) * scene.screenShake * 10);
    const sy = Math.round((Math.random() - 0.5) * scene.screenShake * 6);
    ctx.translate(sx, sy);
  }

  // 1. Multi-layer Parallax Arena with Animated Crowd
  drawStageBackground(ctx, scene.stageId, scene.time, scene.camX, scene.crowdCheerTimer);

  // 2. Super Combo Flash
  if (scene.superFlashTimer > 0 && scene.superFlashOwner) {
    drawSuperComboFlash(
      ctx,
      scene.superFlashOwner,
      scene.superFlashTimer,
      scene.superFlashLabel,
      scene.p1.x,
      scene.p2.x
    );
  }

  // 3. Tag Assist Strikers
  if (scene.assists.length > 0) {
    drawAssists(ctx, scene.assists, scene.time);
  }

  // 4. Fighters / Windows Server Rack
  drawFighter(ctx, scene.p1, scene.time, nowMs);
  if (scene.isBonusRack) {
    drawWindowsServerRack(ctx, scene.rackHp, scene.rackMaxHp, scene.time, scene.rackHitFlash, scene.rackShake, scene.rackTheme);
  } else {
    drawFighter(ctx, scene.p2, scene.time, nowMs, scene.opponentSkin);
  }

  // 5. Projectiles, Particles & Floating Damage/Callout Text
  drawProjectiles(ctx, scene.projectiles, scene.time);
  drawParticles(ctx, scene.particles);
  drawFloatingTexts(ctx, scene.floatingTexts);

  // 5b. VFX sprite par événement de combat (lot 16/12, un effet max par événement)
  updateCombatEventVfx(scene, nowMs);
  drawCombatEventVfx(ctx, nowMs);

  // 6. Live Arcade Hit Combo Counters
  if (scene.p1.comboHits >= 2 && scene.p1.comboResetAt > nowMs) {
    drawLiveComboBadge(ctx, scene.p1.comboHits, 'p1');
  }
  if (!scene.isBonusRack && scene.p2.comboHits >= 2 && scene.p2.comboResetAt > nowMs) {
    drawLiveComboBadge(ctx, scene.p2.comboHits, 'p2');
  }

  ctx.restore();

  if (scene.bannerText) {
    drawCenterBanner(ctx, scene.bannerText, scene.bannerSubtext);
  }
}

export function renderFighterPortraitCanvas(ctx: CanvasRenderingContext2D, fighterId: FighterId, size = 64) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  const bgMap: Record<FighterId, [string, string]> = {
    linus: ['#7c2d12', '#c2410c'],
    tux: ['#2e1065', '#4c1d95'],
    stallman: ['#1e3a8a', '#0f172a'],
    redhat: ['#450a0a', '#7f1d1d'],
    arch: ['#0c4a6e', '#083344'],
    debian: ['#7c2d12', '#9a3412'],
    ballmer: ['#991b1b', '#dc2626'],
    clippy: ['#334155', '#475569'],
    bsod: ['#1d4ed8', '#2563eb'],
    explorer: ['#1e3a8a', '#334155'],
    cortana: ['#1e1b4b', '#1d4ed8'],
    gates: ['#0c4a6e', '#1e3a8a'],
  };
  const [c1, c2] = bgMap[fighterId];
  px(ctx, 0, 0, size, size, c1);
  for (let y = 0; y < size; y += 8) {
    px(ctx, 0, y, size, 4, c2);
  }

  ctx.save();
  ctx.translate(size / 2, size + (fighterId === 'gates' ? 32 : 26));
  ctx.scale(size / 68, size / 68);
  drawFighterSpriteById(ctx, fighterId, 0.4, 0, false, false, false, false);
  ctx.restore();
}

export function renderFullBodyFighterCanvas(
  ctx: CanvasRenderingContext2D,
  fighterId: FighterId,
  width = 140,
  height = 140,
  flipX = false,
  time = 0.4
) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height - 16);
  ctx.scale((flipX ? -1 : 1) * (height / 112), height / 112);
  drawFighterSpriteById(ctx, fighterId, time, Math.round(Math.sin(time * 5) * 1.2), false, false, false, false);
  ctx.restore();
}

export function renderWindowsRackPortrait(ctx: CanvasRenderingContext2D, size = 64, isBsod = false) {
  ctx.imageSmoothingEnabled = false;
  px(ctx, 0, 0, size, size, isBsod ? '#0042c7' : '#1e293b');
  px(ctx, 10, 6, size - 20, size - 12, '#475569');
  px(ctx, 14, 10, size - 28, size - 20, '#0f172a');
  px(ctx, 16, 14, size - 32, 20, isBsod ? '#0050ef' : '#0284c7');
  if (isBsod) {
    px(ctx, 20, 18, 3, 3, '#fff');
    px(ctx, 20, 24, 3, 3, '#fff');
    px(ctx, 26, 18, 3, 9, '#fff');
    px(ctx, 32, 20, 12, 2, '#bfdbfe');
  } else {
    px(ctx, 24, 18, 6, 6, '#ef4444');
    px(ctx, 32, 18, 6, 6, '#22c55e');
    px(ctx, 24, 26, 6, 6, '#3b82f6');
    px(ctx, 32, 26, 6, 6, '#facc15');
  }
}

export function renderStageThumbnail(ctx: CanvasRenderingContext2D, stageId: StageId) {
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.scale(ctx.canvas.width / CANVAS_W, ctx.canvas.height / CANVAS_H);
  drawStageBackground(ctx, stageId, 1.2, 0, 1);
  if (stageId === 'windows_rack') {
    drawWindowsServerRack(ctx, 45, 100, 1.2, 0, 0);
  }
  ctx.restore();
}

export function getDomainColor(domain: CommandDomain): string {
  switch (domain) {
    case 'network':
      return '#38bdf8';
    case 'system':
      return '#fb923c';
    case 'text':
      return '#4ade80';
    case 'monitoring':
      return '#c084fc';
  }
}
