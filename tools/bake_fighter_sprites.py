#!/usr/bin/env python3
"""Bake les spritesheets "dessins" (public/assets/{chars,aistudio}) en atlas PNG
par personnage, prêts à l'emploi côté client (aucun flood-fill au runtime).

- lit la grille de cellules de chaque planche (voir detect_sheet_grid.detect)
- découpe chaque cellule (bordure rognée), retire le fond bleu-gris par
  flood-fill depuis les bords (distance couleur au fond, sans attrape-tout
  "bleu ardoise" qui mangeait les persos sombres), efface l'étiquette de
  rangée en haut à gauche
- écrit public/assets/sprites/<fighter>.png (96px par frame, une rangée par
  pose) + src/data/fighterSprites.ts (boxes des frames par pose)
- écrit une planche de vérif tools/fighter_sprites_check.jpg

Usage: python tools/bake_fighter_sprites.py
"""

import json
import os
import shutil
import sys
from collections import deque

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from detect_sheet_grid import detect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHARS = os.path.join(ROOT, 'public', 'assets', 'chars')
AISTUDIO = os.path.join(ROOT, 'public', 'assets', 'aistudio')
OUT_SPRITES = os.path.join(ROOT, 'public', 'assets', 'sprites')
OUT_TS = os.path.join(ROOT, 'src', 'data', 'fighterSprites.ts')
CHECK = os.path.join(ROOT, 'tools', 'fighter_sprites_check.jpg')

FRAME = 96
POSES = ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']

# fighter -> (fichier source, lignes de la planche lues sur les étiquettes)
#   'last' = dernière cellule de la rangée
SRC = {
    'linus': ('linus.jpg', {  # aistudio: LINUS TORVALDS - FIGHTING GAME SPRITESHEET
        'idle': 0, 'jab': 3, 'attack': 4, 'shield': 2, 'hit': 5, 'ko': (5, 'last'), 'victory': 6}),
    'tux': ('tux.jpg', {  # aistudio: TUX THE WIZARD - FIGHTING GAME SPRITESHEET
        'idle': 0, 'jab': 3, 'attack': 4, 'shield': 2, 'hit': 6, 'ko': (6, 'last'), 'victory': 7}),
    'arch': ('arch.jpg', {  # BASE COMBAT: idle, walk, dash, crouch/block, melee, projectile, hurt, victory
        'idle': 0, 'jab': 4, 'attack': 5, 'shield': 3, 'hit': 6, 'ko': (6, 'last'), 'victory': 7}),
    'gates': ('gates.jpg', {  # BASE COMBAT boss: idle, hover, shield, melee, projectile, hurt, victory
        'idle': 0, 'jab': 3, 'attack': 4, 'shield': 2, 'hit': 5, 'ko': (5, 'last'), 'victory': 6}),
    'stallman': ('stallman.jpg', {  # SPECIAL & ULTIMATE (7 rangées)
        'idle': 0, 'jab': 1, 'attack': 5, 'shield': 4, 'hit': 4, 'ko': (5, 'last'), 'victory': 6}),
    'redhat': ('redhat.jpg', {  # COMBAT EXPANSION
        'idle': 0, 'jab': 1, 'attack': 5, 'shield': 4, 'hit': 4, 'ko': (5, 'last'), 'victory': (5, 'last')}),
    'debian': ('debian.jpg', {  # COMBAT EXPANSION
        'idle': 0, 'jab': 1, 'attack': 5, 'shield': 4, 'hit': 4, 'ko': (5, 'last'), 'victory': (5, 'last')}),
    'ballmer': ('ballmer.jpg', {  # SPECIAL MOVES & ULTIMATE
        'idle': 0, 'jab': 1, 'attack': 4, 'shield': 3, 'hit': 3, 'ko': (5, 'last'), 'victory': (5, 'last')}),
    'clippy': ('clippy.jpg', {
        'idle': 0, 'jab': 1, 'attack': 4, 'shield': 3, 'hit': 3, 'ko': (5, 'last'), 'victory': (5, 'last')}),
    'bsod': ('bsod.jpg', {
        'idle': 0, 'jab': 1, 'attack': 4, 'shield': 3, 'hit': 3, 'ko': (5, 'last'), 'victory': (5, 'last')}),
    'explorer': ('explorer.jpg', {
        'idle': 0, 'jab': 1, 'attack': 4, 'shield': 3, 'hit': 3, 'ko': (5, 'last'), 'victory': (5, 'last')}),
    'cortana': ('cortana.jpg', {
        'idle': 0, 'jab': 1, 'attack': 4, 'shield': 3, 'hit': 3, 'ko': (5, 'last'), 'victory': (5, 'last')}),
}

