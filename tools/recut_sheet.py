#!/usr/bin/env python3
"""Re-découpe une planche à grille non entière (ex. 1217x1293 en 6x6) par
composantes connexes : pour chaque rangée, prend les N plus grosses composantes
(une par case), les colle centrées/pieds-en-bas dans des cases uniformes.

Usage:
  python tools/recut_sheet.py --sheet CHEMIN --name NOM --cols 6 --rows 6 \
      [--frame-w 224] [--frame-h 256] [--out-dir assets-src/sprites]
"""
import argparse
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def components(im, y0, y1, minw, minh):
    w, h = im.size
    px = im.load()
    seen = set()
    out = []
    for y in range(y0, y1):
        for x in range(w):
            if px[x, y][3] > 10 and (x, y) not in seen:
                stack = [(x, y)]
                seen.add((x, y))
                minx = maxx = x
                miny = maxy = y
                while stack:
                    cx, cy = stack.pop()
                    minx = min(minx, cx); maxx = max(maxx, cx)
                    miny = min(miny, cy); maxy = max(maxy, cy)
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and y0 <= ny < y1 and px[nx, ny][3] > 10 and (nx, ny) not in seen:
                                seen.add((nx, ny))
                                stack.append((nx, ny))
                out.append((minx, miny, maxx + 1, maxy + 1))
    return [c for c in out if (c[2] - c[0]) >= minw and (c[3] - c[1]) >= minh]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheet', required=True)
    ap.add_argument('--name', required=True)
    ap.add_argument('--cols', type=int, required=True)
    ap.add_argument('--rows', type=int, required=True)
    ap.add_argument('--frame-w', type=int, default=224)
    ap.add_argument('--frame-h', type=int, default=256)
    ap.add_argument('--out-dir', default=os.path.join(ROOT, 'assets-src', 'sprites'))
    ap.add_argument('--key-magenta', action='store_true')
    args = ap.parse_args()

    im = Image.open(args.sheet).convert('RGBA')
    if args.key_magenta:
        px = im.load()
        w0, h0 = im.size
        for y in range(h0):
            for x in range(w0):
                r, g, b, a = px[x, y]
                if r > 235 and g < 35 and b > 235:
                    px[x, y] = (r, g, b, 0)
    w, h = im.size
    # hauteur de rangée estimée (grille implicite) : on découpe en bandes égales
    band = h // args.rows
    fw, fh = args.frame_w, args.frame_h
    out = Image.new('RGBA', (args.cols * fw, args.rows * fh), (0, 0, 0, 0))
    for r in range(args.rows):
        cs = components(im, r * band, (r + 1) * band, minw=30, minh=30)
        cs.sort(key=lambda c: c[0])
        cs = cs[: args.cols]
        if len(cs) != args.cols:
            raise SystemExit(f'rangée {r}: {len(cs)} composantes trouvées, {args.cols} attendues')
        for c, (x0, y0, x1, y1) in enumerate(cs):
            cell = im.crop((x0, y0, x1, y1))
            cw, ch = cell.size
            out.paste(cell, (c * fw + (fw - cw) // 2, r * fh + fh - ch), cell)
    d = os.path.join(args.out_dir, args.name)
    os.makedirs(d, exist_ok=True)
    out.save(os.path.join(d, 'sheet.png'))
    man = {'name': args.name, 'image': 'sheet.png', 'frameW': fw, 'frameH': fh,
           'cols': args.cols, 'rows': args.rows,
           'frames': [{'i': i, 'x': (i % args.cols) * fw, 'y': (i // args.cols) * fh, 'w': fw, 'h': fh}
                      for i in range(args.cols * args.rows)]}
    with open(os.path.join(d, args.name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(man, f, ensure_ascii=False, indent=1)
    print(f'OK {args.name}: {d} ({args.cols}x{args.rows} cases {fw}x{fh}, recoupe par composantes)')


if __name__ == '__main__':
    main()
