#!/usr/bin/env python3
"""Finitions graphiques 16/12 — remplacements SURS (mêmes slots, sémantique conservée).

Lot "décors" : on ne touche ni aux maps (.tmj/.tsj), ni au code, ni aux règles :
- public/assets/maps/tilesets/prov.png  <- planche de tuiles architecturales (mêmes 4 cases
  32x32, mêmes ids : gid1/gid2 = sols, gid4 = mur 'collides' du .tsj inchangé)
- public/assets/screens/title.jpg  <- Hall pixelisé campus (fond AuthScreen)
- public/assets/screens/lobby.jpg  <- Salon d'entreprise Redmond (salon réseau)
- public/assets/stages/openspace.jpg   <- Arène néon du laboratoire réseau
- public/assets/stages/windows_rack.jpg  <- Arène néon du serveur géant

Chaque remplacement est tracé (source recup, SHA-256, cible). Le fond magenta de la
planche de tuiles n'est retiré que pour les cases retenues (les tuiles sont des éléments
pleins : on ne détoure pas un décor plein, on prend la case entière redimensionnée).

Usage: python tools/prepare_finitions_16dec.py
"""
import hashlib
import json
import os
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
LOG = os.path.join(ROOT, 'tools', 'finitions_16dec_log.json')


def sha256(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def log(entry):
    entries = json.load(open(LOG)) if os.path.exists(LOG) else []
    entries.append(entry)
    json.dump(entries, open(LOG, 'w'), ensure_ascii=False, indent=1)
    print(f"OK {entry['cible']} <- {entry['source']} sha256={entry['sha256'][:16]}…")


def save_jpg(img, dest, quality=88):
    img.convert('RGB').save(dest, quality=quality)
    log({'lot': 'décors', 'cible': os.path.relpath(dest, ROOT),
         'source': entry_src, 'sha256': entry_sha})


# --- 1. prov.png : 4 tuiles 32x32 depuis la planche architecturale (cases 256x256) ---
SRC_TILES = '2026-12-15_Planche_de_tuiles_architecturales_en_pixel_art-1_e28b99b0.png'
# cases retenues (row, col) dans la grille 6x4 : sols r0c0 (pierre), r0c1 (sombre),
# case libre r0c5 (marbre), mur r1c0 (porte sombre avec lampes) pour gid4 'collides'
TILE_CELLS = [(0, 0), (0, 1), (0, 5), (1, 0)]

# --- 2..5. écrans et arènes plein cadre (remplacement de fichier, même slot) ---
SWAPS = [
    ('2026-12-15_Hall_pixelisé,_matchs_au_cœur_du_campus-1_685dc552.png',
     'public/assets/screens/title.jpg'),
    ('2026-12-15_Salon_d’entreprise_bleu_à_Redmond-l4_550fcb70.png',
     'public/assets/screens/lobby.jpg'),
    ('2026-12-15_Arène_néon_du_laboratoire_réseau-1_32cd2a2f.png',
     'public/assets/stages/openspace.jpg'),
    ('2026-12-15_Arène_néon_du_serveur_géant-3_bed00db5.png',
     'public/assets/stages/windows_rack.jpg'),
]


def main():
    global entry_src, entry_sha
    # 1. tuiles
    src = os.path.join(RECUP, SRC_TILES)
    entry_src, entry_sha = SRC_TILES, sha256(src)
    im = Image.open(src).convert('RGB')
    cw, ch = im.size[0] // 6, im.size[1] // 4
    out = Image.new('RGB', (4 * 32, 32))
    for i, (r, c) in enumerate(TILE_CELLS):
        cell = im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
        # décor plein : le magenta résiduel (autour des portes) est rempli par la
        # couleur dominante des bords de la case, jamais par du transparent
        px = cell.load()
        w, h = cell.size
        border = [px[x, 0] for x in range(w)] + [px[x, h - 1] for x in range(w)] +                  [px[0, y] for y in range(h)] + [px[w - 1, y] for y in range(h)]
        def is_magenta(p2):
            return p2[0] > 235 and p2[1] < 35 and p2[2] > 235
        border = [p2 for p2 in border if not is_magenta(p2)]
        fill = border[len(border) // 2] if border else (40, 40, 60)
        for y in range(h):
            for x in range(w):
                if is_magenta(px[x, y]):
                    px[x, y] = fill
        cell = cell.resize((32, 32), Image.NEAREST)
        out.paste(cell, (i * 32, 0))
    dest = os.path.join(ROOT, 'public', 'assets', 'maps', 'tilesets', 'prov.png')
    out.save(dest)
    log({'lot': 'décors', 'cible': 'public/assets/maps/tilesets/prov.png',
         'source': SRC_TILES, 'sha256': entry_sha, 'note': '4 tuiles 32x32, ids gid inchangés'})

    # 2..5. swaps plein cadre
    for src_name, rel in SWAPS:
        src = os.path.join(RECUP, src_name)
        entry_src, entry_sha = src_name, sha256(src)
        im = Image.open(src).convert('RGB')
        dest = os.path.join(ROOT, rel)
        save_jpg(im, dest)


if __name__ == '__main__':
    main()
