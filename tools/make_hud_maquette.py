#!/usr/bin/env python3
"""Maquette HUD 16/12 (Vibe 1) : prévisualisation du NOUVEAU HUD (exports images) en situation,
à côté des captures du HUD actuel (HTML/CSS) prises en jeu.

Produit docs/images/hud-16dec/ :
- hud-new-combat-1280.png / hud-new-combat-520.png  (barres pleine + à 23 %, chrono, round)
- hud-new-ko-1280.png / hud-new-draw-1280.png / hud-new-victoire-1280.png (annonces centrées)
- hud-new-vs-1280.png (écran VS : portraits + médaillon vs)

Canvas arène réel = 480x240 (CANVAS_W/H), affiché en w-full (ex. 1244 px à fenêtre 1280).
Les maquettes sont à l'échelle page 1280x800 ; la variante 520x400 vérifie la lisibilité
en petite fenêtre. Aucun fichier de code modifié.

Usage: python tools/make_hud_maquette.py
"""
import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
CHARS = os.path.join(ROOT, 'public', 'assets', 'chars')
STAGES = os.path.join(ROOT, 'public', 'assets', 'stages')
DOCIMG = os.path.join(ROOT, 'docs', 'images', 'hud-16dec')
BG = (11, 14, 23, 255)  # #0b0e17


def load(name):
    m = json.load(open(os.path.join(SPR, name, name + '.json'), encoding='utf-8'))
    img = Image.open(os.path.join(SPR, name, m['image'])).convert('RGBA')
    return m, img


def frame(m, img, i):
    f = m['frames'][i]
    return img.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def tag_frame(m, tag, k=0):
    t = m['tags'][tag]
    return frame(m, tag_img[tag][0], t['from'] + min(k, t['to'] - t['from']))


tag_img = {}


def T(name, tag, k=0):
    if name not in tag_img:
        tag_img[name] = load(name)
    m, img = tag_img[name]
    t = m['tags'][tag]
    return frame(m, img, t['from'] + min(k, t['to'] - t['from']))


def fit(spr, w, h):
    s = min(w / spr.width, h / spr.height)
    return spr.resize((max(1, round(spr.width * s)), max(1, round(spr.height * s))), Image.LANCZOS)


def paste_fit(canvas, spr, cx, y_top, max_w, max_h):
    s = fit(spr, max_w, max_h)
    canvas.alpha_composite(s, (round(cx - s.width / 2), y_top))
    return s.width, s.height


