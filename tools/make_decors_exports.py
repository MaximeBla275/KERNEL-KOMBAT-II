#!/usr/bin/env python3
"""Lot décors/fonds 16/12 : exporte les scènes libres du stock 15/12 (recup/) vers public/assets :

- 6 arènes en réserve  -> public/assets/stages/stage_*.jpg|png
- 12 fonds de salles    -> public/assets/decors/*.jpg|png  (nouveau dossier, raccordement Vibe 2)
- 5 inventaires de salles (1536x1024) -> assets-src/salles-16dec/ (hors build, pas de nouvelle salle)

Dédup par SHA-256 contre les assets déjà servis (stages/screens/aistudio) : aucun réimport.
Les PNG à fond magenta sont keyés (transparence) ; les scènes opaques sont servies en JPEG q90.
Originaux recup/ intacts. Sources + empreintes dans tools/salon_16dec_sources.json.
Doc générée : docs/DECORS-2026-12-16.md. Aucun code de jeu modifié.

Usage: python tools/make_decors_exports.py
"""
import hashlib
import json
import os
import shutil

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
PUB = os.path.join(ROOT, 'public', 'assets')
ASSETS_SRC = os.path.join(ROOT, 'assets-src')

# (fragment source, dossier cible, nom de fichier, catégorie, usage proposé)
FONDS = [
    ('Arène_néon_du_datacenter-4', 'stages', 'stage_neon_datacenter', 'arène', 'arène néon datacenter (réserve)'),
    ('Arène_néon_du_laboratoire_réseau-1', 'stages', 'stage_neon_labo_reseau', 'arène', 'arène néon labo réseau (réserve)'),
    ('Arène_néon_du_serveur_géant-3', 'stages', 'stage_neon_serveur_geant', 'arène', 'arène néon serveur géant (réserve)'),
    ('Duel_de_centres_de_données_rétro-3', 'stages', 'stage_duel_datacenters', 'arène', 'duel de centres de données rétro (réserve)'),
    ('Fond_arcade_de_duel_aux_circuits_électriques-4', 'stages', 'stage_arcade_circuits', 'arène', 'fond arcade duel circuits électriques (réserve)'),
    ('Arcade_rétro_aux_néons_vertst-2', 'stages', 'stage_arcade_neons_verts', 'arène', 'arcade rétro néons verts (réserve)'),
    ('Arcade_cyber_en_quatre_cartes_pixel-6', 'decors', 'arcade_cyber_cartes', 'décor', '4 cartes arcade cyber (planche complète)'),
    ('Borne_d’arcade_dans_la_chambre_cybernétique-1', 'decors', 'borne_chambre_cyber', 'décor', 'borne d’arcade, chambre cybernétique'),
    ('Cafétéria_conviviale_du_campus-k8', 'decors', 'cafeteria_campus', 'décor', 'cafétéria conviviale du campus'),
    ('Centre_de_commande_cybernétique_néon-5', 'decors', 'centre_commande_neon', 'décor', 'centre de commande cybernétique néon'),
    ('Centre_réseau_aux_écrans_cyan-h6', 'decors', 'centre_reseau_cyan', 'décor', 'centre réseau aux écrans cyan'),
    ('Galerie_des_trophées_d’arcade-k7', 'decors', 'galerie_trophees', 'décor', 'galerie des trophées d’arcade'),
    ('Grande_salle_de_duels_rétro-j3', 'decors', 'grande_salle_duels', 'décor', 'grande salle de duels rétro'),
    ('Grande_salle_de_jeu_est-l5', 'decors', 'salle_jeu_est', 'décor', 'grande salle de jeu est'),
    ('Promenade_néon_au_coucher_du_soleil-2', 'decors', 'promenade_neon', 'décor', 'promenade néon au coucher du soleil'),
    ('Réception_nocturne,_atelier_hacker_et_serveurs-1', 'decors', 'reception_nocturne', 'décor', 'réception nocturne, atelier hacker et serveurs'),
    ('Toit_du_campus_sous_l’orage-5', 'decors', 'toit_campus_orage', 'décor', 'toit du campus sous l’orage'),
    ('Tunnel_serveur_néon,_portail_vers_l’arène-2', 'decors', 'tunnel_serveur_portail', 'décor', 'tunnel serveur néon, portail vers l’arène'),
]

