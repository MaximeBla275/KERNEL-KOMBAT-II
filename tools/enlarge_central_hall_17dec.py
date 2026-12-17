#!/usr/bin/env python3
# Agrandissement du salon (central_hall / Root Café) : 36x24 -> 48x32 tuiles.
# - ground rempli (gid 434), nouvelle couronne de collision, porte sud déplacée au nouveau bord sud
# - 3e table de duel (central_hall:3) + 2 sièges + écran dans la partie est
# - décors supplémentaires (mobilier salon / machines / objets arcade)
import json, os

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(REPO, "public", "assets", "maps", "central_hall.tmj")
m = json.load(open(P, encoding="utf-8"))
W0, H0 = m["width"], m["height"]
W, H = 48, 32
assert (W0, H0) == (36, 24)
FLOOR = 434

ground = next(l for l in m["layers"] if l["type"] == "tilelayer" and l["name"] == "ground")
col = next(l for l in m["layers"] if l["type"] == "tilelayer" and l["name"] == "collision")
g0 = ground["data"]

# nouvelle ground : tout en sol, petite variation déterministe avec un 2e gid voisin si existe
newg = [FLOOR] * (W * H)
for y in range(H):
    for x in range(W):
        if x < W0 and y < H0:
            newg[y * W + x] = g0[y * W0 + x]
ground["data"] = newg
ground["width"], ground["height"] = W, H

# collision : couronne du nouveau rectangle, moins les 2 portes (nord x=17..19 y=0, sud x=17..19 y=H-1)
newc = [0] * (W * H)
for x in range(W):
    newc[x] = 1
    newc[(H - 1) * W + x] = 1
for y in range(H):
    newc[y * W] = 1
    newc[y * W + W - 1] = 1
for x in (17, 18, 19):
    newc[x] = 0                 # porte nord
    newc[(H - 1) * W + x] = 0   # porte sud
col["data"] = newc
col["width"], col["height"] = W, H
m["width"], m["height"] = W, H

obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
nid = max(o["id"] for o in obj["objects"]) + 1
def add(o):
    global nid
    o["id"] = nid; nid += 1
    obj["objects"].append(o)

# porte sud déplacée au nouveau bord sud (544, 736) -> (544, 992)
for o in obj["objects"]:
    if o.get("type") == "door" and any(q["name"] == "doorId" and q.get("value") == "central_south" for q in o.get("properties", [])):
        o["y"] = (H - 1) * 32
        print("porte sud ->", o["x"], o["y"])

# 3e table de duel dans la partie est
TX, TY = 1250, 600
add({"type": "table", "x": TX, "y": TY, "width": 192, "height": 96, "rotation": 0, "visible": True,
     "properties": [{"name": "tableId", "type": "string", "value": "central_hall:3"},
                    {"name": "kind", "type": "string", "value": "free"}]})
add({"type": "seat", "x": TX + 32, "y": TY + 96, "width": 0, "height": 0, "rotation": 0, "visible": True,
     "properties": [{"name": "tableId", "type": "string", "value": "central_hall:3"},
                    {"name": "side", "type": "int", "value": 1},
                    {"name": "facing", "type": "string", "value": "right"}]})
add({"type": "seat", "x": TX + 160, "y": TY + 96, "width": 0, "height": 0, "rotation": 0, "visible": True,
     "properties": [{"name": "tableId", "type": "string", "value": "central_hall:3"},
                    {"name": "side", "type": "int", "value": 2},
                    {"name": "facing", "type": "string", "value": "left"}]})
add({"type": "table_screen", "x": TX + 64, "y": TY - 32, "width": 64, "height": 32, "rotation": 0, "visible": True,
     "properties": [{"name": "tableId", "type": "string", "value": "central_hall:3"}]})
print("table central_hall:3 ajoutée en", TX, TY)

# décors supplémentaires dans la nouvelle zone (est + sud)
DECORS = [
    ("mobilier_salon", "canape", 1400, 920),
    ("mobilier_salon", "fauteuil", 1250, 920),
    ("mobilier_salon", "fauteuil", 1550, 920),
    ("mobilier_salon", "plante", 1180, 480),
    ("mobilier_salon", "plante", 1470, 480),
    ("mobilier_salon", "tapis", 1370, 700),
    ("mobilier_salon", "table_basse", 1370, 820),
    ("machines_salon", "distributeur_1", 1180, 950),
    ("machines_salon", "machine_cafe_1", 1470, 950),
    ("objets_arcade", "flipper_1", 1210, 200),
    ("objets_arcade", "rack_serveur", 1450, 200),
    ("objets_arcade", "poste_tv", 1330, 200),
    ("batiment_salon", "banc", 700, 950),
    ("batiment_salon", "jardiniere", 950, 950),
]
for sheet, tag, x, y in DECORS:
    add({"type": "decor", "x": x, "y": y, "width": 0, "height": 0, "rotation": 0, "visible": True,
         "properties": [{"name": "sheet", "type": "string", "value": sheet},
                        {"name": "tag", "type": "string", "value": tag}]})
print(len(DECORS), "décors ajoutés")

# pancarte dans la nouvelle zone
add({"type": "sign", "x": 1240, "y": 520, "width": 96, "height": 32, "rotation": 0, "visible": True,
     "properties": [{"name": "text", "type": "string", "value": "Espace détente — table 3 à l'est"}]})

with open(P, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
print("central_hall:", W, "x", H)
