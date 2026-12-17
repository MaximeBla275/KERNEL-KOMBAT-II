#!/usr/bin/env python3
"""Planches salon + façade du bâtiment central, arrivées le 16/12 sur la branche
tache/E6b-parvis-linux-wingoxa : import (SHA-256) dans assets-src/, découpe magenta
-> transparence, exports prêts à servir dans public/assets/sprites/.

- salon_architecture / salon_accessoires / salon_atelier : planches 1536x1024 magenta,
  6x4 cases de 256 px, tags nommés d'après le contenu, emprise = bbox de la case.
- batiment_salon : sheet/manifest/emprise déjà découpés sur la branche source
  (copiés tels quels dans public/assets/sprites/batiment_salon/).

Usage: python tools/make_salon_props_17dec.py
"""
import json, os, shutil, subprocess
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_BRANCH = 'origin/tache/E6b-parvis-linux-wingoxa'
SRC = os.path.join(ROOT, 'assets-src', 'planches-violettes', '2026-12-16', 'salon')
EXT_SRC = os.path.join(ROOT, 'assets-src', 'exterieur-16dec')
SP_DIR = os.path.join(ROOT, 'public', 'assets', 'sprites')
DOC_IMG = os.path.join(ROOT, 'docs', 'images')
CAP = r'C:\Users\azoth\captures\salon17'
for d in (SRC, SP_DIR, DOC_IMG, CAP):
    os.makedirs(d, exist_ok=True)

SALON_PLANCHES = [
    ('salon_architecture', 'assets-src/planches-violettes/2026-12-16/exterieur/../../salon-architecture.png'),
    ('salon_accessoires', 'salon-accessoires.png'),
    ('salon_atelier', 'salon-atelier.png'),
]
# (nom export, fichier sur la branche E6b)
SALON = [
    ('salon_architecture', 'assets-src/planches-violettes/2026-12-16/salon-architecture.png'),
    ('salon_accessoires', 'assets-src/planches-violettes/2026-12-16/salon-accessoires.png'),
    ('salon_atelier', 'assets-src/planches-violettes/2026-12-16/salon-atelier.png'),
]

# tags nommés par case (6x4), lus sur les planches ; z 'sol' pour les tapis/grilles
TAGS = {
    'salon_architecture': {
        'r0': ['poutre_h', 'poteau_v', 'coude_metal', 'angle_metal', 'poutre_embout', 'poutre_longue'],
        'r1': ['mur_brique', 'pilier_brique', 'mur_montant', 'lanterne_murale', 'applique_murale', 'hublot'],
        'r2': ['tuyau_h', 'tuyau_v', 'tuyau_coude', 'tuyau_te', 'vanne', 'robinet_mural'],
        'r3': ['barriere', 'poteau_barriere', 'barriere_angle', 'lampe_pied', 'grille_sol', 'gaine'],
    },
    'salon_accessoires': {
        'r0': ['jardiniere_1', 'jardiniere_2', 'jardiniere_3', 'plante_tombante', 'plante_caisse', 'plante_pot'],
        'r1': ['barriere_chaine', 'pilier_orne', 'cordon_rouge', 'panneau_fleche', 'vitrine_trophees', 'socle_trophee'],
        'r2': ['pouf', 'meuble_jeux', 'patere', 'panier_manettes', 'distributeur', 'vitrine_peluches'],
        'r3': ['prise', 'plaque_jaune', 'grille_evac', 'panneau_chantier', 'poubelle', 'extincteur'],
    },
    'salon_atelier': {
        'r0': ['etabli', 'oscilloscope', 'alim_double', 'etau', 'poste_soudure', 'tableau_outils'],
        'r1': ['tiroirs', 'etagere_composants', 'devidoir', 'coffret_elec', 'baie_reseau', 'lampe_bureau'],
        'r2': ['tapis_travail', 'carte_mere', 'alim_labo', 'microscope', 'multimetre', 'console_test'],
        'r3': ['baie_serveur', 'switch', 'onduleur', 'cable_ethernet', 'serveur_rack', 'imprimante_3d'],
    },
}
SOL_TAGS = {'grille_sol', 'grille_evac', 'tapis_travail', 'plaque_jaune', 'cable_ethernet', 'carte_mere'}

import hashlib

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

def git_show(branch, path):
    return subprocess.run(['git', 'show', f'{branch}:{path}'], capture_output=True, check=True, cwd=ROOT).stdout

sources = {'provenance': 'branche tache/E6b-parvis-linux-wingoxa (livraison 16/12), fond magenta pur keyé en alpha', 'planches': []}

