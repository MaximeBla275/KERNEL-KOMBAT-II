#!/usr/bin/env python3
"""Tileset 32 px générique pour le monde « Parc » (docs/FORMAT-MONDE-PARC-2026-12-16.md § 2).

Usage:
  python tools/make_tileset.py <planche_source.png> <theme> [--cols N] [--rows M]
      [--tile 32] [--collides 3,7,9] [--names id=nom,id=nom,...] [--magenta]

Produit :
- public/assets/maps/tilesets/<theme>.png   (grille tile x tile, cases vides transparentes)
- public/assets/maps/tilesets/<theme>.tsj   (columns/tilecount, propriete collides=true sur --collides)
- docs/images/tileset-<theme>-strip.png     (planche etiquettee id -> nom, pour revue)

Le fond magenta (255,0,255) est keye en transparent si --magenta (les tuiles de sol doivent
rester opaques : ne pas passer --magenta pour un tileset de sol).
"""
import argparse, json, os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TS_DIR = os.path.join(ROOT, 'public', 'assets', 'maps', 'tilesets')
DOC_IMG = os.path.join(ROOT, 'docs', 'images')


def key_magenta(im):
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 195 and g < 60 and b > 195:
                px[x, y] = (r, g, b, 0)
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('source')
    ap.add_argument('theme')
    ap.add_argument('--cols', type=int, default=0, help='0 = auto (largeur / tile)')
    ap.add_argument('--rows', type=int, default=0)
    ap.add_argument('--tile', type=int, default=32)
    ap.add_argument('--collides', default='', help='ids bloques, ex. 3,7,9')
    ap.add_argument('--names', default='', help='id=nom,... (sinon tuile_<id>)')
    ap.add_argument('--magenta', action='store_true')
    args = ap.parse_args()

    os.makedirs(TS_DIR, exist_ok=True)
    os.makedirs(DOC_IMG, exist_ok=True)

    src = Image.open(args.source).convert('RGBA')
    if args.magenta:
        src = key_magenta(src)
    t = args.tile
    cols = args.cols or max(1, src.width // t)
    rows = args.rows or max(1, src.height // t)
    count = cols * rows

    out = Image.new('RGBA', (cols * t, rows * t), (0, 0, 0, 0))
    for r in range(rows):
        for c in range(cols):
            cell = src.crop((c * t, r * t, (c + 1) * t, (r + 1) * t))
            out.paste(cell, (c * t, r * t), cell)

    names = {}
    for pair in filter(None, args.names.split(',')):
        k, v = pair.split('=', 1)
        names[int(k)] = v
    collides = {int(x) for x in filter(None, args.collides.split(','))}

    png = os.path.join(TS_DIR, f'{args.theme}.png')
    out.save(png)
    tsj = {
        'columns': cols,
        'image': f'{args.theme}.png',
        'imagewidth': cols * t,
        'imageheight': rows * t,
        'margin': 0,
        'name': args.theme,
        'spacing': 0,
        'tilecount': count,
        'tileheight': t,
        'tilewidth': t,
        'type': 'tileset',
        'tiles': [
            {'id': i, 'properties': [{'name': 'collides', 'type': 'bool', 'value': True}]}
            if i in collides else {'id': i}
            for i in range(count)
        ],
    }
    with open(os.path.join(TS_DIR, f'{args.theme}.tsj'), 'w', encoding='utf-8') as f:
        json.dump(tsj, f, ensure_ascii=False, indent=1)

    # planche de revue etiquettee
    strip = Image.new('RGB', (cols * (t + 46), rows * (t + 18)), (24, 24, 32))
    d = ImageDraw.Draw(strip)
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            cell = out.crop((c * t, r * t, (c + 1) * t, (r + 1) * t))
            bg = Image.new('RGBA', (t, t), (200, 200, 210, 255))
            bg.alpha_composite(cell)
            strip.paste(bg.convert('RGB'), (c * (t + 46) + 46, r * (t + 18) + 16))
            d.text((c * (t + 46) + 2, r * (t + 18) + 2), f'id {i}: {names.get(i, f"tuile_{i}")}' + (' [collides]' if i in collides else ''), fill=(255, 255, 0))
    strip.save(os.path.join(DOC_IMG, f'tileset-{args.theme}-strip.png'))
    print(f'OK {args.theme}: {cols}x{rows} tuiles {t}px -> {png} + .tsj + strip (collides={sorted(collides)})')


if __name__ == '__main__':
    main()
