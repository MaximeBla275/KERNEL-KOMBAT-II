#!/usr/bin/env python3
"""Génère src/data/fighterSheets.ts à partir des spritesheets récupérées.

- copie les planches dans public/assets/chars/<fighter>.jpg
- détecte la grille de cellules de chaque planche (voir detect_sheet_grid)
- émet la config TS utilisée par spriteSheetLoader
- écrit une planche de vérification /tmp/fighter_sheets_check.jpg

Usage: python tools/generate_fighter_sheets.py
"""
import json
import os
import shutil
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from detect_sheet_grid import detect, pose_map

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
OUT_ASSETS = os.path.join(ROOT, 'public', 'assets', 'chars')
OUT_TS = os.path.join(ROOT, 'src', 'data', 'fighterSheets.ts')

# fighterId -> nom de fichier dans recup (planche de préférence "base", sinon "expansion")
FIGHTERS = {
    'gates': '2026-12-14_Gemini_Generated_Image_ohrjmeohrjmeohrj_2015bfae.jpg',
    'arch': '2026-12-14_Gemini_Generated_Image_twadwctwadwctwad_7010fa5e.jpg',
    'stallman': '2026-12-14_Gemini_Generated_Image_nn4lsznn4lsznn4l_480d14e2.jpg',
    'redhat': '2026-12-14_Gemini_Generated_Image_4kffhb4kffhb4kff_6d9a2f9b.jpg',
    'debian': '2026-12-14_Gemini_Generated_Image_rd7is4rd7is4rd7i_4ab0cc68.jpg',
    'ballmer': '2026-12-14_Gemini_Generated_Image_rkk9jsrkk9jsrkk9_59a55764.jpg',
    'clippy': '2026-12-14_Gemini_Generated_Image_nls96onls96onls9_a1865451.jpg',
    'bsod': '2026-12-14_Gemini_Generated_Image_cxpexucxpexucxpe_3593dcd5.jpg',
    'explorer': '2026-12-14_Gemini_Generated_Image_f4rhrsf4rhrsf4rh_252c1c3f.jpg',
    'cortana': '2026-12-14_Gemini_Generated_Image_c4vgunc4vgunc4vg_51d8321d.jpg',
}

POSES = ['idle', 'jab', 'attack', 'shield', 'hit', 'ko', 'victory']


def main():
    os.makedirs(OUT_ASSETS, exist_ok=True)
    config = {}
    check_cells = []  # (fighter, pose, frameIdx, crop) pour la planche de vérif

    for fid, fname in FIGHTERS.items():
        src = os.path.join(RECUP, fname)
        dst = os.path.join(OUT_ASSETS, f'{fid}.jpg')
        shutil.copyfile(src, dst)
        W, H, rows = detect(src)
        poses = pose_map(W, H, rows)
        config[fid] = {'url': f'/assets/chars/{fid}.jpg', 'rows': len(rows), 'cells': poses}
        print(f'{fid}: {len(rows)} rangées, poses OK -> {dst}')
        # 1 frame par pose pour la planche de vérif
        img = Image.open(src).convert('RGB')
        for pose in POSES:
            box = poses[pose][0]
            x0, y0 = int(box[0] * W), int(box[1] * H)
            x1, y1 = int((box[0] + box[2]) * W), int((box[1] + box[3]) * H)
            check_cells.append((fid, pose, img.crop((x0, y0, x1, y1)).resize((96, 96))))

    ts = [
        '// Généré par tools/generate_fighter_sheets.py — ne pas éditer à la main.',
        '// Boxes normalisées [x, y, w, h] des cellules par pose, détectées sur les spritesheets.',
        "import type { FighterId } from '../types/game';",
        '',
        'export interface FighterSheetConfig {',
        '  url: string;',
        '  cells: Record<string, [number, number, number, number][]>;',
        '}',
        '',
        'export const FIGHTER_SHEET_CONFIG: Partial<Record<FighterId, FighterSheetConfig>> = ',
        json.dumps({k: {'url': v['url'], 'cells': v['cells']} for k, v in config.items()}, indent=2),
        ';',
        '',
    ]
    with open(OUT_TS, 'w', encoding='utf-8') as f:
        f.write('\n'.join(ts))
    print('config écrite:', OUT_TS)

    # planche de vérification : grille fighter x pose
    cols = len(POSES)
    rows_n = len(FIGHTERS)
    sheet = Image.new('RGB', (cols * 100, rows_n * 116), (10, 12, 20))
    d = ImageDraw.Draw(sheet)
    for i, (fid, pose, crop) in enumerate(check_cells):
        r, c = divmod(i, cols)
        x, y = c * 100 + 2, r * 116 + 16
        sheet.paste(crop, (x, y))
        d.text((x, r * 116 + 2), f'{fid}:{pose}', fill=(255, 255, 0))
    sheet.save('/tmp/fighter_sheets_check.jpg', quality=88)
    print('planche de vérif: /tmp/fighter_sheets_check.jpg')


if __name__ == '__main__':
    main()
