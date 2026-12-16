#!/usr/bin/env python3
"""Tileset hall 16/12 : remplace la grille grise prov.png par des tuiles 32 px issues de la
planche architecturale violette du stock 15/12 (sol, murs, angles, seuils).

Produit :
- public/assets/maps/tilesets/hall.png (8x2 tuiles de 32 px = 256x128) + hall.tsj
  (meme echelle 32 px ; id 3 = marqueur de collision repris de prov.tsj, propriete collides conservee
  -> hall.tmj / linux_lab.tmj continuent de fonctionner tels quels : gid1=sol, gid2=mur, gid4=collision)
- docs/images/tileset-hall-strip.png (planche etiquettee gid/id/nom)
- docs/images/tileset-hall-preview.png (hall.tmj rendu 1:1 avec le nouveau tileset, sans toucher la carte)
- docs/TILESET-HALL-2026-12-16.md (table de correspondance gid -> id -> nom -> source)
- copie de la source dans assets-src/planches-violettes/2026-12-15/ (sources hors public/)

prov.png / prov.tsj restent en place (secours). hall.tmj et WorldView.tsx NON modifies.
Usage: python tools/make_hall_tileset.py
"""
import json
import os
import shutil

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
TS_DIR = os.path.join(ROOT, 'public', 'assets', 'maps', 'tilesets')
DOC_IMG = os.path.join(ROOT, 'docs', 'images')
SRC_ASSETS = os.path.join(ROOT, 'assets-src', 'planches-violettes', '2026-12-15')

PLANCHE = '2026-12-15_Planche_de_tuiles_architecturales_en_pixel_art-1_e28b99b0.png'
PORTES = '2026-12-15_Planche_de_sprites_rétro___portes_et_machines-4_a1f728f4.png'

# (id, nom, case 96px (bx,by), sol?)
# La sous-tuile 32x32 la plus pleine de la case est choisie automatiquement.
TUILES = [
    (0, 'sol_carrelage_clair', (0, 0), True),    # gid 1 = sol (compat hall.tmj)
    (1, 'mur_sombre_appliques', (0, 1), False), # gid 2 = mur (compat hall.tmj)
    (2, 'sol_carrelage_sombre', (1, 0), True),
    (3, 'collision', None, False),              # gid 4 = repris de prov.png (collision)
    (4, 'sol_parquet', (2, 0), True),
    (5, 'seuil_lumineux', (0, 3), True),
    (6, 'mur_brique', (1, 1), False),
    (7, 'mur_marbre', (2, 1), False),
    (8, 'sol_plaque_rivets', (3, 0), True),
    (9, 'sol_grille_metal', (4, 0), True),
    (10, 'sol_marbre', (5, 0), True),
    (11, 'angle_exterieur', (0, 2), False),
    (12, 'angle_interieur', (2, 2), False),
    (13, 'pilier', (5, 2), False),
    (14, 'porte_ouverte', (2, 3), False),
    (15, 'baie_neon', (3, 1), False),
]

SOL_BASE = (26, 32, 48, 255)  # base des tuiles de sol (le line-art garde son alpha par-dessus)

COLS, ROWS, TW, TH = 8, 2, 32, 32


def best_subtile(case_img):
    """Sous-tuile 32x32 la plus pleine (moins de pixels transparents) d'une case 96x96."""
    best, best_score = (0, 0), -1
    for dy in range(0, 96 - 32 + 1, 32):
        for dx in range(0, 96 - 32 + 1, 32):
            t = case_img.crop((dx, dy, dx + 32, dy + 32))
            score = sum(1 for y in range(32) for x in range(32) if t.getpixel((x, y))[3] > 10)
            if score > best_score:
                best_score, best = score, (dx, dy)
    return best


