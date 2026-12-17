#!/usr/bin/env python3
"""Cartes solo « aventure » (RPG façon Pokémon) : public/assets/maps/aventure*.tmj.

Monde aventure en 3 cartes reliées par des objets `exit` (targetMap/targetSpawn) :
- aventure.tmj       Route 01 (30x20, tileset hall)      : zones sauvages + 2 dresseurs + sortie vers le parc
- aventure_parc.tmj  Parc (40x26, tileset park)           : zones sauvages + 2 dresseurs + retour route + entrée temple
- aventure_temple.tmj Temple Linux (28x18, tileset cathedrale) : zones + 2 dresseurs + BOSS (gates) + retour parc

L'objet `exit` sans targetMap = quitter l'aventure (accueil).
Collisions : calque `collision` (gid non nul), comme les cartes du monde.
Usage: python tools/make_adventure_map.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, "public", "assets", "maps")
T = 32


def make_map(room_id, display, w, h, tileset, sol_gid, spawns, exits, zones=(), trainers=(), boss=None, signs=(), music='lounge', zone='outdoor', wall_gid=None):
    ground = [sol_gid] * (w * h)
    collision = [0] * (w * h)
    for x in range(w):
        collision[x] = 1
        collision[(h - 1) * w + x] = 1
    for y in range(h):
        collision[y * w] = 1
        collision[y * w + w - 1] = 1
    # bordure visuelle
    walls = [0] * (w * h)
    if wall_gid:
        for x in range(w):
            walls[x] = wall_gid
            walls[(h - 1) * w + x] = wall_gid
        for y in range(h):
            walls[y * w] = wall_gid
            walls[y * w + w - 1] = wall_gid

    def layer(name, data):
        return {"type": "tilelayer", "name": name, "width": w, "height": h, "data": data,
                "visible": True, "opacity": 1, "x": 0, "y": 0}

    objs = []
    oid = [0]

    def obj(t, x, y, ow, oh, props):
        oid[0] += 1
        objs.append({"id": oid[0], "type": t, "x": x, "y": y, "width": ow, "height": oh,
                     "rotation": 0, "visible": True,
                     "properties": [{"name": k, "type": "string", "value": v} for k, v in props.items()]})

    for sid, tx, ty in spawns:
        obj("spawn", tx * T, ty * T, 0, 0, {"spawnId": sid})
    for props, x, y, ow, oh in exits:
        obj("exit", x, y, ow, oh, props)
        # une sortie perce la bordure de collision (comme les portes du monde)
        for yy in range(y // T, (y + oh - 1) // T + 1):
            for xx in range(x // T, (x + ow - 1) // T + 1):
                if 0 <= yy < h and 0 <= xx < w:
                    collision[yy * w + xx] = 0
    for i, (x0, y0, x1, y1) in enumerate(zones):
        obj("zone", x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T, {"encounter": "wild"})
    for tx, ty, fid, label in trainers:
        obj("trainer", tx * T, ty * T, T, T, {"fighterId": fid, "label": label})
    if boss:
        tx, ty, fid, label = boss
        obj("boss", tx * T - 8, ty * T - 8, 48, 48, {"fighterId": fid, "label": label})
    for tx, ty, text in signs:
        obj("sign", tx * T, ty * T, 3 * T, T, {"text": text})

    tmj = {
        "type": "map", "orientation": "orthogonal", "renderorder": "right-down",
        "width": w, "height": h, "tilewidth": T, "tileheight": T,
        "infinite": False, "version": "1.10",
        "properties": [
            {"name": "roomId", "type": "string", "value": room_id},
            {"name": "displayName", "type": "string", "value": display},
            {"name": "music", "type": "string", "value": music},
            {"name": "zone", "type": "string", "value": zone},
            {"name": "mode", "type": "string", "value": "solo"},
        ],
        "tilesets": [{"firstgid": 1, "source": f"tilesets/{tileset}.tsj"}],
        "layers": [
            layer("ground", ground),
            layer("walls", walls),
            layer("collision", collision),
            {"type": "objectgroup", "name": "objects", "visible": True, "opacity": 1, "x": 0, "y": 0, "objects": objs},
        ],
    }
    out = os.path.join(MAPS, f"{room_id}.tmj")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(tmj, f, ensure_ascii=False)
    print("OK", out, f"{w}x{h} ({len(objs)} objets)")


# --- Route 01 (hall) : didacticiel, sortie vers le parc à l'est ---
make_map(
    'aventure', 'Route 01 — Aventure', 30, 20, 'hall', 1,
    spawns=[('default', 2, 10), ('from_parc', 27, 10)],
    exits=[
        ({'label': 'SORTIE'}, 2 * T, 11 * T, T, T),
        ({'label': 'PARC →', 'targetMap': 'aventure_parc', 'targetSpawn': 'from_route'}, 28 * T, 9 * T, 2 * T, 2 * T),
    ],
    zones=[(4, 4, 9, 9), (18, 10, 25, 17), (12, 14, 17, 18)],
    trainers=[(10, 9, 'stallman', 'Stallman'), (22, 6, 'redhat', 'Red Hat')],
    signs=[(3, 11, 'Route 01 — hautes herbes = combats sauvages. Le PARC est à l’EST →'),
           (24, 8, 'Parc du monde — puis le temple au nord.')],
    wall_gid=2,
)
# herbes hautes visuelles (gid3 hall) sur les zones, comme avant
ground_herbes = [(4, 4, 9, 9), (18, 10, 25, 17), (12, 14, 17, 18)]
p = os.path.join(MAPS, 'aventure.tmj')
m = json.load(open(p, encoding='utf-8'))
g = next(l for l in m['layers'] if l['name'] == 'ground')
for (x0, y0, x1, y1) in ground_herbes:
    for y in range(y0, y1):
        for x in range(x0, x1):
            g['data'][y * m['width'] + x] = 3
# chemin central gid6
for x in range(2, 28):
    g['data'][10 * m['width'] + x] = 6
# obstacles intérieurs hall (visuel + collision)
w = next(l for l in m['layers'] if l['name'] == 'walls')
c = next(l for l in m['layers'] if l['name'] == 'collision')
for (x, y) in [(10, 3), (11, 3), (20, 5), (21, 5), (8, 16), (24, 13), (15, 7)]:
    w['data'][y * m['width'] + x] = 2
    c['data'][y * m['width'] + x] = 4
json.dump(m, open(p, 'w', encoding='utf-8'), ensure_ascii=False)
print('OK herbres/chemin/obstacles dans aventure.tmj')

# --- Parc (park) : hub extérieur, retour route à l'ouest, temple au nord ---
make_map(
    'aventure_parc', 'Parc du monde — Aventure', 40, 26, 'park', 26,
    spawns=[('default', 20, 22), ('from_route', 2, 13), ('from_temple', 20, 2)],
    exits=[
        ({'label': '← ROUTE 01', 'targetMap': 'aventure', 'targetSpawn': 'from_parc'}, 0 * T, 12 * T, T, 3 * T),
        ({'label': 'TEMPLE →', 'targetMap': 'aventure_temple', 'targetSpawn': 'from_parc'}, 19 * T, 0 * T, 3 * T, T),
    ],
    zones=[(6, 6, 14, 12), (26, 14, 34, 20), (16, 16, 23, 22)],
    trainers=[(12, 4, 'arch', 'Arch'), (31, 8, 'debian', 'Debian')],
    signs=[(2, 14, '← Route 01 (sortie monde)'), (18, 1, 'Temple Linux au NORD ↑ — le boss y garde la porte.'),
           (20, 23, 'Parc du monde — hautes herbes = combats')],
)

# --- Temple Linux (cathedrale) : donjon final, boss gates ---
make_map(
    'aventure_temple', 'Temple Linux — Aventure', 28, 18, 'cathedrale', 48,
    spawns=[('default', 14, 15), ('from_parc', 14, 16)],
    exits=[
        ({'label': '← PARC', 'targetMap': 'aventure_parc', 'targetSpawn': 'from_temple'}, 13 * T, 17 * T, 3 * T, T),
    ],
    zones=[(4, 4, 10, 9), (18, 4, 24, 9)],
    trainers=[(6, 12, 'ballmer', 'Ballmer'), (21, 12, 'explorer', 'Explorer')],
    boss=(14, 3, 'gates', 'BOSS FINAL — Bill Gates'),
    signs=[(12, 15, 'Temple Linux — le BOSS garde le fond du temple.'), (13, 5, '⚠ Bill Gates, boss final, au fond !')],
    music='boss', zone='temple',
)
