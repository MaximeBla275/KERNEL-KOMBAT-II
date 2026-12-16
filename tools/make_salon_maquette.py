#!/usr/bin/env python3
"""Maquette salon 16/12 : rend hall.tmj et linux_lab.tmj en 1:1 (tuile = 32 px, comme WorldView)
et place les exports du lot salon à la TAILLE RÉELLE DU JEU (avatar 56 px de haut = AVATAR_H,
objets contenus dans leur emprise de tuiles, ancre bas-centre), triés par y d'ancre.

Produit :
- docs/images/salon-16dec/maquette-hall.png / maquette-lab.png (vue d'ensemble 1:1, étiquetée)
- docs/images/salon-16dec/maquette-hall-zoom.png / maquette-lab-zoom.png (zoom x2 autour d'une zone)
- sidecars d'emprise : public/assets/sprites/<id>/<id>.emprise.json  (tag -> tuiles/ancre/z)

Aucune carte modifiée, aucune collision touchée. Usage: python tools/make_salon_maquette.py
"""
import json
import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, 'public', 'assets', 'maps')
SPR = os.path.join(ROOT, 'public', 'assets', 'sprites')
DOCIMG = os.path.join(ROOT, 'docs', 'images', 'salon-16dec')
TILE = 32
AVATAR_H = 56  # WorldView.tsx AVATAR_H


def load_export(name):
    m = json.load(open(os.path.join(SPR, name, name + '.json'), encoding='utf-8'))
    img = Image.open(os.path.join(SPR, name, m['image'])).convert('RGBA')
    return m, img


def frame_crop(m, img, i):
    f = m['frames'][i]
    return img.crop((f['x'], f['y'], f['x'] + f['w'], f['y'] + f['h']))


def tag_frame(m, tag, k=0):
    t = m['tags'][tag]
    return t['from'] + min(k, t['to'] - t['from'])


def bbox_alpha(im):
    a = im.getchannel('A')
    return a.getbbox()  # (x0,y0,x1,y1) ou None