INVENTAIRES = [
    'Inventaire_de_sprites_du_labo_Linux_rétro-4',
    'Inventaire_de_sprites_pixel_art_du_café-7',
    'Inventaire_de_sprites_pour_duel_néon-8',
    'Inventaire_pixel_art_d’un_centre_réseau-5',
    'Inventaire_pixel_art_d’équipement_informatique-3',
]


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for ch in iter(lambda: f.read(1 << 20), b''):
            h.update(ch)
    return h.hexdigest()


def find_src(fragment):
    hits = [f for f in os.listdir(RECUP) if fragment in f]
    if len(hits) != 1:
        raise SystemExit(f'source ambiguë: {fragment!r} -> {hits}')
    return os.path.join(RECUP, hits[0])


def key_magenta(im):
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 195 and g < 60 and b > 195:
                px[x, y] = (r, g, b, 0)
    return im


def main():
    served = {}
    for d in ('stages', 'screens', 'aistudio'):
        dp = os.path.join(PUB, d)
        for f in os.listdir(dp):
            served[sha(os.path.join(dp, f))] = f'{d}/{f}'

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

    rows = []
    for fragment, target, name, cat, usage in FONDS:
        src = find_src(fragment)
        s = sha(src)
        if s in served:
            print('DOUBLON ignoré:', fragment, '==', served[s])
            continue
        if s not in known:
            log.append([name, os.path.basename(src), s])
        im = Image.open(src).convert('RGBA')
        im = key_magenta(im)
        alpha = im.getchannel('A')
        has_alpha = alpha.getextrema()[0] < 255
        out_dir = os.path.join(PUB, target)
        os.makedirs(out_dir, exist_ok=True)
        if has_alpha:
            out = os.path.join(out_dir, name + '.png')
            im.save(out, optimize=True)
        else:
            out = os.path.join(out_dir, name + '.jpg')
            im.convert('RGB').save(out, quality=90)
        kb = os.path.getsize(out) // 1024
        rows.append((os.path.basename(src), f'{target}/{name}', cat, usage, f'{kb} Ko', im.size))
        print('OK', target + '/' + name, f'{kb} Ko', im.size, 'alpha' if has_alpha else 'opaque')

    # inventaires de salles -> assets-src (hors build)
    inv_dir = os.path.join(ASSETS_SRC, 'salles-16dec')
    os.makedirs(inv_dir, exist_ok=True)
    for fragment in INVENTAIRES:
        src = find_src(fragment)
        s = sha(src)
        if s not in known:
            log.append([fragment.split('-')[0], os.path.basename(src), s])
        shutil.copy2(src, os.path.join(inv_dir, os.path.basename(src)))
        print('OK assets-src/salles-16dec/' + os.path.basename(src))

    with open(log_path, 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)

    # doc
    lines = [
        '# KERNEL KOMBAT II — Décors & fonds 16/12 (Vibe 1)',
        '',
        'Branche `tache/avatars-salon-16dec`. Fonds exportés depuis le stock 15/12 (`public/assets/recup/`, originaux intacts,',
        'SHA-256 dans `tools/salon_16dec_sources.json`), **dédupliqués par empreinte** contre stages/screens/aistudio existants.',
        'PNG à fond magenta keyés (transparence) ; scènes opaques en JPEG q90. **Destinés au raccordement** (Vibe 2 choisit quoi brancher) ;',
        'aucune salle, carte ou collision créée/modifiée ici. Aperçu validé = fichiers exportés, PAS de rendu en jeu vérifié.',
        '',
        '| Source (recup) | Export | Catégorie | Usage proposé | Poids | Dimensions |',
        '|---|---|---|---|---|---|',
    ]
    for src, out, cat, usage, kb, size in rows:
        lines.append(f'| `{src[:60]}` | `{out}` | {cat} | {usage} | {kb} | {size[0]}×{size[1]} |')
    lines += [
        '',
        '## Inventaires de salles (hors build, `assets-src/salles-16dec/`)',
        '',
        '5 planches 1536×1024 pour construire de futures salles (tiles) : labo Linux rétro, café, duel néon, centre réseau, équipement informatique.',
        'L’inventaire arcade rétro est déjà utilisé comme `objets_arcade`. Aucune nouvelle salle créée dans ce lot.',
        '',
    ]
    with open(os.path.join(ROOT, 'docs', 'DECORS-2026-12-16.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    print('doc -> docs/DECORS-2026-12-16.md,', len(rows), 'fonds')


if __name__ == '__main__':
    main()
