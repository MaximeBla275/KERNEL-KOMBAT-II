#!/usr/bin/env python3
"""Lot UI/logos 16/12 : icônes, kits d'interface et logo rétro -> exports prêts à brancher.

- icons_combat / icons_arcade / icons_progression / icons_sociales : grilles 6x4 (256 px),
  24 tags nommés par planche (noms vérifiés visuellement sur captures clair/sombre)
- kit_ui_cyber / kit_ui_terminal : planches irrégulières -> 1 frame par composante connexe,
  tags ui_01..ui_NN (ordre rangée-major), capture étiquetée de contrôle
- logo_retro.png -> public/assets/screens/ (logo KERNEL KOMBAT II THE OPEN WAR, alpha rogné)
- la « Planche_de_logos_rétro » est en réalité une scène de salle ouverte -> decors/salle_ouverte_serveurs.jpg
  (source mal nommée, notée dans la doc)

Réutilise make_hud_vfx_exports. Aucun code modifié. Usage: python tools/make_ui_exports.py
"""
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw

from make_hud_vfx_exports import components, find_src, key_magenta, publish


def grid_cells(src, name, cols, rows, fw, fh, tags, note):
    """Grille fixe avec UN tag par case (24 tags pour 6x4), ordre rangée-major."""
    import make_hud_vfx_exports as M
    M.src_im = key_magenta(Image.open(src).convert('RGBA'))
    w, h = M.src_im.size
    assert w == cols * fw and h == rows * fh, (name, w, h)
    assert len(tags) == cols * rows
    cells = [(c * fw, r * fh, c * fw + fw - 1, r * fh + fh - 1)
             for r in range(rows) for c in range(cols)]
    t = {tag: {'from': i, 'to': i} for i, tag in enumerate(tags)}
    return publish(name, fw, fh, cols, rows, cells, t,
                   meta={'note': note, 'ancre': 'centre', 'source': os.path.basename(src)})

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
CAPTURES = 'C:/Users/azoth/captures'

GRIDS = [
    ('Planche_d’icônes_de_combat_rétro-6', 'icons_combat',
     ['mail', 'flamme', 'fichier', 'radar', 'switch', 'terminal',
      'etoile_vide', 'etoile_1', 'etoile_2', 'etoile_3', 'bouclier_vide', 'bouclier_plein',
      'barre_vert', 'barre_bleu', 'barre_orange', 'barre_violet', 'barre_gris', 'barre_rouge',
      'badge_linux', 'badge_windows', 'badge_switch', 'curseur', 'piece', 'cpu']),
    ('Grille_d’icônes_cyber_arcade_rétro-7', 'icons_arcade',
     ['son_on', 'son_off', 'plein_ecran', 'engrenage', 'quitter', 'chat',
      'smiley', 'profil', 'trophee', 'epees', 'oeil', 'cadenas',
      'etoile', 'piece_or', 'disquette', 'clavier', 'serveur', 'terminal2',
      'medaille_or', 'medaille_argent', 'medaille_bronze', 'tux', 'windows', 'chip']),
    ('Icônes_de_progression_en_pixel_art-5', 'icons_progression',
     ['badge_terminal', 'rang_cuivre', 'rang_argent', 'badge_engrenage', 'badge_diamant', 'badge_chip',
      'trophee_bronze', 'trophee_argent', 'trophee_or', 'medaille_bronze', 'medaille_argent2', 'medaille_or2',
      'piece', 'disquette_verte', 'fichiers', 'ram', 'carte_puce', 'mug_tux',
      'epees_laurier', 'etoile_rayons', 'flamme2', 'switch2', 'ecran_terminal', 'couronne']),
    ('Icônes_sociales_pixel_art_—_Kernel_Kombat_II-1', 'icons_sociales',
     ['bulle_coeur', 'bulle_vague', 'bulle_rire', 'bulle_colere', 'bulle_alerte', 'bulle_points',
      'bulle_zzz', 'bulle_goutte', 'bulle_pleure', 'bulle_pouce', 'bulle_epees', 'bulle_poignee',
      'bulle_check', 'bulle_croix', 'bulle_question', 'bulle_chat', 'bulle_clavier', 'bulle_cafe',
      'bulle_entonnoir', 'bulle_sauvegarde', 'bulle_alerte2', 'bulle_position', 'bulle_etoile', 'bulle_chargement']),
]

KITS = [
    ('Kit_UI_pixel_cyber_rétro-5', 'kit_ui_cyber'),
    ('Kit_d’interface_terminal_rétro_16_bits-6', 'kit_ui_terminal'),
]


