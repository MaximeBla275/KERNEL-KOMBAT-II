#!/usr/bin/env python3
"""Lot salon++ / portraits / fonds++ 16/12 : derniers éléments utilisables du stock 15/12.

- 5 planches 6x4 d'objets de salon -> exports avec tags r{r}c{c} (24 cases) :
  hall_trophees, machines_industrielles, station_gaming, ecrans_borne_arcade, ambiance_tech
- boutons arcade (1774x887) + bordures/disquette (1261x1247) -> 1 frame par composante (bouton_NN / bordure_NN)
- 3 planches de portraits 4x3 (362 px) -> portrait_gnu / portrait_zen / portrait_espion, tags expr_01..expr_12
- 4 scènes arcade cyber (1774x887, grille 2x2) -> decors/arcade_cyber_1..4.jpg
- fonds: bureau ville couchant, hall campus matchs, arène après défaite -> decors/stages ;
  écran victoire cyber rétro -> screens/ ; tuiles architecturales -> assets-src/tiles-16dec/

Dédup SHA-256 vs assets servis. Aucun code modifié. Usage: python tools/make_salon2_exports.py
"""
import hashlib
import json
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image

from make_hud_vfx_exports import components, find_src, key_magenta
from make_ui_exports import grid_cells

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
PUB = os.path.join(ROOT, 'public', 'assets')
CAPTURES = 'C:/Users/azoth/captures'

OBJETS = [
    ('hall_des_trophées-9', 'hall_trophees'),
    ('machines_industrielles_rétro-5', 'machines_industrielles'),
    ('station_gaming-3', 'station_gaming'),
    ("écrans_et_borne_d’arcade-6", "ecrans_borne_arcade"),
    ('ambiance_pixel_art_technologique-3', 'ambiance_tech'),
]

PORTRAITS = [
    ('Douze portraits pixel art du GNU Prophet-10', 'portrait_gnu'),
    ('Portraits pixel du maître zen Debian-13', 'portrait_zen'),
    ('Portraits pixelisés de l’espion au fedora rouge-12', 'portrait_espion'),
]

FONDS = [
    ('Bureau_rétro,_ville_au_couchant-2', 'decors', 'bureau_ville_couchant', 'décor', 'bureau rétro, ville au couchant'),
    ('Hall_pixelisé,_matchs_au_cœur_du_campus-1', 'decors', 'hall_campus_matchs', 'décor', 'hall pixelisé, matchs au cœur du campus'),
    ('Cathédrale_cybernétique_aux_vitraux_bleus-4', 'stages', 'stage_cathedrale_cyber', 'arène', 'cathédrale cybernétique aux vitraux bleus (réserve)'),
    ('Arène_rétro-tech_après_la_défaite-3', 'stages', 'stage_apres_defaite', 'arène', 'arène rétro-tech après la défaite (réserve)'),
    ('Écran_de_victoire_cyber_rétro-4', 'screens', 'ecran_victoire_cyber_retro', 'écran', 'écran de victoire cyber rétro (réserve ; victory_cyber.jpg reste servi)'),
]


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for ch in iter(lambda: f.read(1 << 20), b''):
            h.update(ch)
    return h.hexdigest()


def served_hashes():
    out = {}
    for d in ('stages', 'screens', 'decors', 'aistudio'):
        dp = os.path.join(PUB, d)
        for f in os.listdir(dp):
            out[sha(os.path.join(dp, f))] = f'{d}/{f}'
    return out


