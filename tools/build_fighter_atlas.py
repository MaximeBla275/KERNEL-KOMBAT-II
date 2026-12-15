#!/usr/bin/env python3
"""Assemble un atlas de combattant 128x128 normalisé à partir de planches découpées
par tools/cut_sprites.py (public/assets/sprites/<name>/<name>.json + sheet.png).

Chaque cellule source est : détourée (alpha), recadrée sur son bbox, mise à l'échelle
(au plus 128 px de large et 120 px de haut, sans jamais rogner) puis posée dans une case
128x128 avec les pieds à y=120 et le centre du corps à x=64. Le perso regarde à droite ;
le miroir est fait par le moteur (ctx.scale(facing, 1)).

Usage:
  python tools/build_fighter_atlas.py --name tux_mage --spec tools/tux_mage_atlas_spec.json

Spec JSON:
  {"frame": 128, "feetY": 120, "centerX": 64,
   "anims": [{"tag": "idle", "cells": [{"sheet": "tux_mage_a", "row": 0, "col": 0}, ...]},
             ...]}

Sortie: public/assets/sprites/<name>/sheet.png + <name>.json (manifeste, une rangée par tag).
Vérifie que chaque frame tient dans sa case (chapeau/cape non rognés) -> erreur sinon.
"""
import argparse
import json
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cut_sprites import OUT  # public/assets/sprites (sortie finale, servie au jeu)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Planches intermédiaires (sources de build, hors public/ pour ne pas alourdir le build) :
SRC_DIRS = [os.path.join(ROOT, 'assets-src', 'sprites'), OUT]


def load_sheet(name):
    base = next((os.path.join(d, name) for d in SRC_DIRS if os.path.isdir(os.path.join(d, name))), None)
    if base is None:
        raise SystemExit(f'planche introuvable dans {SRC_DIRS}: {name}')
    with open(os.path.join(base, name + '.json'), encoding='utf-8') as f:
        manifest = json.load(f)
    img = Image.open(os.path.join(base, manifest['image'])).convert('RGBA')
    return manifest, img


def cell_image(manifest, img, row, col):
    fw, fh = manifest['frameW'], manifest['frameH']
    x, y = col * fw, row * fh
    return img.crop((x, y, x + fw, y + fh))


def normalize(cell, frame, feet_y, center_x):
    """Bbox alpha -> mise à l'échelle dans la case, pieds à feet_y, centre à center_x."""
    bbox = cell.getbbox()  # (x0, y0, x1, y1) sur l'alpha
    if bbox is None:
        return Image.new('RGBA', (frame, frame), (0, 0, 0, 0))
    cropped = cell.crop(bbox)
    w, h = cropped.size
    # échelle max sans rogner : largeur <= frame, hauteur <= feet_y (le haut reste >= 0)
    scale = min(frame / w, feet_y / h, 1.0)
    nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
    resized = cropped.resize((nw, nh), Image.NEAREST)
    out = Image.new('RGBA', (frame, frame), (0, 0, 0, 0))
    dx = round(center_x - nw / 2)
    dy = feet_y - nh
    out.paste(resized, (dx, dy), resized)
    # vérification anti-rogne : tout le contenu d'origine tient dans la case
    ob = out.getbbox()
    if ob is None or ob[0] < 0 or ob[1] < 0 or ob[2] > frame or ob[3] > frame:
        raise SystemExit(f'ERREUR: frame rognée (bbox {ob} hors case {frame}) — chapeau/cape coupé ?')
    return out, (w, h, round(scale, 4), nw, nh)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--name', required=True)
    ap.add_argument('--spec', required=True)
    args = ap.parse_args()

    with open(args.spec, encoding='utf-8') as f:
        spec = json.load(f)
    frame = int(spec.get('frame', 128))
    feet_y = int(spec.get('feetY', 120))
    center_x = int(spec.get('centerX', 64))

    sheets = {}
    rows = []  # (tag, [frames])
    for anim in spec['anims']:
        tag = anim['tag']
        frames = []
        for cell in anim['cells']:
            sheet = cell['sheet']
            if sheet not in sheets:
                sheets[sheet] = load_sheet(sheet)
            manifest, img = sheets[sheet]
            c = cell_image(manifest, img, cell['row'], cell['col'])
            norm, info = normalize(c, frame, feet_y, center_x)
            print(f'  {tag}: {sheet} r{cell["row"]}c{cell["col"]}  src {info[0]}x{info[1]} -> {info[3]}x{info[4]} (x{info[2]})')
            frames.append(norm)
        rows.append((tag, frames))

    cols = max(len(frames) for _, frames in rows)
    rows_n = len(rows)
    atlas = Image.new('RGBA', (cols * frame, rows_n * frame), (0, 0, 0, 0))
    manifest = {
        'name': args.name,
        'image': 'sheet.png',
        'frameW': frame,
        'frameH': frame,
        'cols': cols,
        'rows': rows_n,
        'frames': [],
        'tags': {},
    }
    i = 0
    for r, (tag, frames) in enumerate(rows):
        manifest['tags'][tag] = {'from': r * cols, 'to': r * cols + len(frames) - 1}
        for c, fimg in enumerate(frames):
            atlas.paste(fimg, (c * frame, r * frame), fimg)
            manifest['frames'].append({'i': i, 'x': c * frame, 'y': r * frame, 'w': frame, 'h': frame})
            i += 1
    # complète les cases vides de chaque rangée pour que frames == cols*rows
    while len(manifest['frames']) < cols * rows_n:
        c = len(manifest['frames']) % cols
        r = len(manifest['frames']) // cols
        manifest['frames'].append({'i': len(manifest['frames']), 'x': c * frame, 'y': r * frame, 'w': frame, 'h': frame})

    out_dir = os.path.join(OUT, args.name)
    os.makedirs(out_dir, exist_ok=True)
    atlas.save(os.path.join(out_dir, 'sheet.png'))
    with open(os.path.join(out_dir, args.name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print(f'{os.path.relpath(out_dir, os.path.dirname(OUT))}: atlas {cols}x{rows_n} cases de {frame}px, tags={list(manifest["tags"])}')


if __name__ == '__main__':
    main()
