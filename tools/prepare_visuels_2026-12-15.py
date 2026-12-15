#!/usr/bin/env python3
"""Prépare les nouveaux visuels 2D (fournée 2026-12-15 de public/assets/recup) :

- public/assets/screens/logo.png        : logo rétro, fond blanc -> transparent
- public/assets/screens/vs_banner.png   : bannière "VS" extraite de la planche éclairs/VS
- public/assets/screens/banner_win.png / banner_lose.png / banner_draw.png
                                        : annonces YOU WIN / YOU LOSE / DRAW (planche 4x4, fond magenta)
- public/assets/screens/victory_cyber.jpg / defeat_cyber.jpg : écrans de fin cyber (1600px)
- public/assets/stages/datacenter.jpg  : remplacé par l'arène néon du serveur géant (1600px)

Le détourage se fait par flood-fill depuis les bords (couleur du pixel de coin),
puis recadrage automatique sur le contenu. Aucun découpage de sprite en dur dans le code :
ici on ne produit que des images prêtes à l'emploi.

Usage: python tools/prepare_visuels_2026-12-15.py
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
SCREENS = os.path.join(ROOT, 'public', 'assets', 'screens')
STAGES = os.path.join(ROOT, 'public', 'assets', 'stages')

P = '2026-12-15_'

LOGO = P + 'Logo_rétro_KERNEL_KOMBAT_II_en_pixels-4_50e1f97a.png'
VS_PLANCHE = P + 'Éclairs_électriques_et_VS_rétro-6_d23dd2b7.png'
ANNONCES = P + 'Annonces_de_match_16-bit_en_pixel_art-1_a3035602.png'
VICTOIRE = P + 'Écran_de_victoire_cyber_rétro-4_85d0b05f.png'
DEFAITE = P + 'Arène_rétro-tech_après_la_défaite-3_58788dda.png'
ARENE_NEON = P + 'Arène_néon_du_serveur_géant-3_bed00db5.png'


def recup(name):
    return os.path.join(RECUP, name)


def key_transparent(img, tol=110):
    """Rend transparente la couleur de fond (pixel de coin) par flood-fill depuis les bords."""
    img = img.convert('RGBA')
    w, h = img.size
    bg = img.getpixel((0, 0))
    mask = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(mask)
    # flood fill manuel depuis les 4 bords
    from collections import deque
    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h:
            continue
        i = y * w + x
        if visited[i]:
            continue
        visited[i] = 1
        r, g, b, a = img.getpixel((x, y))
        if abs(r - bg[0]) <= tol and abs(g - bg[1]) <= tol and abs(b - bg[2]) <= tol and a > 0:
            mask.putpixel((x, y), 255)
            q.append((x + 1, y)); q.append((x - 1, y)); q.append((x, y + 1)); q.append((x, y - 1))
    # pose l'alpha : 0 là où le fond a été atteint
    px = img.load()
    mp = mask.load()
    for y in range(h):
        for x in range(w):
            if mp[x, y]:
                r, g, b, a = px[x, y]
                px[x, y] = (r, g, b, 0)
    return img


def crop_content(img):
    bbox = img.getchannel('A').getbbox()
    return img.crop(bbox) if bbox else img


def save_png(img, path):
    img.save(path)
    print(f'{os.path.relpath(path, ROOT)}  {img.size}')


def save_jpg(img, path, width=1600, q=85):
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.convert('RGB').save(path, quality=q)
    print(f'{os.path.relpath(path, ROOT)}  {img.size}')


def main():
    os.makedirs(SCREENS, exist_ok=True)
    os.makedirs(STAGES, exist_ok=True)

    # 1. Logo : fond blanc -> transparent, recadré
    logo = crop_content(key_transparent(Image.open(recup(LOGO))))
    save_png(logo, os.path.join(SCREENS, 'logo.png'))

    # 2. Bannière VS : rangée du bas de la planche, 6 cellules, on prend la 3e (rouge/orange)
    vs = Image.open(recup(VS_PLANCHE))
    w, h = vs.size
    row_h = h // 2  # la rangée VS est dans la moitié basse
    cell_w = w // 6
    cell = vs.crop((2 * cell_w, row_h, 3 * cell_w, h))
    cell = crop_content(key_transparent(cell))
    save_png(cell, os.path.join(SCREENS, 'vs_banner.png'))

    # 3. Annonces match : planche 4x4 (WIN / LOSE / DRAW / NEW RECORD), colonne 2 (dorée avec rayons)
    ann = Image.open(recup(ANNONCES))
    w, h = ann.size
    cw, ch = w // 4, h // 4
    for row, name in [(0, 'banner_win'), (1, 'banner_lose'), (2, 'banner_draw')]:
        cell = ann.crop((cw, row * ch, 2 * cw, (row + 1) * ch))
        cell = crop_content(key_transparent(cell))
        save_png(cell, os.path.join(SCREENS, name + '.png'))

    # 4. Écrans de fin cyber (fond plein, jpg 1600px)
    save_jpg(Image.open(recup(VICTOIRE)), os.path.join(SCREENS, 'victory_cyber.jpg'))
    save_jpg(Image.open(recup(DEFAITE)), os.path.join(SCREENS, 'defeat_cyber.jpg'))

    # 5. Stage datacenter : arène néon du serveur géant
    save_jpg(Image.open(recup(ARENE_NEON)), os.path.join(STAGES, 'datacenter.jpg'))


if __name__ == '__main__':
    main()
