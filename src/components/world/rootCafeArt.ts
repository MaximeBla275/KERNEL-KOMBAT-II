import type { ClientMap } from '../../shared/world/tmj';

function stepRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, corner: number) {
  ctx.fillRect(x + corner, y, w - corner * 2, h);
  ctx.fillRect(x, y + corner, corner, h - corner * 2);
  ctx.fillRect(x + w - corner, y + corner, corner, h - corner * 2);
}

/** Warm arcade floor accents that carry no gameplay or collision properties. */
export function drawCafeFloor(ctx: CanvasRenderingContext2D, map: ClientMap) {
  ctx.save();
  for (const object of map.objects) {
    if (object.type !== 'table') continue;
    const x = object.x - 39, y = object.y - 20;
    const w = object.width + 78, h = object.height + 66;
    ctx.fillStyle = '#281b28';
    stepRect(ctx, x + 3, y + 5, w, h, 9);
    ctx.fillStyle = '#b28a5d';
    stepRect(ctx, x, y, w, h, 9);
    ctx.fillStyle = '#6e5053';
    stepRect(ctx, x + 3, y + 3, w - 6, h - 6, 8);
    ctx.fillStyle = '#36424a';
    stepRect(ctx, x + 7, y + 7, w - 14, h - 14, 6);
    ctx.fillStyle = '#304749';
    stepRect(ctx, x + 11, y + 11, w - 22, h - 22, 6);
    ctx.fillStyle = '#456062';
    for (let dx = 18; dx < w - 18; dx += 14) {
      ctx.fillRect(x + dx, y + 12, 4, 2);
      ctx.fillRect(x + dx, y + h - 14, 4, 2);
    }
    ctx.fillStyle = '#d7a674';
    for (const dx of [11, w - 15]) {
      ctx.fillRect(x + dx, y + 10, 4, 4);
      ctx.fillRect(x + dx, y + h - 14, 4, 4);
    }
  }

  // Les bandes de cuivre reprennent l’axe des portes, sans créer un autre passage.
  const exits = map.objects.filter(o => o.type === 'door');
  const north = exits.find(o => o.y === 0);
  const south = exits.find(o => o.y > map.height * map.tileH / 2);
  if (north && south && north.x === south.x && north.width === south.width) {
    const bottom = south.y + south.height;
    const offset = north.x + north.width / 2;
    ctx.fillStyle = 'rgba(217,165,102,.46)';
    for (const x of [offset - 36, offset + 34]) {
      ctx.fillRect(x, north.height, 2, bottom - north.height * 2);
    }
    ctx.fillStyle = 'rgba(182,140,99,.25)';
    for (let y = north.height + 12; y < south.y; y += 64) {
      ctx.fillRect(offset - 37, y, 4, 4);
      ctx.fillRect(offset + 33, y, 4, 4);
    }
  }
  ctx.restore();
}

export function drawCafeContactShadow(ctx: CanvasRenderingContext2D, x: number, foot: number, span: number) {
  const w = Math.round(span * .82);
  ctx.fillStyle = 'rgba(24,22,32,.32)';
  stepRect(ctx, Math.round(x - w / 2) + 2, Math.round(foot - 5), w, 9, 4);
}
