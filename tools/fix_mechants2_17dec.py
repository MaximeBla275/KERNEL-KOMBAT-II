#!/usr/bin/env python3
# Reconstruction propre de mechants_route : la planche boss fait 6 cols x 6 rows,
# la colonne 0 de chaque rangée contient l'étiquette texte -> on ne garde que cols 1..5.
import json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "boss",
                   "Gemini_Generated_Image_62fa55e9474d0a79.png")
OUT = os.path.join(REPO, "public", "assets", "sprites", "mechants_route")

boss = Image.open(SRC).convert("RGBA")
CW, CH = 256, 1024 // 6  # 256 x 170
ROWS = ["buffer_overflow", "rootkit_stealth", "fork_bomb", "boss_botnet", "malware_spyware", "cron_demon"]

cols, rows = 5, 6
fw, fh = CW, CH
sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
tags = {}
frames = []
i = 0
for r in range(rows):
    for c in range(1, 6):  # saute la colonne 0 (étiquette)
        cell = boss.crop((c * CW, r * CH, (c + 1) * CW, (r + 1) * CH))
        bbox = cell.getbbox()
        if bbox:
            cell = cell.crop(bbox)
        ox = (i % cols) * fw + (fw - cell.width) // 2
        oy = (i // cols) * fh + (fh - cell.height)
        sheet.paste(cell, (ox, oy), cell)
        frames.append({"i": i, "x": (i % cols) * fw, "y": (i // cols) * fh, "w": fw, "h": fh})
        tags[f"{ROWS[r]}_{c}"] = {"from": i, "to": i}
        i += 1
sheet.save(os.path.join(OUT, "sheet.png"))
json.dump({"name": "mechants_route", "image": "sheet.png", "frameW": fw, "frameH": fh,
           "cols": cols, "rows": rows, "frames": frames, "tags": tags},
          open(os.path.join(OUT, "mechants_route.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
json.dump({"note": "méchants des routes (planche boss 17/12, colonne d'étiquettes excluse)",
           "items": {t: {"tuiles": [4, 4], "z": "y-sort"} for t in tags}},
          open(os.path.join(OUT, "mechants_route.emprise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("mechants_route:", len(tags), "tags", list(tags)[:6], "...")

# met à jour les 4 postes du parc
p = os.path.join(REPO, "public", "assets", "maps", "park.tmj")
m = json.load(open(p, encoding="utf-8"))
obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
REMAP = {"golem_slime": "buffer_overflow_3", "mage": "rootkit_stealth_1",
         "bombe": "fork_bomb_1", "drone_laser": "boss_botnet_3"}
for o in obj["objects"]:
    if o.get("type") != "decor":
        continue
    props = {q["name"]: q.get("value") for q in o.get("properties", [])}
    if props.get("sheet") == "mechants_route" and props.get("tag") in REMAP:
        for q in o["properties"]:
            if q["name"] == "tag":
                q["value"] = REMAP[props["tag"]]
        print("poste", props["tag"], "->", REMAP[props["tag"]])
with open(p, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
