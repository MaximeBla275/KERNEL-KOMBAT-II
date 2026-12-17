#!/usr/bin/env python3
# Correction : la planche boss a une étiquette texte baked-in en bas de chaque case 256px.
# On rogne les 56 derniers px de chaque case avant le cadrage alpha.
# + renommage des tags selon les vrais monstres + repositionnement des décors du parc.
import json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_BOSS = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "boss",
                        "Gemini_Generated_Image_62fa55e9474d0a79.png")
OUT = os.path.join(REPO, "public", "assets", "sprites", "mechants_route")

NAMES = ["golem", "golem_or", "golem_vert", "golem_slime", "golem_poison",
         "mage", "assassin", "spectre", "invocateur", "eclaireur",
         "bombe", "bombe_or", "bombe_rouge", "bombe_bleue", "bombe_feu", "bombe_poison",
         "drone", "drone_rouge", "drone_laser", "drone_sang", "drone_or", "drone_nuke",
         "araignee", "araignee_laser", "araignee_rouge", "araignee_or", "araignee_nuke",
         "demon", "demon_violet", "demon_or", "demon_rouge", "demon_nuke"]

boss = Image.open(SRC_BOSS).convert("RGBA")
cols, rows, fw, fh = 6, 4, 256, 256
LABEL_H = 56  # bande d'étiquette baked-in en bas de case
sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
tags = {}
for i in range(cols * rows):
    c, r = i % cols, i // cols
    cell = boss.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh - LABEL_H))
    bbox = cell.getbbox()
    if bbox:
        cell = cell.crop(bbox)
    ox, oy = c * fw + (fw - cell.width) // 2, r * fh + (fh - LABEL_H - cell.height)
    sheet.paste(cell, (ox, oy), cell)
    if i < len(NAMES):
        tags[NAMES[i]] = {"from": i, "to": i}
sheet.save(os.path.join(OUT, "sheet.png"))
frames = [{"i": i, "x": (i % cols) * fw, "y": (i // cols) * fh, "w": fw, "h": fh} for i in range(cols * rows)]
json.dump({"name": "mechants_route", "image": "sheet.png", "frameW": fw, "frameH": fh,
           "cols": cols, "rows": rows, "frames": frames, "tags": tags},
          open(os.path.join(OUT, "mechants_route.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"note": "méchants des routes extérieures (étiquettes baked-in rognées, -56px bas de case)",
           "items": {t: {"tuiles": [4, 4], "z": "y-sort"} for t in tags}},
          open(os.path.join(OUT, "mechants_route.emprise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"source": os.path.relpath(SRC_BOSS, REPO), "label_crop_px": LABEL_H},
          open(os.path.join(OUT, "mechants_route.meta.json"), "w", encoding="utf-8"))
print("mechants_route OK:", len(tags), "tags:", list(tags)[:8], "...")

# repositionne les 4 méchants du parc (hors fontaine, sur les routes)
p = os.path.join(REPO, "public", "assets", "maps", "park.tmj")
m = json.load(open(p, encoding="utf-8"))
obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
REMAP = {"slime": "golem_slime", "gobelin": "mage", "golem": "bombe", "squelette": "demon"}
POS = {"golem_slime": (352, 352), "mage": (608, 560), "bombe": (1056, 352), "demon": (640, 608)}
for o in obj["objects"]:
    if o.get("type") != "decor":
        continue
    props = {q["name"]: q.get("value") for q in o.get("properties", [])}
    if props.get("sheet") == "mechants_route" and props.get("tag") in REMAP:
        new = REMAP[props["tag"]]
        for q in o["properties"]:
            if q["name"] == "tag":
                q["value"] = new
        o["x"], o["y"] = POS[new]
with open(p, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
print("park.tmj: méchants repositionnés", POS)