def main():
    os.makedirs(SRC_ASSETS, exist_ok=True)
    src_planche = os.path.join(RECUP, PLANCHE)
    dst_planche = os.path.join(SRC_ASSETS, PLANCHE)
    if not os.path.exists(dst_planche):
        shutil.copy2(src_planche, dst_planche)
        print('source copiée ->', dst_planche)

    planche = Image.open(src_planche).convert('RGBA')
    _px = planche.load()
    _w, _h = planche.size
    for _y in range(_h):
        for _x in range(_w):
            r, g, b, a = _px[_x, _y]
            if a > 0 and r > 195 and g < 60 and b > 195:
                _px[_x, _y] = (r, g, b, 0)
    prov = Image.open(os.path.join(TS_DIR, 'prov.png')).convert('RGBA')

    sheet = Image.new('RGBA', (COLS * TW, ROWS * TH), (0, 0, 0, 0))
    for tid, nom, case96, est_sol in TUILES:
        if tid == 3:
            tile = prov.crop((3 * 32, 0, 4 * 32, 32))  # marqueur collision de prov
        else:
            case = planche.crop((case96[0] * 96, case96[1] * 96, case96[0] * 96 + 96, case96[1] * 96 + 96))
            dx, dy = best_subtile(case)
            tile = case.crop((dx, dy, dx + 32, dy + 32))
            if est_sol:
                base = Image.new('RGBA', (32, 32), SOL_BASE)
                base.alpha_composite(tile)
                tile = base
        x, y = (tid % COLS) * TW, (tid // COLS) * TH
        sheet.paste(tile, (x, y))
    os.makedirs(TS_DIR, exist_ok=True)
    sheet.save(os.path.join(TS_DIR, 'hall.png'), optimize=True)

    tsj = {
        'columns': COLS,
        'image': 'hall.png',
        'imagewidth': COLS * TW,
        'imageheight': ROWS * TH,
        'margin': 0,
        'name': 'hall',
        'spacing': 0,
        'tilecount': COLS * ROWS,
        'tileheight': TH,
        'tilewidth': TW,
        'type': 'tileset',
        'tiles': [{'id': 3, 'properties': [{'name': 'collides', 'type': 'bool', 'value': True}]}],
    }
    with open(os.path.join(TS_DIR, 'hall.tsj'), 'w', encoding='utf-8') as f:
        json.dump(tsj, f, ensure_ascii=False, indent=1)
    print('OK hall.png + hall.tsj', sheet.size)

    # --- strip étiquetée ---
    strip = Image.new('RGBA', (COLS * (TW + 64), ROWS * (TH + 22)), (24, 24, 32, 255))
    dr = ImageDraw.Draw(strip)
    for tid, nom, *_ in TUILES:
        x, y = (tid % COLS) * (TW + 64), (tid // COLS) * (TH + 22)
        strip.paste(sheet.crop((x % (COLS * TW), y % (ROWS * TH), (x % (COLS * TW)) + TW, (y % (ROWS * TH)) + TH)), (x, y))
        dr.text((x, y + TH + 3), f'gid{tid + 1} id{tid} {nom}', fill=(255, 220, 120, 255))
    strip.convert('RGB').save(os.path.join(DOC_IMG, 'tileset-hall-strip.png'))

    # --- aperçu du hall rendu 1:1 avec le nouveau tileset (carte inchangée) ---
    d = json.load(open(os.path.join(ROOT, 'public', 'assets', 'maps', 'hall.tmj'), encoding='utf-8'))
    W, H = d['width'] * TW, d['height'] * TH
    out = Image.new('RGBA', (W, H), (11, 14, 23, 255))
    for layer in d['layers']:
        if layer.get('type') != 'tilelayer' or layer.get('name') == 'collision':
            continue
        for i, gid in enumerate(layer['data']):
            if not gid:
                continue
            gid &= 0x1FFFFFFF
            tid = gid - 1
            tx, ty = (tid % COLS) * TW, (tid // COLS) * TH
            tile = sheet.crop((tx, ty, tx + TW, ty + TH))
            out.alpha_composite(tile, ((i % layer['width']) * TW, (i // layer['width']) * TH))
    out.convert('RGB').save(os.path.join(DOC_IMG, 'tileset-hall-preview.png'))
    print('OK previews', W, 'x', H)

    # --- doc de correspondance ---
    rows = ['| gid | id | nom | source (case 96px de la planche) | usage |', '|---|---|---|---|---|']
    usage = {0: 'sol principal (hall.tmj gid 1)', 1: 'mur principal (hall.tmj gid 2)', 2: 'sol secondaire',
             3: 'collision (hall.tmj gid 4, propriété collides conservée)', 4: 'sol bois', 5: 'seuil/entrée',
             6: 'mur brique', 7: 'mur marbre', 8: 'sol tech', 9: 'sol métal', 10: 'sol marbre',
             11: 'coin/angle extérieur', 12: 'angle intérieur', 13: 'pilier', 14: 'porte/seuil ouvert', 15: 'baie néon'}
    for tid, nom, case96, est_sol in TUILES:
        src_txt = 'prov.png (repris)' if tid == 3 else f'planche architecturales case 96px {case96} (sous-tuile auto la plus pleine)'
        rows.append(f'| {tid + 1} | {tid} | `{nom}` | {src_txt} | {usage[tid]} |')
    doc = ['# KERNEL KOMBAT II — Tileset hall 16/12 (Vibe 1)', '',
           f'Branche `tache/tileset-hall-16dec` depuis `deploy/coolify @ 767fdab`.', '',
           'Nouveau tileset **`public/assets/maps/tilesets/hall.png` (256×64, 8×2 tuiles de 32 px) + `hall.tsj`**.',
           'Même échelle que `prov` (32 px). `hall.tmj` / `linux_lab.tmj` / `WorldView.tsx` **non modifiés** :',
           'gid 1 = sol, gid 2 = mur, gid 4 = collision (id 3, `collides=true` repris de `prov.tsj`) — la carte fonctionne telle quelle,',
           '`prov.png`/`prov.tsj` conservés en secours. Vibe 2 branche en changeant `tilesets[0].source` dans le .tmj et peut placer les nouveaux gids (angles, seuils, sols variants).', '',
           'Source : planche architecturale violette du stock 15/12, copiée dans `assets-src/planches-violettes/2026-12-15/` (hors public/).', '',
           'Aperçus : `docs/images/tileset-hall-strip.png` (planche étiquetée), `docs/images/tileset-hall-preview.png` (hall.tmj rendu 1:1 avec le nouveau tileset).', '',
           '## Table de correspondance', ''] + rows + ['', 'Générateur : `tools/make_hall_tileset.py`.']
    with open(os.path.join(ROOT, 'docs', 'TILESET-HALL-2026-12-16.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(doc))
    print('OK docs/TILESET-HALL-2026-12-16.md')


if __name__ == '__main__':
    main()
