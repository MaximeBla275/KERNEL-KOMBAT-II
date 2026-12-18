// Manifeste de planche de sprites (généré par tools/cut_sprites.py).
// Module PUR : aucune dépendance DOM/fs/réseau — testable des deux côtés (client + serveur).
import { z } from 'zod';

export const SpriteFrame = z.strictObject({
  i: z.number().int().min(0),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});

export const SpriteTag = z.strictObject({
  from: z.number().int().min(0),
  to: z.number().int().min(0),
});

export const SpriteManifest = z.strictObject({
  name: z.string().min(1),
  image: z.string().min(1),
  frameW: z.number().int().min(1),
  frameH: z.number().int().min(1),
  cols: z.number().int().min(1),
  rows: z.number().int().min(1),
  frames: z.array(SpriteFrame),
  tags: z.record(z.string(), SpriteTag),
});

export type SpriteManifest = z.infer<typeof SpriteManifest>;
export type SpriteFrame = z.infer<typeof SpriteFrame>;
export type SpriteTag = z.infer<typeof SpriteTag>;

/** Valide un manifeste (JSON lu depuis public/assets/sprites/<name>/<name>.json). */
export function parseManifest(json: unknown): SpriteManifest {
  const r = SpriteManifest.safeParse(json);
  if (!r.success) {
    throw new Error('Manifeste de sprites invalide: ' + r.error.issues[0]?.message);
  }
  const m = r.data;
  if (m.frames.length !== m.cols * m.rows) {
    throw new Error(`Manifeste ${m.name}: ${m.frames.length} frames != ${m.cols}x${m.rows}`);
  }
  for (const f of m.frames) {
    if (f.x + f.w > m.frameW * m.cols || f.y + f.h > m.frameH * m.rows) {
      throw new Error(`Manifeste ${m.name}: frame ${f.i} hors limites`);
    }
  }
  for (const [tag, t] of Object.entries(m.tags)) {
    if (t.from > t.to || t.to >= m.frames.length) {
      throw new Error(`Manifeste ${m.name}: tag "${tag}" hors limites`);
    }
  }
  return m;
}

export function frameCount(m: SpriteManifest): number {
  return m.frames.length;
}

/** Frame d'indice i (clampée). */
export function frameAt(m: SpriteManifest, i: number): SpriteFrame {
  return m.frames[Math.max(0, Math.min(m.frames.length - 1, Math.round(i)))];
}

/** Frames d'un tag (ex. "down" -> rangée de marche vers le bas). */
export function tagFrames(m: SpriteManifest, tag: string): SpriteFrame[] {
  const t = m.tags[tag];
  if (!t) return [];
  return m.frames.slice(t.from, t.to + 1);
}

/**
 * Frame à afficher pour un avatar du monde (pur, testable) — H3.
 * Assis (`facing` renseigné) : **une seule pose fixe par orientation**, choisie visuellement
 * (1ʳᵉ case du tag `sit_left`/`sit_right`) — aucune dépendance au temps, aucune animation.
 * Debout : marche = cycle des frames de la direction (~8 img/s) ; repos = 1ʳᵉ frame.
 */
export function worldAvatarFrame(
  m: SpriteManifest,
  opts: { dir: 'up' | 'down' | 'left' | 'right'; anim: string; facing?: 'left' | 'right'; now: number }
): number {
  if (opts.facing) {
    const t = m.tags[opts.facing === 'left' ? 'sit_left' : 'sit_right'];
    return t ? t.from : 0;
  }
  // état borne arcade (type/cheer) : gestes de jeu si la planche les fournit, selon l'orientation
  if (opts.anim === 'type' || opts.anim === 'cheer') {
    const side = opts.dir === 'left' ? 'arcade_left' : 'arcade_right';
    const ta = m.tags[side];
    if (ta) return ta.from + (Math.floor(opts.now / 120) % Math.max(1, ta.to - ta.from + 1));
  }
  const t = m.tags[opts.dir];
  const from = t?.from ?? 0;
  const n = t ? t.to - t.from + 1 : 1;
  const moving = opts.anim === 'walk' || opts.anim === 'run';
  return moving ? from + (Math.floor(opts.now / 120) % Math.max(1, n)) : m.tags['idle_' + opts.dir]?.from ?? from;
}
