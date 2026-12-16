#!/usr/bin/env python3
"""Découpe les planches "monde" arrivées le 16/12 15:24-15:28 (assets-src/.../2026-12-16/monde/)
en tilesets 32 px et props 256 px, prêts à servir :

- tilesets (PNG opaque, grille native 32 px -> 48x32 tuiles) :
    park             <- Gemini_..._656022cc3f4c9023.png   (extérieur : herbe, eau, arbres, pavés, clôtures)
    central_building <- Gemini_..._4b2b133481822606.jpeg (façades, enseigne ARENA, néons, baies)
    cathedrale       <- Gemini_..._6196e4db7350e148.png   (pierre, vitraux, autels, colonnes, bancs)
    eau_quai         <- Gemini_..._f9e0966895c8737e.png   (eau, quais, cascades, tuyaux, barques, fontaines)
  -> public/assets/maps/tilesets/<theme>.png + .tsj (collides vide : les cartes gardent
     leur calque `collision`, comme hall.tmj)

- props (PNG transparent ; la variante JPEG fond blanc est keyée) :
    props_monde      <- Gemini_..._18f26934dad9f3cd.png (6x4 cases 256 px, alpha déjà présent)
    props_parc       <- Gemini_..._4b2b133481822606 (1).jpeg (6x4 cases 256 px, fond blanc keyé)
  -> public/assets/sprites/<nom>/sheet.png + <nom>.json (tags prop_rXcY) + <nom>.emprise.json
     (emprise en tuiles 32 px déduite du bbox de chaque case, z=y-sort)

- previews : docs/images/tileset-<theme>-preview.png et props-<nom>-preview.png
Usage: python tools/make_tilesets_monde_16dec.py
"""
import json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets-src', 'planches-violettes', '2026-12-16', 'monde')
TS_DIR = os.path.join(ROOT, 'public', 'assets', 'maps', 'tilesets')
SP_DIR = os.path.join(ROOT, 'public', 'assets', 'sprites')
DOC_IMG = os.path.join(ROOT, 'docs', 'images')
CAP = r'C:\Users\azoth\captures\tilesets16'
os.makedirs(TS_DIR, exist_ok=True)
os.makedirs(SP_DIR, exist_ok=True)
os.makedirs(DOC_IMG, exist_ok=True)
os.makedirs(CAP, exist_ok=True)

TILESETS = [
    ('park', 'Gemini_Generated_Image_656022cc3f4c9023.png'),
    ('central_building', 'Gemini_Generated_Image_4b2b133481822606.jpeg'),
    ('cathedrale', 'Gemini_Generated_Image_6196e4db7350e148.png'),
    ('eau_quai', 'Gemini_Generated_Image_f9e0966895c8737e.png'),
]
PROPS = [
    ('props_monde', 'Gemini_Generated_Image_18f26934dad9f3cd.png', False),
    ('props_parc', 'Gemini_Generated_Image_4b2b133481822606 (1).jpeg', True),  # fond blanc -> keyé
]
T = 32


def key_white(im):
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 240 and g > 240 and b > 240:
                px[x, y] = (r, g, b, 0)
    return im


def make_tileset(theme, fname):
    im = Image.open(os.path.join(SRC, fname)).convert('RGBA')
    cols, rows = im.width // T, im.height // T
    out = os.path.join(TS_DIR, f'{theme}.png')
    im.convert('RGB').save(out)  # opaque : tileset de sol/murs
    tsj = {
        'columns': cols, 'image': f'{theme}.png', 'imagewidth': im.width, 'imageheight': im.height,
        'margin': 0, 'name': theme, 'spacing': 0, 'tilecount': cols * rows,
        'tileheight': T, 'tilewidth': T, 'type': 'tileset',
        'tiles': [{'id': i} for i in range(cols * rows)],
    }
    with open(os.path.join(TS_DIR, f'{theme}.tsj'), 'w', encoding='utf-8') as f:
        json.dump(tsj, f, ensure_ascii=False, indent=1)
    im.convert('RGB').resize((im.width // 2, im.height // 2), Image.LANCZOS).save(
        os.path.join(DOC_IMG, f'tileset-{theme}-preview.png'))
    print(f'OK tileset {theme}: {cols}x{rows} tuiles 32px (source {fname})')


def make_props(name, fname, white_key):
    im = Image.open(os.path.join(SRC, fname)).convert('RGBA')
    if white_key:
        im = key_white(im)
    cols, rows = im.width // 256, im.height // 256
    d = os.path.join(SP_DIR, name)
    os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, 'sheet.png'))
    frames, tags, emprise = [], {}, {}
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            frames.append({'i': i, 'x': c * 256, 'y': r * 256, 'w': 256, 'h': 256})
            tag = f'prop_r{r}c{c}'
            tags[tag] = {'from': i, 'to': i}
            cell = im.crop((c * 256, r * 256, (c + 1) * 256, (r + 1) * 256))
            bb = cell.getbbox()
            if bb:
                emprise[tag] = {
                    'tuiles': [max(1, -(-(bb[2] - bb[0]) // 32)), max(1, -(-(bb[3] - bb[1]) // 32))],
                    'z': 'y-sort',
                }
            else:
                emprise[tag] = {'tuiles': [1, 1], 'z': 'y-sort'}
    man = {'name': name, 'image': 'sheet.png', 'frameW': 256, 'frameH': 256,
           'cols': cols, 'rows': rows, 'frames': frames, 'tags': tags}
    json.dump(man, open(os.path.join(d, f'{name}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump(emprise, open(os.path.join(d, f'{name}.emprise.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    im.convert('RGB').resize((im.width // 2, im.height // 2), Image.LANCZOS).save(
        os.path.join(DOC_IMG, f'props-{name}-preview.png'))
    # capture de contrôle clair/sombre
    for bgname, rgb in (('clair', (240, 240, 244)), ('sombre', (24, 24, 32))):
        bg = Image.new('RGBA', im.size, rgb + (255,))
        bg.alpha_composite(im)
        bg.convert('RGB').resize((im.width // 2, im.height // 2), Image.LANCZOS).save(
            os.path.join(CAP, f'props_{name}_{bgname}.jpg'), quality=88)
    print(f'OK props {name}: {cols}x{rows} cases 256px, {len(emprise)} emprises (source {fname})')


for theme, fname in TILESETS:
    make_tileset(theme, fname)
for name, fname, wk in PROPS:
    make_props(name, fname, wk)
print('terminé.')