def comp_single_frames(src, name, fw=384, fh=256, cols=5, min_area=400):
    """1 frame par composante connexe (ordre rangée-major), tags ui_01..ui_NN."""
    im = key_magenta(Image.open(src).convert('RGBA'))
    w, h = im.size
    comps = components(im, min_area)
    # rangées par bandes égales (détection : tri par y puis coupe aux grands écarts)
    comps.sort(key=lambda c: ((c[1] + c[3]) / 2, c[0]))
    rows = []
    for c in comps:
        cy = (c[1] + c[3]) / 2
        if rows and cy - (rows[-1][-1][1] + rows[-1][-1][3]) / 2 < h / 8:
            rows[-1].append(c)
        else:
            rows.append([c])
    cells = []
    for row in rows:
        row.sort(key=lambda c: c[0])
        for c in row:
            cells.append(c)
    n = len(cells)
    rows_n = (n + cols - 1) // cols
    sheet = Image.new('RGBA', (cols * fw, rows_n * fh), (0, 0, 0, 0))
    tags = {}
    labels = []
    for i, (x0, y0, x1, y1) in enumerate(cells):
        cell = im.crop((x0, y0, x1, y1))
        if cell.width > fw or cell.height > fh:
            s = min(fw / cell.width, fh / cell.height)
            cell = cell.resize((int(cell.width * s), int(cell.height * s)), Image.LANCZOS)
        sheet.paste(cell, ((i % cols) * fw + (fw - cell.width) // 2,
                           (i // cols) * fh + (fh - cell.height) // 2), cell)
        t = f'ui_{i + 1:02d}'
        tags[t] = {'from': i, 'to': i}
        labels.append((i, t, x0, y0))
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
        json.dump({'note': '1 frame par composante, tags ui_01.. en ordre rangée-major (voir capture étiquetée)',
                   'ancre': 'centre', 'source': os.path.basename(src),
                   'positions': [{'tag': t, 'x': x, 'y': y} for _, t, x, y in labels]}, f,
                  ensure_ascii=False, indent=1)
    # capture étiquetée
    for bgname, rgb in (('clair', (240, 240, 244)), ('sombre', (24, 24, 32))):
        bg = Image.new('RGBA', sheet.size, rgb + (255,))
        bg.alpha_composite(sheet)
        dr = ImageDraw.Draw(bg)
        for i, t, _, _ in labels:
            dr.text(((i % cols) * fw + 6, (i // cols) * fh + 6), t, fill=(255, 60, 60, 255))
        out = bg.convert('RGB')
        sc = min(1.0, 1300 / out.width)
        if sc < 1.0:
            out = out.resize((int(out.width * sc), int(out.height * sc)), Image.LANCZOS)
        out.save(os.path.join(CAPTURES, f'exp_{name}_{bgname}.jpg'), quality=88)
    print('OK', name, n, 'frames', f'{cols}x{rows_n}')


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

    def reg(src, name):
        with open(src, 'rb') as f:
            s = hashlib.sha256(f.read()).hexdigest()
        if s not in known:
            log.append([name, os.path.basename(src), s])
        return src

    for fragment, name, tags in GRIDS:
        src = reg(find_src(fragment), name)
        grid_cells(src, name, 6, 4, 256, 256, tags,
                   f'Planche d icônes 6x4, 24 tags nommés (vérifiés visuellement) : {name}.')

    for fragment, name in KITS:
        src = reg(find_src(fragment), name)
        comp_single_frames(src, name)

    # logo rétro (trim alpha) -> screens/
    src = reg(find_src('Logo_rétro_KERNEL_KOMBAT_II_en_pixels-4'), 'logo_retro')
    im = key_magenta(Image.open(src).convert('RGBA'))
    bb = im.getchannel('A').getbbox()
    if bb:
        im = im.crop(bb)
    im.save(os.path.join(ROOT, 'public', 'assets', 'screens', 'logo_retro.png'), optimize=True)
    print('OK screens/logo_retro.png', im.size)

    # scène mal nommée « Planche_de_logos » -> décor salle ouverte
    src = reg(find_src('Planche_de_logos_rétro_KERNEL_KOMBAT_II-2'), 'salle_ouverte_serveurs')
    im = key_magenta(Image.open(src).convert('RGBA'))
    out = os.path.join(ROOT, 'public', 'assets', 'decors', 'salle_ouverte_serveurs.jpg')
    im.convert('RGB').save(out, quality=90)
    print('OK decors/salle_ouverte_serveurs.jpg', im.size, os.path.getsize(out) // 1024, 'Ko')

    with open(log_path, 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print('sources log:', len(log))


if __name__ == '__main__':
    main()
