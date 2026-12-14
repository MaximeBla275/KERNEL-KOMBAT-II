#!/usr/bin/env python3
"""Détecte la grille de cellules d'une spritesheet "blueprint" (bordures claires
sur fond bleu foncé) et génère la config TS des boxes normalisées par pose.

Usage: python tools/detect_sheet_grid.py <image> [--overlay out.png]
"""
import json
import sys

import numpy as np
from PIL import Image, ImageDraw

BRIGHT = 110          # seuil de "clair" (bordures de cellules, JPEG assombrit)
MIN_H_RUN = 1500      # traits horizontaux pleine largeur = séparateurs de rangées (px)
MIN_V_RUN_FRAC = 0.7  # un trait vertical de cellule couvre ~ toute la hauteur de bande
MIN_BAND_H = 60       # hauteur min d'une rangée (px)
MIN_CELL_W = 80       # largeur min d'une cellule (px)
MIN_CELLS = 2         # une rangée utile a au moins 2 cellules


def max_runs(line):
    """Retourne la plus longue séquence de True dans un vecteur 1D bool."""
    if not line.any():
        return 0
    d = np.diff(np.concatenate(([0], line.view(np.int8), [0])))
    starts = np.flatnonzero(d == 1)
    ends = np.flatnonzero(d == -1)
    return int((ends - starts).max())


def group_lines(ys):
    groups = []
    for y in ys:
        if groups and y - groups[-1][-1] <= 2:
            groups[-1].append(y)
        else:
            groups.append([y])
    return [int(np.mean(g)) for g in groups]


def detect(path):
    img = Image.open(path).convert('L')
    a = np.asarray(img)
    bright = a > BRIGHT
    h_lines = group_lines([y for y in range(a.shape[0]) if max_runs(bright[y]) >= MIN_H_RUN])
    rows = []
    for y0, y1 in zip(h_lines, h_lines[1:]):
        if y1 - y0 < MIN_BAND_H:
            continue
        band = bright[y0:y1]
        min_v = (y1 - y0) * MIN_V_RUN_FRAC
        v_lines = group_lines([x for x in range(a.shape[1]) if max_runs(band[:, x]) >= min_v])
        cells = []
        for x0, x1 in zip(v_lines, v_lines[1:]):
            if x1 - x0 >= MIN_CELL_W:
                cells.append((x0, x1))
        if len(cells) >= MIN_CELLS:
            rows.append({'y0': y0, 'y1': y1, 'cells': cells})
    return a.shape[1], a.shape[0], rows


def row_boxes(W, H, row, which=None):
    cells = row['cells'] if which is None else [row['cells'][which]]
    return [[x0 / W, row['y0'] / H, (x1 - x0) / W, (row['y1'] - row['y0']) / H] for x0, x1 in cells]


def pose_map(W, H, rows):
    n = len(rows)

    def r(idx):
        return rows[min(idx, n - 1)]

    if n >= 7:  # sheet "base": idle, walk, crouch/block, melee, projectile, parry, hurt/ko, intro/victory
        return {
            'idle': row_boxes(W, H, r(0)),
            'jab': row_boxes(W, H, r(3)),
            'attack': row_boxes(W, H, r(4)),
            'shield': row_boxes(W, H, r(5)),
            'hit': row_boxes(W, H, r(6)),
            'ko': row_boxes(W, H, r(6), which=-1),
            'victory': row_boxes(W, H, r(7)),
        }
    if n >= 5:  # sheet "expansion": special, grab, aerial, defensive, special2, ultimate
        return {
            'idle': row_boxes(W, H, r(0)),
            'jab': row_boxes(W, H, r(0)),
            'attack': row_boxes(W, H, r(5)),
            'shield': row_boxes(W, H, r(3)),
            'hit': row_boxes(W, H, r(3)),
            'ko': row_boxes(W, H, r(5), which=-1),
            'victory': row_boxes(W, H, r(5), which=-1),
        }
    r0 = row_boxes(W, H, r(0))
    last = row_boxes(W, H, r(n - 1))
    return {
        'idle': r0, 'jab': r0, 'attack': last, 'shield': r0,
        'hit': last, 'ko': row_boxes(W, H, r(n - 1), which=-1),
        'victory': row_boxes(W, H, r(n - 1), which=-1),
    }


def main():
    path = sys.argv[1]
    W, H, rows = detect(path)
    print(json.dumps({'file': path, 'size': [W, H], 'rows': len(rows),
                      'cellsPerRow': [len(r['cells']) for r in rows]}))
    if '--overlay' in sys.argv:
        img = Image.open(path).convert('RGB')
        d = ImageDraw.Draw(img)
        for r in rows:
            d.rectangle([0, r['y0'], W, r['y1']], outline=(255, 0, 0))
            for x0, x1 in r['cells']:
                d.rectangle([x0, r['y0'], x1, r['y1']], outline=(0, 255, 0))
        img.save(sys.argv[sys.argv.index('--overlay') + 1])
    if '--json' in sys.argv:
        print(json.dumps(pose_map(W, H, rows)))


if __name__ == '__main__':
    main()
