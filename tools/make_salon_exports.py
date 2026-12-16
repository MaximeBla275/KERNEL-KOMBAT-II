#!/usr/bin/env python3
"""Exports "salon" prêts à brancher (assets + manifestes, aucun code) :

- public/assets/sprites/avatar_chibi/   : avatar joueur chibi générique, feuille 6x6
  (down/up/left/right 6 frames + sit_left/sit_right 1 image fixe), depuis av_chibi
  (recut par composantes de `Sprite_chibi_pixel_art,_36_poses-11`).
- public/assets/sprites/pnj_salon/     : 4 PNJ (6 frames idle chacun), tags pnj_dev /
  pnj_employe / pnj_tech / pnj_barista, depuis `Employés_du_datacenter...`.
- public/assets/sprites/objets_arcade/ : planche objets 6x4 (bornes, flippers, rack,
  console, griffes, distributeur, mobilier arcade), tags nommés.
- public/assets/sprites/mobilier_salon/: kit mobilier bureau 6x4, tags nommés.
- public/assets/sprites/borne_arcade/ : sprite isolé de la borne "Command Arcade"
  (case r0c3 violette) + manifeste avec emprise grille (1x1 tuile de 32 px, ancre bas-centre).

Usage: python tools/make_salon_exports.py
"""
import json
import os
import shutil
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import compose_world  # réutilise la composition monde 6x6 normalisée

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets-src', 'sprites')
OUT = os.path.join(ROOT, 'public', 'assets', 'sprites')


def load(name):
    base = os.path.join(SRC, name)
    m = json.load(open(os.path.join(base, name + '.json'), encoding='utf-8'))
    return m, Image.open(os.path.join(base, m['image'])).convert('RGBA')