# planches Linus/Tux copiées depuis aistudio vers chars/ pour uniformiser
AISTUDIO_SRC = {
    'linus.jpg': 'Gemini_Generated_Image_7c9gmt7c9gmt7c9g_d2237abd.jpeg',
    'tux.jpg': 'Gemini_Generated_Image_lue2velue2velue2_a75e5213.jpeg',
}

BG_DIST = 64  # distance max à la couleur de fond (coins) pour le flood-fill


def extract_cell(img, box):
    """Découpe une cellule normalisée [x,y,w,h], retire le fond, renvoie un
    canvas RGBA FRAME x FRAME, personnage centré en bas."""
    nx, ny, nw, nh = box
    W, H = img.size
    sx, sy = round(nx * W), round(ny * H)
    sw, sh = max(16, round(nw * W)), max(16, round(nh * H))
    # rogne les lignes de bordure brillante détectées comme séparateurs
    inset = 3
    sx += inset; sy += inset; sw -= 2 * inset; sh -= 2 * inset
    cell = img.crop((sx, sy, sx + sw, sy + sh)).convert('RGBA')

    scale = min(FRAME / cell.width, FRAME / cell.height)
    dw, dh = max(1, round(cell.width * scale)), max(1, round(cell.height * scale))
    dx, dy = (FRAME - dw) // 2, FRAME - dh
    canvas = Image.new('RGBA', (FRAME, FRAME), (0, 0, 0, 0))
    canvas.paste(cell.resize((dw, dh), Image.NEAREST), (dx, dy))
    d = canvas.load()

    # couleur de fond = médiane des 4 coins de la zone dessinée
    pts = [(dx + 2, dy + 2), (dx + dw - 3, dy + 2), (dx + 2, dy + dh - 3), (dx + dw - 3, dy + dh - 3)]
    samples = sorted(d[x, y] for x, y in pts)
    bg = samples[1][:3]

    def is_bg(p):
        if p[3] < 20:
            return True
        r, g, b = p[0], p[1], p[2]
        return abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) < BG_DIST

    # flood-fill depuis les bords de la zone dessinée uniquement
    q = deque()
    seen = set()
    def push(x, y):
        if 0 <= x < FRAME and 0 <= y < FRAME and (x, y) not in seen and is_bg(d[x, y]):
            seen.add((x, y)); q.append((x, y))
    for x in range(dx, dx + dw):
        push(x, dy); push(x, dy + dh - 1)
    for y in range(dy, dy + dh):
        push(dx, y); push(dx + dw - 1, y)
    while q:
        x, y = q.popleft()
        d[x, y] = (0, 0, 0, 0)
        push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1)

    # étiquette de rangée / numéro de cellule en haut à gauche : on efface
    # tout le coin supérieur gauche (marge incluse), inconditionnel
    lw = max(dx + int(dw * 0.26), int(FRAME * 0.28))
    lh = max(dy + int(dh * 0.20), int(FRAME * 0.18))
    for y in range(0, min(lh, FRAME)):
        for x in range(0, min(lw, FRAME)):
            d[x, y] = (0, 0, 0, 0)
    return canvas