def render_map(mapfile):
    d = json.load(open(os.path.join(MAPS, mapfile), encoding='utf-8'))
    tsj_path = os.path.join(MAPS, d['tilesets'][0]['source'])
    tsj = json.load(open(tsj_path, encoding='utf-8'))
    tileset = Image.open(os.path.join(os.path.dirname(tsj_path), tsj['image'])).convert('RGBA')
    tw, th = tsj['tilewidth'], tsj['tileheight']
    cols = tsj['columns']
    W, H = d['width'] * tw, d['height'] * th
    out = Image.new('RGBA', (W, H), (11, 14, 23, 255))  # fond canvas WorldView #0b0e17
    for layer in d['layers']:
        if layer.get('type') != 'tilelayer' or layer.get('name') == 'collision':
            continue
        data = layer['data']
        for i, gid in enumerate(data):
            if not gid:
                continue
            gid &= 0x1FFFFFFF  # retire les flags de flip
            sx = ((gid - 1) % cols) * tw
            sy = ((gid - 1) // cols) * th
            tile = tileset.crop((sx, sy, sx + tw, sy + th))
            out.alpha_composite(tile, ((i % layer['width']) * tw, (i // layer['width']) * th))
    return out, d


def emprise_of(sprite):
    """Emprise proposée en tuiles depuis l'aspect du contenu alpha (max 2x2)."""
    bb = bbox_alpha(sprite)
    if not bb:
        return 1, 1
    w, h = bb[2] - bb[0], bb[3] - bb[1]
    wt = 2 if w / h > 1.15 else 1
    ht = 2 if h / w > 1.6 else 1
    return wt, ht


def draw_object(canvas, draw, sprite, x, y, emprise, label):
    """x,y = ancre bas-centre en px monde. Boîte = emprise*32, sprite 'contain', ancre bas-centre."""
    wt, ht = emprise
    bw, bh = wt * TILE, ht * TILE
    bb = bbox_alpha(sprite)
    if bb:
        spr = sprite.crop(bb)
        s = min(bw / spr.width, bh / spr.height)
        spr = spr.resize((max(1, round(spr.width * s)), max(1, round(spr.height * s))), Image.LANCZOS)
        ox = x - spr.width // 2
        oy = y - spr.height
        canvas.alpha_composite(spr, (ox, oy))
        # boîte d'emprise en pointillés
        draw.rectangle([x - bw / 2, y - bh, x + bw / 2, y], outline=(255, 80, 80, 220), width=1)
        draw.line([x, y, x, y - bh - 8], fill=(255, 80, 80, 220), width=1)
        draw.text((x + 2, y - bh - 16), label, fill=(255, 220, 120, 255), stroke_width=2, stroke_fill=(0, 0, 0, 255))
    return y


def draw_avatar(canvas, draw, sprite, x, y, label):
    """Avatar à hauteur réelle AVATAR_H=56 px, pieds en (x,y)."""
    s = AVATAR_H / sprite.height
    spr = sprite.resize((max(1, round(sprite.width * s)), AVATAR_H), Image.LANCZOS)
    canvas.alpha_composite(spr, (x - spr.width // 2, y - AVATAR_H))
    draw.line([x - 6, y, x + 6, y], fill=(80, 255, 120, 255), width=2)
    draw.text((x + 4, y - AVATAR_H - 12), label, fill=(160, 255, 160, 255), stroke_width=2, stroke_fill=(0, 0, 0, 255))
    return y


def main():
    os.makedirs(DOCIMG, exist_ok=True)
    m_av, av = load_export('avatar_chibi')
    m_pnj, pnj = load_export('pnj_salon')
    m_obj, obj = load_export('objets_arcade')
    m_mob, mob = load_export('mobilier_salon')
    m_mac, mac = load_export('machines_salon')
    m_borne, borne = load_export('borne_arcade')

    # --- sidecars d'emprise (JSON libre, consommé par Vibe 2 au branchement) ---
    def emprise_map(m, img):
        out = {}
        for tag, t in m['tags'].items():
            spr = frame_crop(m, img, t['from'])
            wt, ht = emprise_of(spr)
            out[tag] = {'tuiles': [wt, ht], 'ancre': 'bas-centre',
                        'z': 'sol' if tag in ('tapis', 'pouf') else 'y-sort'}
        return out

    for name, m, img in (('objets_arcade', m_obj, obj), ('mobilier_salon', m_mob, mob),
                         ('machines_salon', m_mac, mac), ('pnj_salon', m_pnj, pnj)):
        side = emprise_map(m, img)
        with open(os.path.join(SPR, name, name + '.emprise.json'), 'w', encoding='utf-8') as f:
            json.dump({'note': 'emprise proposée en tuiles de 32 px, ancre bas-centre ; z: sol = rendu avant tout, y-sort = trié avec les avatars par y d’ancre',
                       'items': side}, f, ensure_ascii=False, indent=1)
        print('emprise', name, len(side), 'items')

    # --- maquette hall ---
    base, d = render_map('hall.tmj')
    canvas = base.copy()
    draw = ImageDraw.Draw(canvas)
    ents = []  # (y_ancre, callable)
    # spawn 576,640 ; npc guide 256,192 ; board 960,32 ; porte sud 544,736
    ents.append((640, lambda: draw_avatar(canvas, draw, frame_crop(m_av, av, tag_frame(m_av, 'down')), 576, 640, 'avatar_chibi down (56px)')))
    ents.append((192, lambda: draw_avatar(canvas, draw, frame_crop(m_pnj, pnj, tag_frame(m_pnj, 'pnj_employe')), 256, 192, 'pnj_employe (guide)')))
    borne_spr = frame_crop(m_borne, borne, 0)
    ents.append((140, lambda: draw_object(canvas, draw, borne_spr, 960, 140, (1, 1), 'borne_arcade 1x1')))
    placements = [
        ('mobilier_salon', m_mob, mob, 'bureau', 120, 400), ('mobilier_salon', m_mob, mob, 'chaise_bureau', 160, 440),
        ('mobilier_salon', m_mob, mob, 'plante', 60, 400), ('mobilier_salon', m_mob, mob, 'canape', 400, 200),
        ('mobilier_salon', m_mob, mob, 'table_reunion', 700, 500), ('objets_arcade', m_obj, obj, 'reception', 300, 600),
        ('objets_arcade', m_obj, obj, 'borne_espace', 1050, 300), ('objets_arcade', m_obj, obj, 'rack_serveur', 1050, 500),
        ('machines_salon', m_mac, mac, 'distributeur_1', 80, 600), ('objets_arcade', m_obj, obj, 'tapis', 500, 650),
    ]
    for src, m, img, tag, x, y in placements:
        spr = frame_crop(m, img, tag_frame(m, tag))
        wt, ht = emprise_of(spr)
        ents.append((y, lambda x=x, y=y, spr=spr, tag=tag, wt=wt, ht=ht: draw_object(canvas, draw, spr, x, y, (wt, ht), f'{tag} {wt}x{ht}')))
    for y, fn in sorted(ents, key=lambda e: e[0]):
        fn()
    canvas.convert('RGB').save(os.path.join(DOCIMG, 'maquette-hall.png'))
    # zoom x2 sur la zone spawn/bureau (400..800, 320..700)
    z = canvas.crop((20, 150, 620, 700)).resize((1200, 1100), Image.NEAREST)
    z.convert('RGB').save(os.path.join(DOCIMG, 'maquette-hall-zoom.png'))
    print('OK maquette-hall')

    # --- maquette labo ---
    base, d = render_map('linux_lab.tmj')
    canvas = base.copy()
    draw = ImageDraw.Draw(canvas)
    ents = []
    # table linux_lab:1 à 192,256 (192x96) ; sièges 224,384 (facing right) et 352,384 (facing left)
    ents.append((384, lambda: draw_avatar(canvas, draw, frame_crop(m_av, av, tag_frame(m_av, 'sit_right')), 224, 384, 'avatar sit_right siège 1')))
    ents.append((384, lambda: draw_avatar(canvas, draw, frame_crop(m_av, av, tag_frame(m_av, 'sit_left')), 352, 384, 'avatar sit_left siège 2')))
    ents.append((300, lambda: draw_avatar(canvas, draw, frame_crop(m_av, av, tag_frame(m_av, 'left')), 500, 300, 'avatar_chibi left')))
    ents.append((150, lambda: draw_avatar(canvas, draw, frame_crop(m_pnj, pnj, tag_frame(m_pnj, 'pnj_tech')), 120, 150, 'pnj_tech')))
    placements = [
        ('objets_arcade', m_obj, obj, 'rack_serveur', 100, 120), ('objets_arcade', m_obj, obj, 'rack_serveur', 140, 120),
        ('objets_arcade', m_obj, obj, 'console_tele', 600, 120), ('mobilier_salon', m_mob, mob, 'poste_travail', 700, 500),
        ('mobilier_salon', m_mob, mob, 'ecran_stats', 800, 150), ('machines_salon', m_mac, mac, 'machine_cafe_1', 880, 500),
        ('objets_arcade', m_obj, obj, 'borne_command', 300, 600),
    ]
    for src, m, img, tag, x, y in placements:
        spr = frame_crop(m, img, tag_frame(m, tag))
        wt, ht = emprise_of(spr)
        ents.append((y, lambda x=x, y=y, spr=spr, tag=tag, wt=wt, ht=ht: draw_object(canvas, draw, spr, x, y, (wt, ht), f'{tag} {wt}x{ht}')))
    for y, fn in sorted(ents, key=lambda e: e[0]):
        fn()
    canvas.convert('RGB').save(os.path.join(DOCIMG, 'maquette-lab.png'))
    z = canvas.crop((60, 100, 560, 450)).resize((1000, 700), Image.NEAREST)
    z.convert('RGB').save(os.path.join(DOCIMG, 'maquette-lab-zoom.png'))
    print('OK maquette-lab')


if __name__ == '__main__':
    main()
