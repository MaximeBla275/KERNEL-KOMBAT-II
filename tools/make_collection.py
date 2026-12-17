#!/usr/bin/env python3
"""Collection de sprites 16/12 : organise tout le stock utilisable et exporte le dernier lot.

1. `avatar_chibi_emotes2` : 24 émotes du MÊME chibi pilote (planche « chibi de Linus 24 poses »,
   en réalité le chauve à sweat — émotes front) -> grille 6x4, tags emote2_01..24.
2. Réserve organisée : copie (originaux recup/ intacts) vers assets-src/reserve/<cat>/ des planches
   non encore exploitées, dédupliquées par SHA-256, avec index assets-src/reserve/INDEX.json
   (fichier, sha256, catégorie, statut). Les 12 pingouins chibi = identité Root Tux secret ->
   reserve, NON sélectionnable.
3. Doc maîtresse : docs/COLLECTION-SPRITES-2026-12-16.md (générée en partie, éditable).

Usage: python tools/make_collection.py
"""
import hashlib
import json
import os
import re
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_hud_vfx_exports import find_src
from make_ui_exports import grid_cells

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
ASRC = os.path.join(ROOT, 'assets-src')
RESERVE = os.path.join(ASRC, 'reserve')

EMOTES2 = ('Planche_sprite_chibi_de_Linus,_24_poses-9', 'avatar_chibi_emotes2')

# planches reserve (fichier fragment -> dossier reserve, note)
RESERVE_FILES = [
    ('Marcheur_chibi_en_pixel_art', 'avatars-chibi', 'marche 4 directions x6 du chibi pilote (doublon d’usage avec avatar_chibi)'),
    ('chibi_24_poses_pixel_art-12', 'avatars-chibi', '24 poses front du chibi pilote (émotes doublon)'),
    ('Sprites chibi GNU en pixel art 6×6-11', 'avatars-chibi', 'GNU chibi 6x6, émotes front uniquement (pas de 4 directions)'),
    ('Avatar GNU chibi en pixel art-12', 'avatars-chibi', 'GNU chibi 6x4 (variantes)'),
    ('Douze pingouins chibi en pixel art-17', 'avatars-chibi', 'ROOT TUX SECRET (pingouin à auréole) — réservé, jamais sélectionnable'),
    ('Feuille de sprites RPG rétro, 4 directions-4', 'perso-rpg', 'feuille RPG 4 directions générique'),
    ('Sprites de course RPG au chapeau rouge-9', 'perso-rpg', 'course RPG espion'),
    ('Sprites d’émotes RPG au chapeau rouge-10', 'perso-rpg', 'émotes RPG espion'),
    ('Ombre au chapeau rouge-2', 'perso-rpg', 'ombre espion'),
    ('Planche de sprites _ garde au bouclier rouge-8', 'perso-rpg', 'garde bouclier rouge (Red Hat)'),
    ('38951cbf', 'perso-rpg', 'attaques/boucliers/réactions génériques (Spritesheet rétro)'),
    ('Planche_de_sprites_arcade_rétro-1', 'objets', 'planche arcade rétro générique'),
    ('Planche_de_sprites_du_combattant_16-bit-6', 'perso-rpg', 'combattant 16-bit générique'),
    ('Planche_du_combattant_rétro_au_clavier_flottant-2', 'perso-rpg', 'combattant clavier flottant'),
    ('combattant_rageur-7', 'perso-rpg', 'combattant rageur 6x6 (Linus arène)'),
    ('Écran_de_victoire_cyber_rétro-4', 'ui', 'écran victoire (déjà exporté en screens/)'),
]


def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for ch in iter(lambda: f.read(1 << 20), b''):
            h.update(ch)
    return h.hexdigest()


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

    # --- 1. émotes2 ---
    frag, name = EMOTES2
    src = find_src(frag)
    s = sha(src)
    if s not in known:
        log.append([name, os.path.basename(src), s])
    tags = [f'emote2_{i + 1:02d}' for i in range(24)]
    grid_cells(src, name, 6, 4, 256, 256, tags,
               '24 émotes front du chibi pilote (source « chibi de Linus 24 poses » = même personnage que avatar_chibi).')

    # --- 2. réserve organisée ---
    # empreintes déjà connues (recup + assets-src + public) pour dédupliquer
    known_sha = set()
    for base in (RECUP, ASRC):
        for dp, dn, fn in os.walk(base):
            for f in fn:
                known_sha.add(sha(os.path.join(dp, f)))
    pub_sha = set()
    for d in ('stages', 'screens', 'decors', 'sprites', 'icons', 'chars'):
        dp = os.path.join(ROOT, 'public', 'assets', d)
        for dp2, dn, fn in os.walk(dp):
            for f in fn:
                pub_sha.add(sha(os.path.join(dp2, f)))

    index = []
    for frag, cat, note in RESERVE_FILES:
        try:
            src = find_src(frag)
        except SystemExit:
            print('ignoré (introuvable):', frag)
            continue
        s = sha(src)
        if s in pub_sha:
            print('déjà servi, ignoré:', os.path.basename(src))
            continue
        d = os.path.join(RESERVE, cat)
        os.makedirs(d, exist_ok=True)
        dst = os.path.join(d, os.path.basename(src))
        if not os.path.exists(dst):
            shutil.copy2(src, dst)
        if s not in known:
            log.append([cat + '/' + os.path.basename(src), os.path.basename(src), s])
        index.append({'file': f'reserve/{cat}/{os.path.basename(src)}', 'sha256': s, 'categorie': cat,
                      'statut': 'réserve', 'note': note})
        print('reserve:', cat + '/' + os.path.basename(src)[:60])

    # index complet de la réserve : tout fichier de assets-src/reserve
    with open(os.path.join(RESERVE, 'INDEX.json'), 'w', encoding='utf-8') as f:
        json.dump({'note': 'Réserve organisée — sources non servies en jeu, dédupliquées par SHA-256. '
                           'Les originaux restent dans public/assets/recup/ (ne jamais supprimer).',
                   'entries': index}, f, ensure_ascii=False, indent=1)

    with open(log_path, 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print('emotes2 + reserve OK, sources log:', len(log))


if __name__ == '__main__':
    main()
