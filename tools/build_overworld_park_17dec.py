#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 PM : tileset overworld 32px + parc reconstruit (routes, rivière, ponts)
# + méchants de la planche boss postés sur les routes.
# Source tileset : assets-src/.../tilesets-ville/Gemini_Generated_Image_4a2adbfccd4825f7.png
#   grille 24x16 @64px -> redimensionnée en 48x32 @32px (mêmes ids de tuiles, /2 en pixels)
import json, os
from PIL import Image, ImageDraw

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_TS = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "tilesets-ville",
                      "Gemini_Generated_Image_4a2adbfccd4825f7.png")
SRC_BOSS = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "boss",
                        "Gemini_Generated_Image_62fa55e9474d0a79.png")
MAPS = os.path.join(REPO, "public", "assets", "maps")
SPR = os.path.join(REPO, "public", "assets", "sprites")

# ---------- 1. tileset overworld.tsj (32 px) ----------
im = Image.open(SRC_TS).convert("RGBA")
assert im.size == (1536, 1024)
small = im.resize((768, 512), Image.LANCZOS)
os.makedirs(os.path.join(MAPS, "tilesets"), exist_ok=True)
small.save(os.path.join(MAPS, "tilesets", "overworld.png"))
tsj = {"name": "overworld", "tilewidth": 32, "tileheight": 32, "spacing": 0, "margin": 0,
       "columns": 24, "tilecount": 24 * 16, "image": "overworld.png",
       "imagewidth": 768, "imageheight": 512, "type": "tileset"}
json.dump(tsj, open(os.path.join(MAPS, "tilesets", "overworld.tsj"), "w", encoding="utf-8"), indent=1)
print("overworld.tsj: 24x16 tuiles @32 (384)")

# ids de tuiles (r*24+c dans la grille 64px d'origine)
GRASS = [0, 1, 2, 3, 24, 48, 72]
FLEUR = 25
COBBLE_H, COBBLE_V, COBBLE_X = 13, 37, 38
WATER = 105          # eau profonde
SHORE = 128          # rive (herbe au-dessus, eau en-dessous)
BRIDGE = 250         # pont bois (vertical)
G = lambda i: i + 1   # gid = id + 1 (firstgid 1)

# ---------- 2. park.tmj : ground + collision reconstruits ----------
p = os.path.join(MAPS, "park.tmj")
m = json.load(open(p, encoding="utf-8"))
W, H = m["width"], m["height"]  # 40 x 26
assert (W, H) == (40, 26)
m["tilesets"] = [{"firstgid": 1, "source": "tilesets/overworld.tsj"}]

ground = next(l for l in m["layers"] if l["type"] == "tilelayer" and l["name"] == "ground")
collision = next(l for l in m["layers"] if l["type"] == "tilelayer" and l["name"] == "collision")
g = ground["data"]
c = collision["data"]

def put(x, y, gid, block=None):
    i = y * W + x
    g[i] = gid
    if block is not None:
        c[i] = block

# base herbe (déterministe) + fleurs éparses
for y in range(H):
    for x in range(W):
        hsh = (x * 73 + y * 151 + (x * y) % 17) % 11
        put(x, y, G(GRASS[(x * 7 + y * 13) % len(GRASS)]))
        if hsh == 0:
            put(x, y, G(FLEUR))

# route principale en pavés : ouest (0,12) -> (19,12) -> nord (19,0)
for x in range(1, 20):
    put(x, 12, G(COBBLE_H))
for y in range(1, 12):
    put(19, y, G(COBBLE_V))
put(19, 12, G(COBBLE_X))
# embranchements vers les ponts des temples : x=5 et x=33, de y=12 à y=5
for bx in (5, 33):
    put(bx, 12, G(COBBLE_X))
    for y in range(5, 12):
        put(bx, y, G(COBBLE_V))

# rivière horizontale y=21 (rive) et y=22 (eau), x=1..38, ponts en x=10 et x=29
for x in range(1, 39):
    put(x, 21, G(SHORE), block=1)
    put(x, 22, G(WATER), block=1)
