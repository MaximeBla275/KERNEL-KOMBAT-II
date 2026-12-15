#!/usr/bin/env python3
"""Prépare les fonds d'écran et écrans complets à partir des dessins récupérés
(public/assets/recup, public/assets/aistudio) :

- public/assets/screens/ : title, vs, select, victory, defeat, lobby (1600px)
- public/assets/stages/  : openspace, datacenter, redmond_cathedral, windows_rack
                          (bandes panoramiques rognées, 1600px)

Usage: python tools/prepare_screen_assets.py
"""

import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
AISTUDIO = os.path.join(ROOT, 'public', 'assets', 'aistudio')
OUT_SCREENS = os.path.join(ROOT, 'public', 'assets', 'screens')
OUT_STAGES = os.path.join(ROOT, 'public', 'assets', 'stages')

R = '2026-12-14_Gemini_Generated_Image_'

def recup(name):
    return os.path.join(RECUP, R + name + '.jpg')

def save(img, path, width=1600, q=82):
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.convert('RGB').save(path, quality=q)
    print(f'{os.path.relpath(path, ROOT)}  {img.size}')

def main():
    os.makedirs(OUT_SCREENS, exist_ok=True)
    os.makedirs(OUT_STAGES, exist_ok=True)

    # --- écrans complets -------------------------------------------------
    save(Image.open(recup('rl7bjlrl7bjlrl7b_c522f9a9')), os.path.join(OUT_SCREENS, 'title.jpg'))        # KERNEL KOMBAT II: THE OPEN SOURCE WAR
    save(Image.open(recup('l4tethl4tethl4te_cb6fbab7')), os.path.join(OUT_SCREENS, 'vs.jpg'))           # INSERT COIN - VS
    save(Image.open(os.path.join(AISTUDIO, 'Gemini_Generated_Image_xunx7oxunx7oxunx_21840adc.jpeg')),
         os.path.join(OUT_SCREENS, 'select.jpg'))                                                       # SELECT YOUR FIGHTER
    save(Image.open(recup('4n2pin4n2pin4n2p_a6ab6d68')), os.path.join(OUT_SCREENS, 'lobby.jpg'))        # PRE-MATCH RPG LOBBY

    end = Image.open(recup('8wxc8u8wxc8u8wxc_39fe4d0a'))  # panneau VICTOIRE! (gauche) / DÉFAITE! (droite)
    w, h = end.size
    save(end.crop((0, 0, w // 2, h)), os.path.join(OUT_SCREENS, 'victory.jpg'), width=1000)
    save(end.crop((w // 2, 0, w, h)), os.path.join(OUT_SCREENS, 'defeat.jpg'), width=1000)

    # --- fonds de scène (panoramas) --------------------------------------
    qiut = Image.open(recup('qiut95qiut95qiut_f4e21831'))  # 2720x1530, 2 bandes
    w, h = qiut.size
    save(qiut.crop((0, int(h * 0.055), w, h // 2)), os.path.join(OUT_STAGES, 'openspace.jpg'))        # THE OFFICE ARENA
    save(qiut.crop((0, h // 2 + int(h * 0.055), w, h)), os.path.join(OUT_STAGES, 'datacenter.jpg'))    # THE SERVER FARM

    g6 = Image.open(recup('g6azd4g6azd4g6az_3f00a28f'))  # 2336x1752, in-game cathédrale (sans HUD ni persos)
    w, h = g6.size
    save(g6.crop((0, int(h * 0.20), w, int(h * 0.38))), os.path.join(OUT_STAGES, 'redmond_cathedral.jpg'))

    xt = Image.open(recup('xtvn4bxtvn4bxtvn_f64bf235'))  # 2720x1530, in-game garage workshop
    w, h = xt.size
    save(xt.crop((0, int(h * 0.60), w, int(h * 0.92))), os.path.join(OUT_STAGES, 'windows_rack.jpg'))


if __name__ == '__main__':
    main()