def draw_barre(canvas, x, y, w, h, fill_tag, ratio, cadre_g=True):
    """Barre de vie image : cadre + remplissage rogné proportionnellement (ancrage gauche)."""
    cadre = T('hud_elements', 'barre_cadre_jaune_g' if cadre_g else 'barre_cadre_jaune_d')
    cs = fit(cadre, w, h)
    canvas.alpha_composite(cs, (x, y))
    fill = T('hud_elements', fill_tag)
    fb = fill.getbbox()
    if fb and ratio > 0:
        fw = max(1, round((fb[2] - fb[0]) * ratio))
        if cadre_g:  # ancre gauche
            part = fill.crop((fb[0], fb[1], min(fb[0] + fw, fb[2]), fb[3]))
        else:        # ancre droite (miroir)
            part = fill.crop((max(fb[0], fb[2] - fw), fb[1], fb[2], fb[3]))
        ps = fit(part, cs.width, cs.height)
        canvas.alpha_composite(ps, (x + (cs.width - ps.width) // 2, y + (cs.height - ps.height) // 2))
    return cs.width, cs.height


def draw_chrono(canvas, cx, y, text, h=44, rouge=False):
    x = cx
    total_w = sum(int(h * 0.86) + 6 for _ in text)
    x = cx - total_w // 2
    for ch in text:
        spr = T('chiffres_retro', f'd{ch}_rouge' if rouge else f'd{ch}')
        s = fit(spr, int(h * 0.86), h)
        canvas.alpha_composite(s, (x, y))
        x += s.width + 6


def cover(img, w, h):
    s = max(w / img.width, h / img.height)
    r = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    return r.crop(((r.width - w) // 2, (r.height - h) // 2, (r.width + w) // 2, (r.height + h) // 2))


def base_page(W, H, stage='windows_rack.jpg'):
    page = Image.new('RGBA', (W, H), BG)
    st = Image.open(os.path.join(STAGES, stage)).convert('RGBA')
    # arène en bas de page (canvas 480x240 affiché w-full) : cover
    arena_h = int(H * 0.52)
    page.alpha_composite(cover(st, W, arena_h), (0, H - arena_h))
    return page


def label(draw, x, y, txt):
    draw.text((x, y), txt, fill=(255, 220, 120, 255), stroke_width=2, stroke_fill=(0, 0, 0, 255))


def combat_layout(W, H, barre_ratio_l=1.0, barre_ratio_r=0.23, chrono='60', annonce=None, annonce_tag=None, annonce_k=3):
    page = base_page(W, H)
    d = ImageDraw.Draw(page)
    bw = int(W * 0.36)
    bh = int(bw * 160 / 896)
    yb = int(H * 0.03)
    # portraits à côté des barres
    for side, ch in ((0, 'tux.jpg'), (1, 'ballmer.jpg')):
        p = Image.open(os.path.join(CHARS, ch)).convert('RGBA')
        ps = fit(p, int(W * 0.055), int(W * 0.055))
        bx = int(W * 0.08) + bw + 8 if side == 0 else W - int(W * 0.08) - bw - 8 - ps.width
        page.alpha_composite(ps, (bx, yb))
    draw_barre(page, int(W * 0.08), yb, bw, bh, 'barre_vert', barre_ratio_l, cadre_g=True)
    draw_barre(page, W - int(W * 0.08) - bw, yb, bw, bh, 'barre_rouge', barre_ratio_r, cadre_g=False)
    draw_chrono(page, W // 2, yb + 4, chrono, h=int(H * 0.055))
    # round 1 petit au centre
    r1 = T('annonces_round', 'round1', 3)
    paste_fit(page, r1, W // 2, int(H * 0.12), int(W * 0.2), int(H * 0.07))
    # super barre
    sb = T('hud_elements', 'barre_cyan')
    paste_fit(page, sb, int(W * 0.08) + bw // 2, yb + bh + 6, int(bw * 0.5), int(H * 0.03))
    if annonce:
        a = T(annonce, annonce_tag, annonce_k)
        paste_fit(page, a, W // 2, int(H * 0.30), int(W * 0.55), int(H * 0.35))
    return page


def main():
    os.makedirs(DOCIMG, exist_ok=True)
    combat_layout(1280, 800).convert('RGB').save(os.path.join(DOCIMG, 'hud-new-combat-1280.png'))
    combat_layout(520, 400, barre_ratio_l=0.85, barre_ratio_r=0.23, chrono='42').convert('RGB').save(os.path.join(DOCIMG, 'hud-new-combat-520.png'))
    combat_layout(1280, 800, barre_ratio_l=0.12, barre_ratio_r=0.0, chrono='0', annonce='annonces_combat', annonce_tag='ko').convert('RGB').save(os.path.join(DOCIMG, 'hud-new-ko-1280.png'))
    combat_layout(1280, 800, barre_ratio_l=0.4, barre_ratio_r=0.4, chrono='0', annonce='annonces_match', annonce_tag='draw').convert('RGB').save(os.path.join(DOCIMG, 'hud-new-draw-1280.png'))
    combat_layout(1280, 800, barre_ratio_l=1.0, barre_ratio_r=0.0, chrono='0', annonce='annonces_match', annonce_tag='you_win').convert('RGB').save(os.path.join(DOCIMG, 'hud-new-victoire-1280.png'))
    # écran VS : poses idle réelles des atlas de combat (comme en jeu)
    vs = base_page(1280, 800, stage='openspace.jpg')
    d = ImageDraw.Draw(vs)
    for side, atlas in ((0, 'tux_mage'), (1, 'ballmer_atlas')):
        idle = T(atlas, 'idle', 0)
        ps = fit(idle, 340, 340)
        vs.alpha_composite(ps, (int(1280 * 0.10) if side == 0 else 1280 - int(1280 * 0.10) - ps.width, 230))
        label(d, (int(1280 * 0.10) if side == 0 else 1280 - int(1280 * 0.10)), 590, atlas + ' idle')
    eclair = T('vfx_eclair_vs', 'eclair_hero', 2)
    paste_fit(vs, eclair, 640, 180, 260, 420)
    medal = T('vfx_eclair_vs', 'vs', 1)
    paste_fit(vs, medal, 640, 400, 220, 300)
    label(d, 640 - 30, 730, 'vfx_eclair_vs: eclair_hero + vs')
    vs.convert('RGB').save(os.path.join(DOCIMG, 'hud-new-vs-1280.png'))
    print('OK hud maquettes ->', DOCIMG)


if __name__ == '__main__':
    main()