def key_magenta(im):
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 240 and g < 15 and b > 240:
                px[x, y] = (r, g, b, 0)
    return im

def make_props(name, branch_path):
    raw = git_show(SRC_BRANCH, branch_path)
    src_file = os.path.join(SRC, os.path.basename(branch_path))
    with open(src_file, 'wb') as f:
        f.write(raw)
    sources['planches'].append({'fichier': f'assets-src/planches-violettes/2026-12-16/salon/{os.path.basename(branch_path)}',
                                'sha256': sha256_file(src_file), 'branche': SRC_BRANCH})
    im = key_magenta(Image.open(src_file).convert('RGBA'))
    cols, rows = im.width // 256, im.height // 256
    assert (cols, rows) == (6, 4), f'{name}: grille {cols}x{rows} inattendue'
    d = os.path.join(SP_DIR, name)
    os.makedirs(d, exist_ok=True)
    im.save(os.path.join(d, 'sheet.png'))
    frames, tags, emprise = [], {}, {}
    tagmap = TAGS[name]
    for r in range(rows):
        for c in range(cols):
            i = r * cols + c
            frames.append({'i': i, 'x': c * 256, 'y': r * 256, 'w': 256, 'h': 256})
            tag = tagmap[f'r{r}'][c]
            tags[tag] = {'from': i, 'to': i}
            cell = im.crop((c * 256, r * 256, (c + 1) * 256, (r + 1) * 256))
            bb = cell.getbbox()
            if bb:
                emprise[tag] = {'tuiles': [max(1, -(-(bb[2] - bb[0]) // 32)), max(1, -(-(bb[3] - bb[1]) // 32))],
                                'z': 'sol' if tag in SOL_TAGS else 'y-sort'}
            else:
                emprise[tag] = {'tuiles': [1, 1], 'z': 'y-sort'}
    man = {'name': name, 'image': 'sheet.png', 'frameW': 256, 'frameH': 256,
           'cols': cols, 'rows': rows, 'frames': frames, 'tags': tags}
    json.dump(man, open(os.path.join(d, f'{name}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    json.dump({'items': emprise}, open(os.path.join(d, f'{name}.emprise.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    im.convert('RGB').resize((im.width // 2, im.height // 2), Image.LANCZOS).save(os.path.join(DOC_IMG, f'props-{name}-preview.png'))
    for bgname, rgb in (('clair', (240, 240, 244)), ('sombre', (24, 24, 32))):
        bg = Image.new('RGBA', im.size, rgb + (255,))
        bg.alpha_composite(im)
        bg.convert('RGB').resize((im.width // 2, im.height // 2), Image.LANCZOS).save(os.path.join(CAP, f'props_{name}_{bgname}.jpg'), quality=88)
    print(f'OK props {name}: {len(tags)} tags depuis {os.path.basename(branch_path)}')

# façade bâtiment central : exports déjà prêts sur la branche source
def copy_facade():
    base = 'assets-src/exterieur-16dec'
    for rel in ['exterieur-32.png', 'sources.json',
                'sprites/batiment_salon/sheet.png', 'sprites/batiment_salon/batiment_salon.json',
                'sprites/batiment_salon/batiment_salon.emprise.json']:
        dst = os.path.join(EXT_SRC, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, 'wb') as f:
            f.write(git_show(SRC_BRANCH, f'{base}/{rel}'))
    for planche in ['batiment-salon.png', 'cathedrale-linux.png', 'cathedrale-wingoxa.png']:
        dst = os.path.join(ROOT, 'assets-src', 'planches-violettes', '2026-12-16', 'exterieur', planche)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst, 'wb') as f:
            f.write(git_show(SRC_BRANCH, f'assets-src/planches-violettes/2026-12-16/exterieur/{planche}'))
        sources['planches'].append({'fichier': f'assets-src/planches-violettes/2026-12-16/exterieur/{planche}',
                                    'sha256': sha256_file(dst), 'branche': SRC_BRANCH})
    # exports prêts à servir
    d = os.path.join(SP_DIR, 'batiment_salon')
    os.makedirs(d, exist_ok=True)
    for rel in ['sheet.png', 'batiment_salon.json', 'batiment_salon.emprise.json']:
        shutil.copy(os.path.join(EXT_SRC, 'sprites/batiment_salon', rel), os.path.join(d, rel))
    print('OK façade batiment_salon copiée (sheet + manifest + emprise) + sources exterieur')

for name, bp in SALON:
    make_props(name, bp)
copy_facade()
json.dump(sources, open(os.path.join(ROOT, 'tools', 'salon_17dec_sources.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('sources loguées dans tools/salon_17dec_sources.json')
