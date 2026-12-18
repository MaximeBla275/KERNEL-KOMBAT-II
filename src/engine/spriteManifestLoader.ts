// Loader runtime des manifestes de sprites (public/assets/sprites/<name>/).
// Partie DOM : fetch du JSON + chargement de l'image + drawImage d'une frame.
import { frameAt, parseManifest, type SpriteManifest } from '../shared/spritesManifest.ts';

const cache = new Map<string, { manifest: SpriteManifest; image: HTMLImageElement }>();

/** Charge (et met en cache) le manifeste + la planche d'un perso. */
export async function loadSpriteSheet(name: string): Promise<{ manifest: SpriteManifest; image: HTMLImageElement }> {
  const hit = cache.get(name);
  if (hit) return hit;
  const base = `/assets/sprites/${name}`;
  const res = await fetch(`${base}/${name}.json`);
  if (!res.ok) throw new Error(`Manifeste introuvable: ${base}/${name}.json`);
  const manifest = parseManifest(await res.json());
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Planche introuvable: ${base}/${manifest.image}`));
    img.src = `${base}/${manifest.image}`;
  });
  const entry = { manifest, image };
  cache.set(name, entry);
  return entry;
}

export type SpriteCrop = [x: number, y: number, width: number, height: number];

/** Dessine la frame i de la planche dans le canvas (taille destination dw x dh). */
export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  sheet: { manifest: SpriteManifest; image: HTMLImageElement },
  i: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  crop?: SpriteCrop
): void {
  const f = frameAt(sheet.manifest, i);
  const [x, y, w, h] = crop && crop[0] >= 0 && crop[1] >= 0 && crop[2] > 0 && crop[3] > 0
    && crop[0] + crop[2] <= f.w && crop[1] + crop[3] <= f.h ? crop : [0, 0, f.w, f.h];
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet.image, f.x + x, f.y + y, w, h, dx, dy, dw, dh);
}
