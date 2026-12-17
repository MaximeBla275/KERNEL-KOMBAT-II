#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 : feuille de props du parc depuis la planche 17/12
# (assets-src/planches-violettes/2026-12-17/props-monde/Planche de sprites pixel art du parc-1.png,
#  1536x1024 RGBA transparent, grille 6x4 @256) + emprise + amenagement de park.tmj.
# Les decors sont purement visuels : la collision reste la couche "collision" de la carte.
import json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "props-monde",
                   "Planche de sprites pixel art du parc-1.png")
OUT = os.path.join(REPO, "public", "assets", "sprites", "props_parc17")
os.makedirs(OUT, exist_ok=True)

TAGS = [  # row-major, grille 6x4
    "arbre_vert", "arbre_rose", "sapin", "saule", "arbre_dense", "arbre_rond",
    "fontaine", "bassin", "arche_or", "portail", "pilier_lierre", "banc",
    "statue_lion", "statue_sage", "autel", "lanterne", "table_picnic", "jardiniere_fleurs",
    "haie_1", "haie_2", "haie_3", "poubelle", "panneau", "abreuvoir",
]
EMPRISE = {  # tuiles de 32 px (ancre bas-centre), z = ordre de rendu
    **{t: {"tuiles": [8, 8], "z": "y-sort"} for t in
       ["arbre_vert", "arbre_rose", "sapin", "saule", "arbre_dense", "arbre_rond",
        "arche_or", "portail", "pilier_lierre", "statue_lion", "statue_sage", "lanterne", "panneau"]},
    "fontaine": {"tuiles": [6, 6], "z": "y-sort"},
    "bassin": {"tuiles": [6, 3], "z": "y-sort"},
    "banc": {"tuiles": [6, 2], "z": "y-sort"},
    "autel": {"tuiles": [4, 3], "z": "y-sort"},
    "table_picnic": {"tuiles": [6, 4], "z": "y-sort"},
    "jardiniere_fleurs": {"tuiles": [4, 4], "z": "y-sort"},
    **{t: {"tuiles": [8, 2], "z": "y-sort"} for t in ["haie_1", "haie_2", "haie_3"]},
    "poubelle": {"tuiles": [3, 4], "z": "y-sort"},
    "abreuvoir": {"tuiles": [4, 4], "z": "y-sort"},
}

im = Image.open(SRC).convert("RGBA")
assert im.size == (1536, 1024), im.size
cols, rows, fw, fh = 6, 4, 256, 256
sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
frames = []
tags = {}
for i, name in enumerate(TAGS):
    c, r = i % cols, i // cols
    cell = im.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
    # ancre bas-centre : contenu cadré sur sa bbox alpha, colle en bas de la case
    bbox = cell.getbbox()
    if bbox:
        cell = cell.crop(bbox)
    ox, oy = c * fw + (fw - cell.width) // 2, r * fh + (fh - cell.height)
    sheet.paste(cell, (ox, oy), cell)
    frames.append({"i": i, "x": c * fw, "y": r * fh, "w": fw, "h": fh})
    tags[name] = {"from": i, "to": i}

sheet.save(os.path.join(OUT, "sheet.png"))
man = {"name": "props_parc17", "image": "sheet.png", "frameW": fw, "frameH": fh,
       "cols": cols, "rows": rows, "frames": frames, "tags": tags}
json.dump(man, open(os.path.join(OUT, "props_parc17.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"note": "props du parc 17/12, ancre bas-centre, z y-sort (visuel uniquement)",
           "items": EMPRISE},
          open(os.path.join(OUT, "props_parc17.emprise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"source": os.path.relpath(SRC, REPO), "planche": "1536x1024 RGBA transparent, grille 6x4 @256",
           "tags": TAGS},
          open(os.path.join(OUT, "props_parc17.meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("props_parc17 OK:", len(TAGS), "tags")

# ---------- amenagement de park.tmj ----------
PARK = os.path.join(REPO, "public", "assets", "maps", "park.tmj")
m = json.load(open(PARK, encoding="utf-8"))
objlayer = next(l for l in m["layers"] if l["type"] == "objectgroup")
# retire les anciens decors props_parc (remplacés par props_parc17)
objlayer["objects"] = [o for o in objlayer["objects"]
                       if not (o.get("type") == "decor" and
                               any(p["name"] == "sheet" and p.get("value") == "props_parc" for p in o.get("properties", [])))]
next_id = max(o["id"] for o in objlayer["objects"]) + 1

def decor(x, y, tag):
    global next_id
    objlayer["objects"].append({
        "id": next_id, "type": "decor", "x": x, "y": y, "width": 0, "height": 0,
        "rotation": 0, "visible": True,
        "properties": [{"name": "sheet", "type": "string", "value": "props_parc17"},
                       {"name": "tag", "type": "string", "value": tag}],
    })
    next_id += 1

# bordure haute (y=32) : alignement d'arbres, trou au-dessus du bâtiment central (x 480..800)
for x, tag in [(96,"arbre_vert"),(224,"arbre_rond"),(352,"sapin"),(480,"saule"),
               (832,"arbre_dense"),(960,"arbre_rose"),(1088,"arbre_rond"),(1216,"arbre_vert")]:
    decor(x, 32, tag)
# bordure basse (y=800)
for x, tag in [(96,"saule"),(256,"arbre_vert"),(416,"arbre_rond"),(608,"sapin"),
               (800,"arbre_rose"),(960,"arbre_dense"),(1120,"arbre_vert"),(1248,"arbre_rond")]:
    decor(x, 800, tag)
# bordures latérales
for y, tag in [(160,"arbre_dense"),(288,"arbre_rond"),(416,"arbre_vert"),(544,"sapin"),(672,"arbre_rose")]:
    decor(32, y, tag)
    decor(1248, y, tag if tag != "sapin" else "arbre_rond")
# centre : fontaine + bancs + lanternes
d = [("fontaine", 640, 480), ("banc", 480, 480), ("banc", 800, 480),
     ("lanterne", 576, 320), ("lanterne", 704, 320), ("lanterne", 576, 640), ("lanterne", 704, 640),
     ("table_picnic", 320, 640), ("table_picnic", 960, 640),
     ("jardiniere_fleurs", 384, 288), ("jardiniere_fleurs", 896, 288),
     ("haie_1", 480, 300), ("haie_2", 800, 300),
     ("statue_lion", 224, 160), ("statue_sage", 1056, 160),
     ("panneau", 96, 416), ("poubelle", 1184, 416),
     ("bassin", 896, 384), ("arbre_rose", 320, 384)]
for tag, x, y in d:
    decor(x, y, tag)

with open(PARK, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
print("park.tmj :", len(objlayer["objects"]), "objets au total")
