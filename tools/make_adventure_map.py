#!/usr/bin/env python3
"""Carte solo « aventure » (RPG façon Pokémon, simple) : public/assets/maps/aventure.tmj.

- 30x20 tuiles de 32 px (960x640), tileset existant tilesets/hall.tsj (firstgid 1)
- sol gid1, herbes hautes (zones de rencontre) gid3, murs de bordure gid2,
  calque `collision` (gid4) sur la bordure + obstacles
- objets : spawn default, zones `zone` (rencontres sauvages), `trainer` (duels fixes),
  `boss` (gates), `exit` (sortie), `sign` lisible.
Usage: python tools/make_adventure_map.py
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H, T = 30, 20, 32

def layer(name, data):
    return {"type": "tilelayer", "name": name, "width": W, "height": H, "data": data,
            "visible": True, "opacity": 1, "x": 0, "y": 0}

def gid_at(gid, x0, y0, x1, y1):
    d = [0] * (W * H)
    for y in range(y0, y1):
        for x in range(x0, x1):
            d[y * W + x] = gid
    return d

# sol partout
ground = [1] * (W * H)
# herbes hautes (visuel) dans les 3 patches
for (x0, y0, x1, y1) in [(4, 4, 9, 9), (18, 10, 25, 17), (12, 14, 17, 18)]:
    for y in range(y0, y1):
        for x in range(x0, x1):
            ground[y * W + x] = 3
# petit chemin central en seuil lumineux gid6
for x in range(2, 28):
    ground[10 * W + x] = 6

# murs de bordure gid2
walls = [0] * (W * H)
for x in range(W):
    walls[x] = 2
    walls[(H - 1) * W + x] = 2
for y in range(H):
    walls[y * W] = 2
    walls[y * W + W - 1] = 2
# obstacles intérieurs (arbres gid2)
for (x, y) in [(10, 3), (11, 3), (20, 5), (21, 5), (8, 16), (24, 13), (15, 7)]:
    walls[y * W + x] = 2

# collision = bordure + obstacles
collision = [0] * (W * H)
for i in range(W * H):
    if walls[i]:
        collision[i] = 4

# objets (px)
def obj(t, x, y, w, h, props):
    return {"id": len(objs) + 1, "type": t, "x": x, "y": y, "width": w, "height": h,
            "rotation": 0, "visible": True,
            "properties": [{"name": k, "type": "string", "value": v} for k, v in props.items()]}

objs = []
objs.append(obj("spawn", 2 * T, 10 * T, 0, 0, {"spawnId": "default"}))
objs.append(obj("exit", 2 * T, 11 * T, 32, 32, {"label": "SORTIE"}))
objs.append(obj("sign", 3 * T, 11 * T, 64, 32, {"text": "Route 01 — hautes herbes = combats sauvages. Boss à l'est."}))
for i, (x0, y0, x1, y1) in enumerate([(4, 4, 9, 9), (18, 10, 25, 17), (12, 14, 17, 18)]):
    objs.append(obj("zone", x0 * T, y0 * T, (x1 - x0) * T, (y1 - y0) * T, {"encounter": "wild"}))
objs.append(obj("trainer", 10 * T, 9 * T, 32, 32, {"fighterId": "stallman", "label": "Stallman"}))
objs.append(obj("trainer", 22 * T, 6 * T, 32, 32, {"fighterId": "redhat", "label": "Red Hat"}))
objs.append(obj("boss", 27 * T - 8, 9 * T - 8, 48, 48, {"fighterId": "gates", "label": "BOSS FINAL"}))
objs.append(obj("sign", 26 * T, 8 * T, 96, 32, {"text": "⚠ Arène du boss — Bill Gates t'attend."}))

tmj = {
    "type": "map", "orientation": "orthogonal", "renderorder": "right-down",
    "width": W, "height": H, "tilewidth": T, "tileheight": T,
    "infinite": False, "version": "1.10",
    "properties": [
        {"name": "roomId", "type": "string", "value": "aventure"},
        {"name": "displayName", "type": "string", "value": "Route 01 — Aventure"},
        {"name": "music", "type": "string", "value": "lounge"},
        {"name": "zone", "type": "string", "value": "outdoor"},
    ],
    "tilesets": [{"firstgid": 1, "source": "tilesets/hall.tsj"}],
    "layers": [
        layer("ground", ground),
        layer("walls", walls),
        layer("collision", collision),
        {"type": "objectgroup", "name": "objects", "visible": True, "opacity": 1,
         "x": 0, "y": 0, "objects": objs},
    ],
}

out = os.path.join(ROOT, "public", "assets", "maps", "aventure.tmj")
with open(out, "w", encoding="utf-8") as f:
    json.dump(tmj, f, ensure_ascii=False)
print("OK", out, f"{W}x{H} tuiles")