def sidecar(d, meta):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)
    with open(os.path.join(OUT, d, d + '.meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)


def publish(name, manifest, sheet):
    d = os.path.join(OUT, name)
    os.makedirs(d, exist_ok=True)
    sheet.save(os.path.join(d, 'sheet.png'))
    with open(os.path.join(d, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    print('OK', name)


def main():
    # --- 1. avatar_chibi : feuille monde 6x6 depuis av_chibi ---
    spec = {
        'name': 'avatar_chibi', 'frameW': 224, 'frameH': 256, 'cols': 6, 'rows': 6,
        'tags': [
            {'tag': t, 'cells': [{'sheet': 'av_chibi', 'row': r, 'col': c} for c in range(6)]}
            for t, r in (('down', 0), ('up', 1), ('left', 2), ('right', 3))
        ] + [
            {'tag': 'sit_left', 'cells': [{'sheet': 'av_chibi', 'row': 4, 'col': 0, 'mirror': False}]},
            {'tag': 'sit_right', 'cells': [{'sheet': 'av_chibi', 'row': 5, 'col': 0, 'mirror': False}]},
        ],
    }
    sp = os.path.join(ROOT, 'tools', 'avatar_chibi_spec.json')
    json.dump(spec, open(sp, 'w'), ensure_ascii=False, indent=1)
    compose_world_spec = spec
    # compose_world.main() lit --spec ; on réutilise ses fonctions directement
    fw, fh = spec['frameW'], spec['frameH']
    cols, rows = spec['cols'], spec['rows']
    sheet = Image.new('RGBA', (cols * fw, rows * fh), (0, 0, 0, 0))
    tags = {}
    sheets = {}
    for entry in spec['tags']:
        tag = entry['tag']
        off = compose_world.TAG_OFFSET[tag]
        for i, c in enumerate(entry['cells']):
            if c['sheet'] not in sheets:
                sheets[c['sheet']] = compose_world.load_sheet(c['sheet'])
            m, img = sheets[c['sheet']]
            cell = compose_world.cell_image(m, img, c['row'], c['col'], mirror=c.get('mirror', False))
            norm = compose_world.normalize(cell, fw, fh)
            fi = off + i
            r, col = divmod(fi, cols)
            sheet.paste(norm, (col * fw, r * fh), norm)
        tags[tag] = {'from': off, 'to': off + len(entry['cells']) - 1}
    frames = [{'i': i, 'x': (i % cols) * fw, 'y': (i // cols) * fh, 'w': fw, 'h': fh}
              for i in range(cols * rows)]
    publish('avatar_chibi', {'name': 'avatar_chibi', 'image': 'sheet.png', 'frameW': fw, 'frameH': fh,
                              'cols': cols, 'rows': rows, 'frames': frames, 'tags': tags}, sheet)

    # --- 2. pnj_salon : 4 PNJ x 6 frames idle ---
    m, img = load('pnj_salon')
    tags = {'pnj_dev': {'from': 0, 'to': 5}, 'pnj_employe': {'from': 6, 'to': 11},
            'pnj_tech': {'from': 12, 'to': 17}, 'pnj_barista': {'from': 18, 'to': 23}}
    man = dict(m)
    man['tags'] = tags
    sidecar(d='pnj_salon', meta={'note': 'PNJ salon, face, 6 frames idle par PNJ (rangée = PNJ)'})
    publish('pnj_salon', man, img)

    # --- 3. objets_arcade : planche 6x4 taguée ---
    m, img = load('objets_arcade')
    names_r0 = ['borne_alien', 'borne_fleches', 'borne_tetris', 'borne_command', 'borne_coeur', 'borne_espace']
    names_r1 = ['flipper_1', 'flipper_2', 'flipper_3', 'console_tele', 'rack_serveur', 'machine_griffes']
    names_r2 = ['tabouret', 'manette', 'poste_tv', 'cadre_etoile', 'cadre_puce', 'distributeur']
    names_r3 = ['pouf', 'canape', 'reception', 'etagere_trophees', 'borne_murale', 'tapis']
    tags = {}
    for r, names in enumerate((names_r0, names_r1, names_r2, names_r3)):
        for c, n in enumerate(names):
            tags[n] = {'from': r * 6 + c, 'to': r * 6 + c}
    man = dict(m)
    man['tags'] = tags
    publish('objets_arcade', man, img)
    sidecar(d='objets_arcade', meta={'note': 'Objets salon isolés, 1 case = 1 objet, ancre bas-centre'})

    # --- 4. mobilier_salon : kit mobilier 6x4 tagué ---
    m, img = load('mobilier_salon')
    names = [
        ['fenetre_vitree', 'fenetre_coin', 'pilier', 'porte', 'fenetre_plantes', 'banniere'],
        ['bureau', 'ecran_pc', 'laptop', 'caisson', 'chaise_bureau', 'poste_travail'],
        ['canape', 'fauteuil', 'table_basse', 'chaise_bleue', 'plante', 'fontaine_eau'],
        ['table_reunion', 'tableau_blanc', 'ecran_stats', 'lampe_bureau', 'imprimante', 'tapis'],
    ]
    tags = {}
    for r, row in enumerate(names):
        for c, n in enumerate(row):
            tags[n] = {'from': r * 6 + c, 'to': r * 6 + c}
    man = dict(m)
    man['tags'] = tags
    publish('mobilier_salon', man, img)
    sidecar(d='mobilier_salon', meta={'note': 'Mobilier salon, 1 case = 1 meuble, ancre bas-centre'})

    # --- 5. borne_arcade : sprite isolé r0c3 de objets_arcade + emprise ---
    m, img = load('objets_arcade')
    fw, fh = m['frameW'], m['frameH']
    cell = img.crop((3 * fw, 0, 4 * fw, fh))
    bbox = cell.getbbox()
    # emprise grille : tuile = 32 px (grille des maps). La borne occupe ~0.6 x 0.9 tuile.
    bw, bh = bbox[2] - bbox[0], bbox[3] - bbox[1]
    tiles_w = round(bw / fw * 1.0, 2)   # fraction de case
    tiles_h = round(bh / fh * 1.0, 2)
    man = {'name': 'borne_arcade', 'image': 'sheet.png', 'frameW': fw, 'frameH': fh,
           'cols': 1, 'rows': 1, 'frames': [{'i': 0, 'x': 0, 'y': 0, 'w': fw, 'h': fh}],
           'tags': {'idle': {'from': 0, 'to': 0}}}
    publish('borne_arcade', man, cell)
    sidecar(d='borne_arcade', meta={
        'emprise': {'tuile_px': 32, 'largeur_tuiles': 1, 'hauteur_tuiles': 1, 'ancre': 'bas-centre',
                     'bbox_case': [bbox[0], bbox[1], bbox[2], bbox[3]],
                     'note': f'borne ~{tiles_w}x{tiles_h} de case 256px -> 1x1 tuile de 32px, sprite haut ~{bh}px'}})


if __name__ == '__main__':
    main()
