#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 PM : salle `sanctuaire` (Sanctuaire du Scripteur Ultime, boss final)
# + porte nord dans cathedrale_linux. Le boss est un décor (cron_demon) : pas de combat câblé ici.
import json, os

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(REPO, "public", "assets", "maps")

# ---------- 1. RoomId ----------
p = os.path.join(REPO, "src", "shared", "protocol", "messages.ts")
s = open(p, encoding="utf-8").read()
old = "  'aventure', 'aventure_parc', 'aventure_temple',\n]);"
new = "  'aventure', 'aventure_parc', 'aventure_temple',\n  // Sanctuaire du Scripteur Ultime (boss final, île nord de la carte du monde)\n  'sanctuaire',\n]);"
assert s.count(old) == 1
open(p, "w", encoding="utf-8").write(s.replace(old, new))
print("RoomId += sanctuaire")

# ---------- 2. sanctuaire.tmj (24x16, tileset cathedrale comme les autres temples) ----------
W, H = 24, 16
FLOOR = 48  # cathedrale.tsj : dalles claires (même teinte que les temples/cathédrales)
ground = [FLOOR] * (W * H)
col = [0] * (W * H)
for x in range(W):
    col[x] = 1
    col[(H - 1) * W + x] = 1
for y in range(H):
    col[y * W] = 1
    col[y * W + W - 1] = 1
# porte sud : x=11..12 ouverts en y=H-1
for x in (11, 12):
    col[(H - 1) * W + x] = 0

def obj(t, x, y, props, w=0, h=0):
    return {"type": t, "x": x, "y": y, "width": w, "height": h, "rotation": 0, "visible": True,
            "properties": [{"name": k, "type": "string" if isinstance(v, str) else "int", "value": v}
                           for k, v in props.items()]}

objects = [
    obj("spawn", 384, 480, {"spawnId": "default"}),
    obj("door", 368, (H - 1) * 32, {"doorId": "sanctuaire_south", "targetRoom": "cathedrale_linux", "targetSpawn": "from_sanctuaire"}, 96, 32),
    # le boss : démon cron au centre + cristaux + portail néon
    obj("decor", 384, 200, {"sheet": "mechants_route", "tag": "cron_demon_3"}),
    obj("decor", 384, 320, {"sheet": "props_arene_neon", "tag": "portail_neon"}),
    obj("decor", 200, 200, {"sheet": "props_sanctuaire", "tag": "cristal"}),
    obj("decor", 568, 200, {"sheet": "props_sanctuaire", "tag": "cristal"}),
    obj("decor", 120, 120, {"sheet": "props_cathedrale", "tag": "colonne_c"}),
    obj("decor", 648, 120, {"sheet": "props_cathedrale", "tag": "colonne_c"}),
    obj("decor", 120, 420, {"sheet": "props_cathedrale", "tag": "banniere_c"}),
    obj("decor", 648, 420, {"sheet": "props_cathedrale", "tag": "banniere_c"}),
    obj("decor", 384, 90, {"sheet": "props_cathedrale", "tag": "rosace"}),
    obj("decor", 250, 300, {"sheet": "props_sanctuaire", "tag": "brazero"}),
    obj("decor", 518, 300, {"sheet": "props_sanctuaire", "tag": "brazero"}),
    obj("sign", 320, 440, {"text": "SANCTUAIRE DU SCRIPTEUR ULTIME — boss final (à venir)"}, 128, 32),
]

tmj = {
    "type": "map", "orientation": "orthogonal", "renderorder": "right-down",
    "width": W, "height": H, "tilewidth": 32, "tileheight": 32, "infinite": False,
    "nextlayerid": 4, "nextobjectid": 100,
    "properties": [
        {"name": "roomId", "type": "string", "value": "sanctuaire"},
        {"name": "displayName", "type": "string", "value": "Sanctuaire du Scripteur Ultime (boss final)"},
        {"name": "music", "type": "string", "value": "boss"},
        {"name": "zone", "type": "string", "value": "cathedral"},
    ],
    "tilesets": [{"firstgid": 1, "source": "tilesets/cathedrale.tsj"}],
    "layers": [
        {"type": "tilelayer", "name": "ground", "width": W, "height": H, "data": ground},
        {"type": "tilelayer", "name": "collision", "width": W, "height": H, "data": col},
        {"type": "objectgroup", "name": "objects", "objects": objects},
    ],
}
with open(os.path.join(MAPS, "sanctuaire.tmj"), "w", encoding="utf-8") as f:
    json.dump(tmj, f, ensure_ascii=False, separators=(",", ":"))
print("sanctuaire.tmj créé (24x16)")

# ---------- 3. porte nord dans cathedrale_linux + spawn retour ----------
p = os.path.join(MAPS, "cathedrale_linux.tmj")
m = json.load(open(p, encoding="utf-8"))
W0, H0 = m["width"], m["height"]  # 30x20
col = next(l for l in m["layers"] if l["type"] == "tilelayer" and l["name"] == "collision")
c = col["data"]
# ouvre la porte nord (x=14,15) en y=0
for x in (14, 15):
    c[x] = 0
obj = next(l for l in m["layers"] if l["type"] == "objectgroup")
nid = max(o["id"] for o in obj["objects"]) + 1
obj["objects"].append({"id": nid, "type": "door", "x": 448, "y": 0, "width": 96, "height": 32,
                       "rotation": 0, "visible": True,
                       "properties": [{"name": "doorId", "type": "string", "value": "cathedrale_linux_north"},
                                      {"name": "targetRoom", "type": "string", "value": "sanctuaire"},
                                      {"name": "targetSpawn", "type": "string", "value": "default"}]})
nid += 1
obj["objects"].append({"id": nid, "type": "spawn", "x": 480, "y": 96, "width": 0, "height": 0,
                       "rotation": 0, "visible": True,
                       "properties": [{"name": "spawnId", "type": "string", "value": "from_sanctuaire"}]})
with open(p, "w", encoding="utf-8") as f:
    json.dump(m, f, ensure_ascii=False, separators=(",", ":"))
print("cathedrale_linux: porte nord -> sanctuaire + spawn from_sanctuaire")
