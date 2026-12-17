#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 PM : aménagement des bâtiments avec les planches du jour.
# Feuilles 6x4 @256 : props_sanctuaire (temple_linux), props_temple_bleu (temple_windows),
# props_cathedrale (cathedrale_linux), props_cathedrale_or (cathedrale_windows), props_arene_neon (arena).
import json, os
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PM = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17")
SPR = os.path.join(REPO, "public", "assets", "sprites")
MAPS = os.path.join(REPO, "public", "assets", "maps")

SHEETS = {
    "props_sanctuaire": (f"{PM}/props-monde/Sanctuaire Linux _ planche de sprites-11.png",
        ["autel_penguin","livres","statue","brazero","cloche","autel_offrandes",
         "banniere","portail","cristal","chaudron","lanterne","bonsai",
         "banc","pc","coffre","lutrin","colonne",
         "encensoir","chandeliers","tapis","autel_rond","colonne2","colonne3"]),
    "props_temple_bleu": (f"{PM}/props-monde/Planche de sprites RPG bleu argent-13.png",
        ["autel_bleu","livres_b","statue_b","bassin","cloche_b","encens_b",
         "banniere_b","colonne_b","portail_bleu","chaudron_b","lanterne_b","jardiniere",
         "banc_b","siege","ecran","coffre_b","pupitre","lampe",
         "bassin2","bougies","tapis_b","autel_b","encensoir_b","colonne_b2"]),
    "props_cathedrale": (f"{PM}/props-monde/Planche de sprites d’une cathédrale gothique-7.png",
        ["orgue","autel_c","autel_c2","biblio","lutrin_c","banniere_c",
         "colonne_c","colonne_c2","autel_c3","chandelier","biblio2","rosace",
         "banc_c","prie_dieu","pupitre_c","encensoir_c","cloche_c","chandelier2",
         "lanterne_c","rideau","calice","encensoir_c2","portail_goth","tapis_c"]),
    "props_cathedrale_or": (f"{PM}/interieurs-cathedrale/Gemini_Generated_Image_be416430594fa970.png",
        ["orgue_or","autel_or","vitrail_1","vitrail_2","vitrail_3","autel_or2",
         "bancs_or","chandelier_or","banc_or2","pupitre_or","colonne_or","banniere_or",
         "banc_or3","autel_or3","lutrin_or","encensoir_or","bougies_or","banc_or4",
         "banc_or5","colonne_or2","portail_or","tapis_or","orgue_or2","rosace_or","banc_or6","banniere_or2","colonne_or3","autel_or4"]),
    "props_arene_neon": (f"{PM}/props-monde/Sprites pixel art d’une arène néon-9.png",
        ["trone","podium","autel_neon","autel_n2","escalier","escalier2",
         "gradins","gradins2","gradins3","banc_n","colonne_n","neons",
         "borne_n","ecran_n","trone2","sono","enceintes","rampe",
         "banc_n2","canape_n","tapis_laurier","portail_neon","colonne_n2","colonne_n3"]),
}

