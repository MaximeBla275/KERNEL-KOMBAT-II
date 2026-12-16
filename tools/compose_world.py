#!/usr/bin/env python3
"""Compose une feuille "monde" (salon) 6x6 uniforme à partir de planches découpées
(par tools/cut_sprites.py, dans assets-src/sprites ou public/assets/sprites).

Chaque cellule source est normalisée dans une case frameW x frameH : bbox alpha,
mise à l'échelle sans rogner, centrée en x, pieds (bas du contenu) en bas de case.

Usage:
  python tools/compose_world.py --name debian_world --spec tools/debian_world_spec.json

Spec JSON:
  {"name": "debian_world", "frameW": 256, "frameH": 256, "cols": 6, "rows": 6,
   "tags": [
     {"tag": "down",  "cells": [{"sheet": "deb_walk", "row": 0, "col": 0}, ...]},  # -> frames 0-5
     {"tag": "up",    "cells": [...]},   # -> 6-11
     {"tag": "left",  "cells": [...]},   # -> 12-17
     {"tag": "right", "cells": [...]},   # -> 18-23
     {"tag": "sit_left",  "cells": [{"sheet": ..., "row": 4, "col": 0, "mirror": false}]},  # -> frame 24
     {"tag": "sit_right", "cells": [{"sheet": ..., "row": 4, "col": 0, "mirror": true}]}    # -> frame 30
   ]}

Sortie: public/assets/sprites/<name>/sheet.png + <name>.json (manifeste tags from/to).
"""
import argparse
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut_sprites import OUT  # public/assets/sprites

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIRS = [os.path.join(ROOT, 'assets-src', 'sprites'), OUT]

# offset de frame de chaque tag pour une grille 6 colonnes
TAG_OFFSET = {'down': 0, 'up': 6, 'left': 12, 'right': 18, 'sit_left': 24, 'sit_right': 30}
TAG_ORDER = ['down', 'up', 'left', 'right', 'sit_left', 'sit_right']


def load_sheet(name):
    base = next((os.path.join(d, name) for d in SRC_DIRS if os.path.isdir(os.path.join(d, name))), None)
    if base is None:
        raise SystemExit(f'planche introuvable dans {SRC_DIRS}: {name}')
    with open(os.path.join(base, name + '.json'), encoding='utf-8') as f:
        manifest = json.load(f)
    img = Image.open(os.path.join(base, manifest['image'])).convert('RGBA')
    return manifest, img


def cell_image(manifest, img, row, col, mirror=False):
    fw, fh = manifest['frameW'], manifest['frameH']
    x, y = col * fw, row * fh
    cell = img.crop((x, y, x + fw, y + fh))
    if mirror:
        cell = cell.transpose(Image.FLIP_LEFT_RIGHT)
    return cell


def normalize(cell, frame_w, frame_h):
    bbox = cell.getbbox()
    if bbox is None:
        return Image.new('RGBA', (frame_w, frame_h), (0, 0, 0, 0))
    cropped = cell.crop(bbox)
    w, h = cropped.size
    scale = min(frame_w / w, frame_h / h, 1.0)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    resized = cropped.resize((nw, nh), Image.NEAREST)
    out = Image.new('RGBA', (frame_w, frame_h), (0, 0, 0, 0))
    out.paste(resized, (round((frame_w - nw) / 2), frame_h - nh), resized)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--name', required=True)
    ap.add_argument('--spec', required=True)
    args = ap.parse_args()

    with open(args.spec, encoding='utf-8') as f:
        spec = json.load(f)

    name = spec.get('name', args.name)
    fw, fh = spec['frameW'], spec['frameH']
    cols, rows = spec.get('cols', 6), spec.get('rows', 6)
    sheet = Image.new('RGBA', (cols * fw, rows * fh), (0, 0, 0, 0))
    tags = {}
    sheets = {}

    def get(sheet_name):
        if sheet_name not in sheets:
            sheets[sheet_name] = load_sheet(sheet_name)
        return sheets[sheet_name]

    for entry in spec['tags']:
        tag = entry['tag']
        off = TAG_OFFSET[tag]
        for i, c in enumerate(entry['cells']):
            manifest, img = get(c['sheet'])
            cell = cell_image(manifest, img, c['row'], c['col'], mirror=c.get('mirror', False))
            norm = normalize(cell, fw, fh)
            fi = off + i
            r, col = divmod(fi, cols)
            sheet.paste(norm, (col * fw, r * fh), norm)
        tags[tag] = {'from': off, 'to': off + len(entry['cells']) - 1}

    frames = [{'i': i, 'x': (i % cols) * fw, 'y': (i // cols) * fh, 'w': fw, 'h': fh}
              for i in range(cols * rows)]
    manifest = {'name': name, 'image': 'sheet.png', 'frameW': fw, 'frameH': fh,
                'cols': cols, 'rows': rows, 'frames': frames, 'tags': tags}

    outdir = os.path.join(OUT, name)
    os.makedirs(outdir, exist_ok=True)
    sheet.save(os.path.join(outdir, 'sheet.png'))
    with open(os.path.join(outdir, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'OK {name}: {outdir} tags={ {k: (v["from"], v["to"]) for k, v in tags.items()} }')


if __name__ == '__main__':
    main()