for bx in (10, 29):  # ponts (traversables)
    put(bx, 21, G(BRIDGE), block=0)
    put(bx, 22, G(BRIDGE), block=0)

# bordures bloquées (comme avant)
for x in range(W):
    c[x] = 1                      # y=0
    c[(H - 1) * W + x] = 1        # y=25
for y in range(H):
    c[y * W] = 1                  # x=0
    c[y * W + W - 1] = 1          # x=39
# bloc haut-gauche historique (muret) : on le rend herbe mais bloqué
for x in range(0, 19):
    c[x] = 1

# 2 décors déplacés hors de la route
obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
for o in obj["objects"]:
    props = {q["name"]: q.get("value") for q in o.get("properties", [])}
    if o.get("type") == "decor" and props.get("sheet") == "props_parc17":
        if props.get("tag") == "bassin" and o["x"] == 896 and o["y"] == 384:
            o["y"] = 448
        if props.get("tag") == "arbre_rose" and o["x"] == 320 and o["y"] == 384:
            o["y"] = 320

with open(p, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
print("park.tmj reconstruit: herbe/pavés/rivière/ponts, collision à jour")

# ---------- 3. méchants de la planche boss sur les routes ----------
boss = Image.open(SRC_BOSS).convert("RGBA")
print("boss sheet", boss.size)
# grille 6x4 @256 comme les autres planches 17/12 ; on prend les 8 premières cases utiles
OUT = os.path.join(SPR, "mechants_route")
os.makedirs(OUT, exist_ok=True)
cols, rows, fw, fh = 6, 4, 256, 256
sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
tags = {}
NAMES = ["slime", "gobelin", " chauve-souris", "golem", "squelette", "araignee", "boss_mineur", "boss_final"]
for i in range(24):
    c, r = i % cols, i // cols
    cell = boss.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
    bbox = cell.getbbox()
    if bbox:
        cell = cell.crop(bbox)
    ox, oy = c * fw + (fw - cell.width) // 2, r * fh + (fh - cell.height)
    sheet.paste(cell, (ox, oy), cell)
    if i < 8:
        tags[NAMES[i].strip()] = {"from": i, "to": i}
sheet.save(os.path.join(OUT, "sheet.png"))
frames = [{"i": i, "x": (i % cols) * fw, "y": (i // cols) * fh, "w": fw, "h": fh} for i in range(cols * rows)]
json.dump({"name": "mechants_route", "image": "sheet.png", "frameW": fw, "frameH": fh,
           "cols": cols, "rows": rows, "frames": frames, "tags": tags},
          open(os.path.join(OUT, "mechants_route.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"note": "méchants postés sur les routes extérieures (visuel + pancarte ; combat sauvage = lot aventure)",
           "items": {t: {"tuiles": [4, 4], "z": "y-sort"} for t in tags}},
          open(os.path.join(OUT, "mechants_route.emprise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("mechants_route:", list(tags))

# postage sur les routes du parc + pancartes
nid = max(o["id"] for o in obj["objects"]) + 1
def add(o):
    global nid
    o["id"] = nid; nid += 1
    obj["objects"].append(o)
POSTES = [  # (x, y, tag, pancarte)
    (352, 352, "slime", "⚠ Route ouest : méchants !"),
    (608, 480, "gobelin", None),
    (1056, 352, "golem", "⚠ Route est : méchants !"),
    (640, 608, "squelette", None),
]
for x, y, tag, txt in POSTES:
    add({"type": "decor", "x": x, "y": y, "width": 0, "height": 0, "rotation": 0, "visible": True,
         "properties": [{"name": "sheet", "type": "string", "value": "mechants_route"},
                        {"name": "tag", "type": "string", "value": tag}]})
    if txt:
        add({"type": "sign", "x": x - 48, "y": y - 96, "width": 96, "height": 32, "rotation": 0, "visible": True,
             "properties": [{"name": "text", "type": "string", "value": txt}]})
with open(p, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
print("park.tmj: 4 méchants postés + pancartes")
