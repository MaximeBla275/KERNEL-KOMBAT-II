#!/usr/bin/env python3
"""Cartes du monde « Parc » (squelettes jouables) à partir des tilesets 16/12 :
park, central_hall, arena, temple_linux, temple_windows, cathedrale_linux, cathedrale_windows
+ porte hall -> park dans hall.tmj (les cartes existantes ne sont pas modifiées sinon).

Chaque carte : sol uni (gid choisi par couleur), bordure en calque `collision`,
portes réciproques, spawns nommés, tables+sièges+écrans dans central_hall/arena,
quelques props `decor` (props_parc / props_monde).
Usage: python tools/make_cartes_monde.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, 'public', 'assets', 'maps')
T = 32

SOL = {'park': 26, 'central_building': 434, 'cathedrale': 48}


def layer(name, data, w, h):
    return {"type": "tilelayer", "name": name, "width": w, "height": h, "data": data,
            "visible": True, "opacity": 1, "x": 0, "y": 0}


def make_map(room_id, display, w, h, tileset, sol_gid, spawns, doors, tables=(), decors=(), signs=(), music='lounge', zone='outdoor'):
    ground = [sol_gid] * (w * h)
    collision = [0] * (w * h)
    for x in range(w):
        collision[x] = 1
        collision[(h - 1) * w + x] = 1
    for y in range(h):
        collision[y * w] = 1
        collision[y * w + w - 1] = 1
    objs = []
    oid = [0]

    def obj(t, x, y, ow, oh, props):
        oid[0] += 1
        objs.append({"id": oid[0], "type": t, "x": x, "y": y, "width": ow, "height": oh,
                     "rotation": 0, "visible": True,
                     "properties": [{"name": k, "type": "string", "value": v} for k, v in props.items()]})

    for sid, tx, ty in spawns:
        obj("spawn", tx * T, ty * T, 0, 0, {"spawnId": sid})
    for did, tx, ty, tw, th, target, tspawn in doors:
        obj("door", tx * T, ty * T, tw * T, th * T, {"doorId": did, "targetRoom": target, "targetSpawn": tspawn})
        # la porte perce la bordure de collision (comme hall_south dans hall.tmj)
        for yy in range(ty, ty + th):
            for xx in range(tx, tx + tw):
                collision[yy * w + xx] = 0
    for tid, tx, ty, kind in tables:
        obj("table", tx * T, ty * T, 6 * T, 3 * T, {"tableId": tid, "kind": kind})
        obj("seat", tx * T + T, (ty + 3) * T, 0, 0, {"tableId": tid, "side": "1", "facing": "right"})
        obj("seat", (tx + 5) * T, (ty + 3) * T, 0, 0, {"tableId": tid, "side": "2", "facing": "left"})
        obj("table_screen", (tx + 2) * T, (ty - 1) * T, 2 * T, T, {"tableId": tid})
    for sheet, tag, tx, ty in decors:
        obj("decor", tx * T, ty * T, 0, 0, {"sheet": sheet, "tag": tag})
    for tx, ty, text in signs:
        obj("sign", tx * T, ty * T, 3 * T, T, {"text": text})

    tmj = {
        "type": "map", "orientation": "orthogonal", "renderorder": "right-down",
        "width": w, "height": h, "tilewidth": T, "tileheight": T, "infinite": False, "version": "1.10",
        "properties": [
            {"name": "roomId", "type": "string", "value": room_id},
            {"name": "displayName", "type": "string", "value": display},
            {"name": "music", "type": "string", "value": music},
            {"name": "zone", "type": "string", "value": zone},
        ],
        "tilesets": [{"firstgid": 1, "source": f"tilesets/{tileset}.tsj"}],
        "layers": [
            layer("ground", ground, w, h),
            layer("collision", collision, w, h),
            {"type": "objectgroup", "name": "objects", "visible": True, "opacity": 1, "x": 0, "y": 0, "objects": objs},
        ],
    }
    with open(os.path.join(MAPS, f'{room_id}.tmj'), 'w', encoding='utf-8') as f:
        json.dump(tmj, f, ensure_ascii=False)
    print(f'OK {room_id}.tmj {w}x{h} ({len(objs)} objets)')


# --- parc : hub extérieur, 3 entrées de bâtiments + retour hall ---
make_map('park', 'Parc central', 40, 26, 'park', SOL['park'],
         spawns=[('from_hall', 2, 13), ('from_central', 20, 2), ('from_temple_linux', 6, 6), ('from_temple_windows', 33, 6)],
         doors=[('park_west', 0, 12, 1, 3, 'hall', 'default'),
                ('park_north', 19, 0, 3, 1, 'central_hall', 'from_park'),
                ('park_northwest', 5, 4, 2, 1, 'temple_linux', 'from_park'),
                ('park_northeast', 33, 4, 2, 1, 'temple_windows', 'from_park')],
         decors=[('props_parc', 'prop_r1c0', 10, 12), ('props_parc', 'prop_r2c0', 28, 12),
                 # façade du bâtiment central (porte nord x 608..704) : marquise + portail + enseigne + vitrines + piliers
                 ('batiment_salon', 'enseigne', 20, 2), ('batiment_salon', 'marquise', 20, 5),
                 ('batiment_salon', 'portail', 20, 6), ('batiment_salon', 'vitrine_arcade', 17, 5),
                 ('batiment_salon', 'vitrine_violette', 23, 5), ('batiment_salon', 'pilier', 15, 6),
                 ('batiment_salon', 'pilier', 25, 6), ('batiment_salon', 'muret', 13, 7),
                 ('batiment_salon', 'muret', 27, 7), ('batiment_salon', 'terminal', 18, 7),
                 ('batiment_salon', 'borne', 22, 7), ('batiment_salon', 'banc', 8, 8),
                 ('batiment_salon', 'jardiniere', 32, 8), ('batiment_salon', 'arbuste', 5, 3),
                 ('batiment_salon', 'arbuste', 35, 3)],
         signs=[(19, 3, 'Bâtiment central — SALON + ARENE (nord)'), (2, 14, 'Retour hall (ouest)')],
         zone='outdoor')

# --- bâtiment central : salon ---
make_map('central_hall', 'Bâtiment central — Salon', 36, 24, 'central_building', SOL['central_building'],
         spawns=[('default', 18, 21), ('from_park', 18, 22), ('from_arena', 18, 3)],
         doors=[('central_south', 17, 23, 3, 1, 'park', 'from_central'),
                ('central_north', 17, 0, 3, 1, 'arena', 'from_central')],
         tables=[('central_hall:1', 8, 10, 'free'), ('central_hall:2', 24, 10, 'free')],
         decors=[
             # mur nord : luminaires + tuyaux (z y-sort, derrière les joueurs)
             ('salon_architecture', 'lanterne_murale', 5, 2), ('salon_architecture', 'lanterne_murale', 15, 2),
             ('salon_architecture', 'lanterne_murale', 21, 2), ('salon_architecture', 'lanterne_murale', 31, 2),
             ('salon_architecture', 'applique_murale', 10, 2), ('salon_architecture', 'applique_murale', 26, 2),
             ('salon_architecture', 'hublot', 2, 2), ('salon_architecture', 'hublot', 34, 2),
             ('salon_architecture', 'tuyau_h', 8, 1), ('salon_architecture', 'tuyau_h', 9, 1),
             ('salon_architecture', 'tuyau_h', 26, 1), ('salon_architecture', 'tuyau_h', 27, 1),
             ('salon_architecture', 'robinet_mural', 33, 3),
             # piliers aux angles + plantes
             ('salon_architecture', 'pilier_brique', 1, 3), ('salon_accessoires', 'pilier_orne', 34, 3),
             ('salon_accessoires', 'plante_pot', 3, 8), ('salon_accessoires', 'plante_caisse', 33, 8),
             ('salon_accessoires', 'plante_tombante', 22, 2),
             # vitrines trophées / peluches + socle
             ('salon_accessoires', 'vitrine_trophees', 5, 6), ('salon_accessoires', 'socle_trophee', 31, 6),
             ('salon_accessoires', 'vitrine_peluches', 18, 5),
             # salon : poufs, panier, panneau flèche vers l'arène (nord)
             ('salon_accessoires', 'pouf', 15, 15), ('salon_accessoires', 'pouf', 21, 15),
             ('salon_accessoires', 'panier_manettes', 11, 19), ('salon_accessoires', 'panneau_fleche', 19, 4),
             # entrée sud : distributeur, poubelle, extincteur
             ('salon_accessoires', 'distributeur', 22, 22), ('salon_accessoires', 'poubelle', 15, 22),
             ('salon_accessoires', 'extincteur', 21, 23),
             # coin atelier est
             ('salon_atelier', 'etabli', 30, 19), ('salon_atelier', 'oscilloscope', 28, 17),
             ('salon_atelier', 'baie_reseau', 33, 17), ('salon_atelier', 'baie_serveur', 28, 21),
             ('salon_atelier', 'imprimante_3d', 32, 21), ('salon_atelier', 'microscope', 34, 19),
             ('salon_atelier', 'lampe_bureau', 29, 16),
         ],
         signs=[(17, 22, 'SALON — asseyez-vous à une table (E)')],
         zone='building')

# --- arène (dans le bâtiment) ---
make_map('arena', 'Arène du bâtiment central', 32, 20, 'central_building', SOL['central_building'],
         spawns=[('from_central', 16, 18)],
         doors=[('arena_south', 15, 19, 3, 1, 'central_hall', 'from_arena')],
         tables=[('arena:1', 13, 6, 'ranked')],
         decors=[('props_monde', 'prop_r2c0', 14, 3), ('props_monde', 'prop_r1c0', 4, 12), ('props_monde', 'prop_r1c1', 27, 12)],
         signs=[(14, 8, 'ARENE — table classée')],
         zone='building', music='battle')

# --- temples ---
for side, cat in (('linux', 'cathedrale_linux'), ('windows', 'cathedrale_windows')):
    make_map(f'temple_{side}', f'Temple {side.capitalize()}', 28, 18, 'cathedrale', SOL['cathedrale'],
             spawns=[('from_park', 14, 16), ('from_cathedrale', 14, 2)],
             doors=[(f'temple_{side}_south', 13, 17, 3, 1, 'park', f'from_temple_{side}'),
                    (f'temple_{side}_north', 13, 0, 3, 1, cat, 'from_temple')],
             decors=[('props_monde', 'prop_r3c0' if side == 'linux' else 'prop_r3c1', 13, 5)],
             signs=[(13, 15, f'Temple {side.capitalize()} — cathédrale au nord')],
             zone='temple')

# --- cathédrales ---
for side, temple in (('linux', 'temple_linux'), ('windows', 'temple_windows')):
    make_map(f'cathedrale_{side}', f'Cathédrale {side.capitalize()}', 30, 20, 'cathedrale', SOL['cathedrale'],
             spawns=[('from_temple', 15, 18)],
             doors=[(f'cathedrale_{side}_south', 14, 19, 3, 1, temple, 'from_cathedrale')],
             decors=[('props_monde', 'prop_r3c2', 13, 5), ('props_monde', 'prop_r2c1', 4, 14), ('props_monde', 'prop_r2c1', 25, 14)],
             signs=[(14, 17, f'Cathédrale {side.capitalize()}')],
             zone='cathedral', music='boss')

# --- porte hall -> park dans hall.tmj (seul ajout, carte sinon inchangée) ---
hall_path = os.path.join(MAPS, 'hall.tmj')
hall = json.load(open(hall_path, encoding='utf-8'))
objs = next(l for l in hall['layers'] if l.get('type') == 'objectgroup' and l.get('name') == 'objects')['objects']
if not any(o.get('type') == 'door' and o.get('properties') and any(p['name'] == 'doorId' and p['value'] == 'hall_east' for p in o['properties']) for o in objs):
    maxid = max(o['id'] for o in objs)
    objs.append({"id": maxid + 1, "type": "door", "x": 35 * T, "y": 12 * T, "width": T, "height": 3 * T,
                  "rotation": 0, "visible": True,
                  "properties": [{"name": "doorId", "type": "string", "value": "hall_east"},
                                 {"name": "targetRoom", "type": "string", "value": "park"},
                                 {"name": "targetSpawn", "type": "string", "value": "from_hall"}]})
    json.dump(hall, open(hall_path, 'w', encoding='utf-8'), ensure_ascii=False)
    print('OK hall.tmj : porte hall_east -> park (from_hall)')
# perce la bordure de collision sous la porte est (x=35, y=12..14), idempotent
coll = next(l for l in hall['layers'] if l.get('name') == 'collision')
cw, ch = hall['width'], hall['height']
for yy in range(12, 15):
    coll['data'][yy * cw + 35] = 0
json.dump(hall, open(hall_path, 'w', encoding='utf-8'), ensure_ascii=False)
print('OK hall.tmj : collision percée sous hall_east (col 35, rows 12-14)')