def comp_frames(src, name, fw=384, fh=256, cols=6, prefix='el', min_area=300):
    im = key_magenta(Image.open(src).convert('RGBA'))
    w, h = im.size
    comps = components(im, min_area)
    comps.sort(key=lambda c: ((c[1] + c[3]) / 2, c[0]))
    rows = []
    for c in comps:
        cy = (c[1] + c[3]) / 2
        if rows and cy - (rows[-1][-1][1] + rows[-1][-1][3]) / 2 < h / 6:
            rows[-1].append(c)
        else:
            rows.append([c])
    cells = [c for row in rows for c in sorted(row, key=lambda c: c[0])]
    n = len(cells)
    rows_n = (n + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * fw, rows_n * fh), (0, 0, 0, 0))
    tags = {}
    for i, (x0, y0, x1, y1) in enumerate(cells):
        cell = im.crop((x0, y0, x1, y1))
        if cell.width > fw or cell.height > fh:
            s = min(fw / cell.width, fh / cell.height)
            cell = cell.resize((max(1, int(cell.width * s)), max(1, int(cell.height * s))), Image.LANCZOS)
        sheet.paste(cell, ((i % cols) * fw + (fw - cell.width) // 2,
                           (i // cols) * fh + (fh - cell.height) // 2), cell)
        tags[f'{prefix}_{i + 1:02d}'] = {'from': i, 'to': i}
    frames = [{'i': i, 'x': (i % cols) * fw, 'y': (i // cols) * fh, 'w': fw, 'h': fh}
              for i in range(cols * rows_n)]
    man = {'name': name, 'image': 'sheet.png', 'frameW': fw, 'frameH': fh,
           'cols': cols, 'rows': rows_n, 'frames': frames, 'tags': tags}
    d = os.path.join(SPR, name)
    os.makedirs(d, exist_ok=True)
    sheet.save(os.path.join(d, 'sheet.png'))
    with open(os.path.join(d, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(man, f, ensure_ascii=False, indent=1)
    with open(os.path.join(d, name + '.meta.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': f'1 frame par composante, tags {prefix}_NN, ordre rangée-major',
                   'ancre': 'centre', 'source': os.path.basename(src)}, f, ensure_ascii=False, indent=1)
    for bgname, rgb in (('clair', (240, 240, 244)), ('sombre', (24, 24, 32))):
        bg = Image.new('RGBA', sheet.size, rgb + (255,))
        bg.alpha_composite(sheet)
        out = bg.convert('RGB')
        sc = min(1.0, 1300 / out.width)
        if sc < 1.0:
            out = out.resize((int(out.width * sc), int(out.height * sc)), Image.LANCZOS)
        out.save(os.path.join(CAPTURES, f'exp_{name}_{bgname}.jpg'), quality=88)
    print('OK', name, n, 'frames')


def main():
    log_path = os.path.join(ROOT, 'tools', 'salon_16dec_sources.json')
    raw = open(log_path, 'rb').read()
    log = []
    for enc in ('utf-8', 'cp1252'):
        try:
            log = json.loads(raw.decode(enc))
            break
        except (UnicodeDecodeError, json.JSONDecodeError):
            continue
    known = {e[2] for e in log}
    served = served_hashes()

    def reg(src, name):
        s = sha(src)
        if s in served:
            print('DOUBLON ignoré:', os.path.basename(src), '==', served[s])
            return None
        if s not in known:
            log.append([name, os.path.basename(src), s])
        return src

    for fragment, name in OBJETS:
        src = reg(find_src(fragment), name)
        if not src:
            continue
        tags = [f'r{r}c{c}' for r in range(4) for c in range(6)]
        grid_cells(src, name, 6, 4, 256, 256, tags, f'Planche objets 6x4, tags r{{r}}c{{c}} : {name}.')

    for fragment, name in (('Spritesheet_de_boutons_arcade_cyber_rétro-2', 'boutons_arcade'),
                          ('bordures_et_disquette-3', 'bordures_disquette')):
        src = reg(find_src(fragment), name)
        if src:
            comp_frames(src, name, prefix=name.split('_')[0])

    for fragment, name in PORTRAITS:
        src = reg(find_src(fragment), name)
        if not src:
            continue
        tags = [f'expr_{i + 1:02d}' for i in range(12)]
        grid_cells(src, name, 4, 3, 362, 362, tags, f'12 expressions d’un personnage, 4x3 : {name}.')

    # 4 scènes arcade cyber en une planche 2x2
    src = reg(find_src('Quatre_scènes_d’arcade_cyber_rétro-3'), 'arcade_cyber_4scenes')
    if src:
        im = key_magenta(Image.open(src).convert('RGBA'))
        w, h = im.size
        for i in range(4):
            cell = im.crop(((i % 2) * w // 2, (i // 2) * h // 2, (i % 2) * w // 2 + w // 2, (i // 2) * h // 2 + h // 2))
            out = os.path.join(PUB, 'decors', f'arcade_cyber_{i + 1}.jpg')
            cell.convert('RGB').save(out, quality=90)
            print('OK decors/arcade_cyber_%d.jpg' % (i + 1), os.path.getsize(out) // 1024, 'Ko')

    for fragment, target, name, cat, usage in FONDS:
        src = reg(find_src(fragment), name)
        if not src:
            continue
        im = key_magenta(Image.open(src).convert('RGBA'))
        has_alpha = im.getchannel('A').getextrema()[0] < 255
        out_dir = os.path.join(PUB, target)
        os.makedirs(out_dir, exist_ok=True)
        if has_alpha:
            out = os.path.join(out_dir, name + '.png')
            im.save(out, optimize=True)
        else:
            out = os.path.join(out_dir, name + '.jpg')
            im.convert('RGB').save(out, quality=90)
        print('OK', target + '/' + name, os.path.getsize(out) // 1024, 'Ko')

    # tuiles architecturales -> assets-src
    src = reg(find_src('tuiles_architecturales'), 'tuiles_architecturales')
    if src:
        d = os.path.join(ROOT, 'assets-src', 'tiles-16dec')
        os.makedirs(d, exist_ok=True)
        shutil.copy2(src, os.path.join(d, os.path.basename(src)))
        print('OK assets-src/tiles-16dec/')

    with open(log_path, 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print('sources log:', len(log))


if __name__ == '__main__':
    main()