def main():
    os.makedirs(OUT_SPRITES, exist_ok=True)
    for fname, src in AISTUDIO_SRC.items():
        dst = os.path.join(CHARS, fname)
        if not os.path.exists(dst):
            shutil.copyfile(os.path.join(AISTUDIO, src), dst)
            print(f'copié aistudio -> chars/{fname}')

    config = {}
    check = []  # (fighter, pose, frameIdx, canvas)

    for fid, (fname, rows_map) in SRC.items():
        path = os.path.join(CHARS, fname)
        img = Image.open(path).convert('RGB')
        W, H, rows = detect(path)
        n = len(rows)
        print(f'{fid}: {fname} {W}x{H}, {n} rangées détectées')

        atlas_frames = {}  # pose -> liste de frames
        for pose in POSES:
            spec = rows_map[pose]
            if isinstance(spec, tuple):
                ridx, which = spec
            else:
                ridx, which = spec, None
            ridx = min(ridx, n - 1)
            row = rows[ridx]
            cells = row['cells'] if which is None else [row['cells'][-1]]
            boxes = [[x0 / W, row['y0'] / H, (x1 - x0) / W, (row['y1'] - row['y0']) / H]
                     for x0, x1 in cells]
            frames = [extract_cell(img, b) for b in boxes]
            atlas_frames[pose] = frames
            for i, fr in enumerate(frames[:3]):
                check.append((fid, pose, i, fr))

        cols = max(len(v) for v in atlas_frames.values())
        atlas = Image.new('RGBA', (cols * FRAME, len(POSES) * FRAME), (0, 0, 0, 0))
        frames_cfg = {}
        for pi, pose in enumerate(POSES):
            frames = atlas_frames[pose]
            rects = []
            for fi, fr in enumerate(frames):
                atlas.paste(fr, (fi * FRAME, pi * FRAME))
                rects.append([fi * FRAME, pi * FRAME, FRAME, FRAME])
            frames_cfg[pose] = rects
        out_png = os.path.join(OUT_SPRITES, f'{fid}.png')
        atlas.save(out_png)
        config[fid] = {'url': f'/assets/sprites/{fid}.png', 'frames': frames_cfg}
        print(f'  -> {out_png} ({atlas.size[0]}x{atlas.size[1]}) poses=' +
              ','.join(f'{p}:{len(atlas_frames[p])}' for p in POSES))

    ts = [
        '// Généré par tools/bake_fighter_sprites.py — ne pas éditer à la main.',
        '// Atlas PNG par personnage (96px/frame, une rangée de 96px par pose dans',
        '// l\'ordre idle, jab, attack, shield, hit, ko, victory) + boxes des frames.',
        "import type { FighterId } from '../types/game';",
        '',
        'export interface FighterSpriteConfig {',
        '  url: string;',
        '  frames: Record<string, [number, number, number, number][]>;',
        '}',
        '',
        'export const FIGHTER_SPRITE_CONFIG: Partial<Record<FighterId, FighterSpriteConfig>> =',
        json.dumps(config, indent=2),
        ';',
        '',
        'export const SPRITE_POSE_ORDER = [' + ', '.join(f"'{p}'" for p in POSES) + '];',
        '',
    ]
    with open(OUT_TS, 'w', encoding='utf-8') as f:
        f.write('\n'.join(ts))
    print('config écrite:', OUT_TS)

    # planche de vérif : fighter x pose, 3 premières frames
    cols = len(POSES) * 3
    rows_n = len(SRC)
    sheet = Image.new('RGB', (cols * 100, rows_n * 112), (10, 12, 20))
    d = ImageDraw.Draw(sheet)
    for i, (fid, pose, fi, fr) in enumerate(check):
        r = list(SRC.keys()).index(fid)
        c = POSES.index(pose) * 3 + fi
        x, y = c * 100 + 2, r * 112 + 14
        sheet.paste(fr, (x, y), fr)
        if fi == 0:
            d.text((x, r * 112 + 2), f'{fid}:{pose}', fill=(255, 255, 0))
    sheet.save(CHECK, quality=90)
    print('planche de vérif:', CHECK)


if __name__ == '__main__':
    main()
