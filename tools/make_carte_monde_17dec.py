#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 : poster "CARTE DU MONDE" dans le Root Café (central_hall).
# Source : assets-src/planches-violettes/2026-12-17/carte-monde/Gemini_Generated_Image_31586b7c19f270fe.png
import json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "carte-monde",
                   "Gemini_Generated_Image_31586b7c19f270fe.png")
OUT = os.path.join(REPO, "public", "assets", "sprites", "carte_monde")
os.makedirs(OUT, exist_ok=True)

im = Image.open(SRC).convert("RGBA")
print("source", im.size)
FW, FH = 256, 192  # affiche 8x6 tuiles de 32 px
canvas = Image.new("RGBA", (FW, FH), (0, 0, 0, 0))
scale = min(FW / im.width, FH / im.height)
sw, sh = int(im.width * scale), int(im.height * scale)
canvas.paste(im.resize((sw, sh), Image.LANCZOS), ((FW - sw) // 2, FH - sh), im.resize((sw, sh), Image.LANCZOS))
canvas.save(os.path.join(OUT, "sheet.png"))
man = {"name": "carte_monde", "image": "sheet.png", "frameW": FW, "frameH": FH, "cols": 1, "rows": 1,
       "frames": [{"i": 0, "x": 0, "y": 0, "w": FW, "h": FH}],
       "tags": {"carte_monde": {"from": 0, "to": 0}}}
json.dump(man, open(os.path.join(OUT, "carte_monde.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"note": "poster carte du monde, ancre bas-centre, rendu au sol (derriere les joueurs)",
           "items": {"carte_monde": {"tuiles": [8, 6], "z": "sol"}}},
          open(os.path.join(OUT, "carte_monde.emprise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"source": os.path.relpath(SRC, REPO)}, open(os.path.join(OUT, "carte_monde.meta.json"), "w", encoding="utf-8"))

# decor dans central_hall (Root Café) : mur haut à droite
p = os.path.join(REPO, "public", "assets", "maps", "central_hall.tmj")
m = json.load(open(p, encoding="utf-8"))
obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
if not any(o.get("type") == "decor" and any(q["name"] == "tag" and q.get("value") == "carte_monde" for q in o.get("properties", [])) for o in obj["objects"]):
    nid = max(o["id"] for o in obj["objects"]) + 1
    obj["objects"].append({"id": nid, "type": "decor", "x": 960, "y": 96, "width": 0, "height": 0,
                           "rotation": 0, "visible": True,
                           "properties": [{"name": "sheet", "type": "string", "value": "carte_monde"},
                                          {"name": "tag", "type": "string", "value": "carte_monde"}]})
    with open(p, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
    print("decor carte_monde ajouté à central_hall (960,96)")
else:
    print("déjà présent")
