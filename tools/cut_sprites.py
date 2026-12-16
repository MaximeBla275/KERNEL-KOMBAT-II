#!/usr/bin/env python3
"""Découpe une planche de sprites (PNG avec transparence) en grille régulière et génère
le manifeste JSON consommé par le jeu (src/shared/spritesManifest.ts + loader runtime).

Cela remplace l'export Aseprite manuel (H1) : la grille est détectée automatiquement
(projection alpha) ou passée explicitement (--cols/--rows).

Usage:
  python tools/cut_sprites.py --sheet public/assets/recup/xxx.png --name tux_world --cols 6 --rows 6
  python tools/cut_sprites.py --sheet planche.png --name clippy --detect
  python tools/cut_sprites.py --sheet planche.png --name tux_world --cols 6 --rows 6 --row-tags down,left,right,up

Sortie: public/assets/sprites/<name>/sheet.png + <name>.json
"""
import argparse
import json
import os
import shutil

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'assets', 'sprites')


def detect_grid(img):
    """Détecte cols/rows par projection de l'alpha (regroupement des intervalles non vides)."""
    w, h = img.size
    a = img.getchannel('A')
    col_has = [any(a.getpixel((x, y)) > 8 for y in range(h)) for x in range(w)]
    row_has = [any(a.getpixel((x, y)) > 8 for x in range(w)) for y in range(h)]

    def runs(flags):
        out, start = [], None
        for i, f in enumerate(flags):
            if f and start is None:
                start = i
            elif not f and start is not None:
                out.append((start, i - 1))
                start = None
        if start is not None:
            out.append((start, len(flags) - 1))
        return out

    cols = runs(col_has)
    rows = runs(row_has)
    return len(cols), len(rows), cols, rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--sheet', required=True)
    ap.add_argument('--name', required=True)
    ap.add_argument('--cols', type=int)
    ap.add_argument('--rows', type=int)
    ap.add_argument('--detect', action='store_true')
    ap.add_argument('--row-tags', default='',
                    help='tags séparés par des virgules, un par rangée (ex: down,left,right,up)')
    ap.add_argument('--out-dir', default=OUT,
                    help="dossier de sortie (défaut public/assets/sprites ; mettre assets-src/sprites pour une planche intermédiaire hors build)")
    ap.add_argument('--key-magenta', action='store_true',
                    help='rend transparent le fond magenta #FF00FF (planches générées)')
    ap.add_argument('--align-feet', action='store_true',
                    help='aligne le bas du contenu de chaque case sur le bas de la case et centre en x (pieds stables, pas de glissement)')
    args = ap.parse_args()

    img = Image.open(args.sheet).convert('RGBA')
    w, h = img.size

    if args.key_magenta:
        px = img.load()
        for yy in range(h):
            for xx in range(w):
                r, g, b, a = px[xx, yy]
                if a > 0 and r > 195 and g < 60 and b > 195:
                    px[xx, yy] = (r, g, b, 0)

    if args.detect and not (args.cols and args.rows):
        dc, dr, cols_runs, rows_runs = detect_grid(img)
        args.cols = args.cols or dc
        args.rows = args.rows or dr
        print(f'détection: {args.cols} colonnes x {args.rows} rangées')
    if not args.cols or not args.rows:
        ap.error('préciser --cols/--rows ou --detect')

    fw, fh = w // args.cols, h // args.rows
    if fw * args.cols != w or fh * args.rows != h:
        print(f'!! taille non divisible exactement: cellules {fw}x{fh} (reste ignoré)')

    out_dir = os.path.join(args.out_dir, args.name)
    os.makedirs(out_dir, exist_ok=True)
    sheet_name = 'sheet.png'
    if args.align_feet:
        out_img = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        for r in range(args.rows):
            for c in range(args.cols):
                cell = img.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
                bbox = cell.getbbox()
                if bbox:
                    cropped = cell.crop(bbox)
                    cw, ch = cropped.size
                    if ch > fh or cw > fw:
                        cropped = cell  # ne jamais rogner : case telle quelle
                        dx, dy = 0, 0
                    else:
                        dx = (fw - cw) // 2
                        dy = max(0, fh - 2 - ch)  # pieds à 2 px du bas ; jamais négatif (case presque pleine : pas de rognage)
                    out_img.paste(cropped, (c * fw + dx, r * fh + dy), cropped)
                else:
                    out_img.paste(cell, (c * fw, r * fh), cell)
        out_img.save(os.path.join(out_dir, sheet_name))
    else:
        # /!\ ne PAS recopier le PNG original : le keying fait en mémoire sur `img`
        # doit être sauvegardé (alpha écrite), sinon --key-magenta sans --align-feet
        # perd la transparence.
        img.save(os.path.join(out_dir, sheet_name))

    frames = []
    for r in range(args.rows):
        for c in range(args.cols):
            frames.append({'i': r * args.cols + c, 'x': c * fw, 'y': r * fh, 'w': fw, 'h': fh})

    tags = {}
    row_tags = [t.strip() for t in args.row_tags.split(',') if t.strip()]
    for r in range(args.rows):
        tag = row_tags[r] if r < len(row_tags) else f'row{r}'
        tags[tag] = {'from': r * args.cols, 'to': (r + 1) * args.cols - 1}

    manifest = {
        'name': args.name,
        'image': sheet_name,
        'frameW': fw,
        'frameH': fh,
        'cols': args.cols,
        'rows': args.rows,
        'frames': frames,
        'tags': tags,
    }
    path = os.path.join(out_dir, args.name + '.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'{os.path.relpath(path, ROOT)}  {args.cols}x{args.rows} = {len(frames)} frames de {fw}x{fh}')


if __name__ == '__main__':
    main()
