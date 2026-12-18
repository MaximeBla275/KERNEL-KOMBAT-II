// Géométrie partagée des objets au sol. Une silhouette haute n'est pas une hitbox.
export const WORLD_PLAYER_RADIUS = 10;
export interface FloorFootprint { left: number; top: number; right: number; bottom: number }

export function readFloorFootprint(type: string, x: number, y: number, properties: Record<string, unknown>): FloorFootprint | null {
  const { solidWidth: w, solidDepth: d } = properties;
  if (type !== 'decor' || typeof w !== 'number' || typeof d !== 'number' ||
    !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(w) || !Number.isFinite(d) ||
    w <= 0 || d <= 0 || w > 512 || d > 512) return null;
  return { left: x - w / 2, top: y - d, right: x + w / 2, bottom: y };
}

/** Cercle + rectangle exact : les coins ne forment pas un carré invisible. Le contact compte comme obstacle. */
export function touchesFloorObject(objects: readonly FloorFootprint[] | undefined, x: number, y: number, radius: number): boolean {
  return objects?.some(o => {
    const dx = Math.max(o.left - x, 0, x - o.right), dy = Math.max(o.top - y, 0, y - o.bottom);
    return dx * dx + dy * dy <= radius * radius;
  }) ?? false;
}