for name, (src, tags) in SHEETS.items():
    im = Image.open(src).convert("RGBA")
    assert im.size == (1536, 1024), (name, im.size)
    cols, rows, fw, fh = 6, 4, 256, 256
    sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
    tmap = {}
    frames = []
    for i in range(cols * rows):
        c, r = i % cols, i // cols
        cell = im.crop((c * fw, r * fh, (c + 1) * fw, (r + 1) * fh))
        bbox = cell.getbbox()
        if bbox:
            cell = cell.crop(bbox)
        ox, oy = c * fw + (fw - cell.width) // 2, r * fh + (fh - cell.height)
        sheet.paste(cell, (ox, oy), cell)
        frames.append({"i": i, "x": c * fw, "y": r * fh, "w": fw, "h": fh})
        tmap[tags[i] if i < len(tags) else f"p_{r}_{c}"] = {"from": i, "to": i}
    d = os.path.join(SPR, name)
    os.makedirs(d, exist_ok=True)
    sheet.save(os.path.join(d, "sheet.png"))
    json.dump({"name": name, "image": "sheet.png", "frameW": fw, "frameH": fh, "cols": cols,
               "rows": rows, "frames": frames, "tags": tmap},
              open(os.path.join(d, name + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"note": "props bâtiment 17/12, ancre bas-centre, z y-sort",
               "items": {t: {"tuiles": [8, 8], "z": "y-sort"} for t in tmap}},
              open(os.path.join(d, name + ".emprise.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"source": os.path.relpath(src, REPO)}, open(os.path.join(d, name + ".meta.json"), "w", encoding="utf-8"))
    print("OK", name, len(tmap), "tags")

# ---------- placement des décors ----------
PLACements = {
    "temple_linux": ("props_sanctuaire", [
        ("portail", 416, 40), ("autel_penguin", 448, 210), ("cristal", 290, 210), ("cristal", 606, 210),
        ("banniere", 128, 110), ("banniere", 768, 110), ("lanterne", 128, 420), ("lanterne", 768, 420),
        ("coffre", 190, 500), ("pc", 706, 500), ("tapis", 448, 330), ("chandeliers", 290, 110), ("chandeliers", 606, 110),
        ("bonsai", 64, 70), ("bonsai", 832, 70),
    ]),
    "temple_windows": ("props_temple_bleu", [
        ("portail_bleu", 416, 40), ("autel_bleu", 448, 210), ("bassin", 290, 210), ("bassin", 606, 210),
        ("banniere_b", 128, 110), ("banniere_b", 768, 110), ("lanterne_b", 128, 420), ("lanterne_b", 768, 420),
        ("coffre_b", 190, 500), ("ecran", 706, 500), ("tapis_b", 448, 330), ("bougies", 290, 110), ("bougies", 606, 110),
        ("jardiniere", 64, 70), ("jardiniere", 832, 70),
    ]),
    "cathedrale_linux": ("props_cathedrale", [
        ("orgue", 480, 110), ("rosace", 480, 40), ("portail_goth", 448, 560),
        ("banc_c", 200, 320), ("banc_c", 350, 320), ("banc_c", 610, 320), ("banc_c", 760, 320),
        ("banc_c", 200, 440), ("banc_c", 350, 440), ("banc_c", 610, 440), ("banc_c", 760, 440),
        ("tapis_c", 480, 380), ("colonne_c", 90, 250), ("colonne_c", 870, 250),
        ("banniere_c", 90, 120), ("banniere_c", 870, 120), ("chandelier", 280, 200), ("chandelier", 680, 200),
        ("calice", 480, 500),
    ]),
    "cathedrale_windows": ("props_cathedrale_or", [
        ("orgue_or", 480, 110), ("rosace_or", 480, 40), ("portail_or", 448, 560),
        ("bancs_or", 200, 320), ("bancs_or", 350, 320), ("bancs_or", 610, 320), ("bancs_or", 760, 320),
        ("bancs_or", 200, 440), ("bancs_or", 350, 440), ("bancs_or", 610, 440), ("bancs_or", 760, 440),
        ("tapis_or", 480, 380), ("colonne_or", 90, 250), ("colonne_or", 870, 250),
        ("banniere_or", 90, 120), ("banniere_or", 870, 120), ("vitrail_1", 280, 200), ("vitrail_2", 680, 200),
        ("autel_or", 480, 500),
    ]),
    "arena": ("props_arene_neon", [
        ("podium", 512, 260), ("trone", 512, 150), ("tapis_laurier", 512, 400),
        ("gradins", 170, 160), ("gradins2", 854, 160), ("gradins3", 170, 300), ("gradins3", 854, 300),
        ("enceintes", 330, 300), ("enceintes", 694, 300), ("sono", 330, 480), ("sono", 694, 480),
        ("colonne_n", 90, 200), ("colonne_n", 934, 200), ("neons", 512, 60), ("borne_n", 512, 560), ("ecran_n", 200, 560), ("ecran_n", 824, 560),
    ]),
}

for room, (sheet, items) in PLACements.items():
    p = os.path.join(MAPS, room + ".tmj")
    m = json.load(open(p, encoding="utf-8"))
    obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
    nid = max(o["id"] for o in obj["objects"]) + 1
    for tag, x, y in items:
        obj["objects"].append({"id": nid, "type": "decor", "x": x, "y": y, "width": 0, "height": 0,
                               "rotation": 0, "visible": True,
                               "properties": [{"name": "sheet", "type": "string", "value": sheet},
                                              {"name": "tag", "type": "string", "value": tag}]})
        nid += 1
    with open(p, "w", encoding="utf-8") as f:
        json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
    print(room, "+", len(items), "décors", sheet)
