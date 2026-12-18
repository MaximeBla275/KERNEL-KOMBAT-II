#!/usr/bin/env python3
"""Align the visible artwork and physical furniture in the Root Café.

Coordinates are world pixels. A solid object's depth is its footprint at
floor level, not the height of its art. The Tiled collision layer remains the
common source for browser prediction and the server.
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets"
MAP = ASSETS / "maps/central_hall.tmj"
# Tiled id -> (x, foot y, visible width, footprint width, footprint depth).
# Wall hangings, carpeting and tabletop pieces have no floor footprint.
LAYOUT = {
    # Architecturally mounted pieces.
    14: (160,64,16,0,0), 15: (448,64,16,0,0), 16: (672,64,16,0,0),
    17: (992,64,16,0,0), 18: (320,64,38,0,0), 19: (832,64,38,0,0),
    20: (96,64,38,0,0), 21: (1088,64,38,0,0),
    22: (256,40,30,0,0), 23: (288,40,30,0,0),
    24: (832,40,30,0,0), 25: (864,40,30,0,0),
    26: (1120,96,23,0,0), 27: (48,96,38,0,0), 28: (1104,96,34,0,0),
    # Entry and trophy display.
    29: (112,280,42,32,28), 30: (1056,280,44,32,28),
    31: (704,64,30,0,0), 32: (160,176,88,84,38),
    33: (976,184,40,32,28), 34: (384,176,76,68,34),
    # Duels: waiting poufs away from the access to the two seats.
    35: (432,496,46,36,32), 36: (784,496,46,36,32),
    37: (304,536,45,36,30), 38: (672,128,40,0,0),
    # Coffee and south access.
    39: (656,784,46,44,38), 40: (400,768,26,26,30),
    41: (1104,800,16,0,0),
    # Tools along the workshop's two rows, rather than in the aisle.
    42: (896,624,112,104,50), 43: (880,585,32,0,0),
    44: (1072,544,62,54,45), 45: (976,544,62,54,45),
    46: (1040,704,64,52,40), 47: (1104,704,35,28,33),
    48: (920,585,24,0,0), 50: (1200,128,106,0,0),
    # Lounge: equal armchairs, centered sofa and low table, rug stays traversable.
    55: (1344,912,124,116,48), 56: (1232,880,65,56,40),
    57: (1456,880,65,56,40), 58: (1200,472,38,32,30),
    59: (1456,472,38,32,30), 60: (1344,904,184,0,0),
    61: (1344,832,70,62,40), 62: (1200,976,46,40,36),
    63: (1456,976,48,42,36),
    # Secondary machines and furniture along the outer edges.
    64: (1200,240,54,45,42), 65: (1456,240,52,44,38),
    66: (1328,240,65,56,39), 67: (752,960,78,70,33),
    68: (1008,960,66,60,32),
    # Preserve the café interaction coordinate and all three tables/seats.
    70: (192,672,132,126,56), 71: (336,672,58,50,40),
    72: (144,816,68,60,46),
    73: (352,416,128,128,64), 74: (864,416,128,128,64),
    75: (1344,704,128,128,64),
}
SIGNS = {80: (256,214), 81: (72,888), 82: (768,214), 83: (864,776), 84: (1248,758)}
SCREEN_Y = {9: 277, 13: 277, 54: 565}
SURFACE_DEPTH = {43: 625, 48: 625}  # instruments drawn after the workbench, no collision


def put(o, name, typ, value):
    props = o.setdefault("properties", [])
    previous = next((p for p in props if p["name"] == name), None)
    if previous:
        previous.update(type=typ, value=value)
    else:
        props.append({"name": name, "type": typ, "value": value})


def bounds(sheet, tag):
    folder = ASSETS / "sprites" / sheet
    manifest = json.loads((folder / f"{sheet}.json").read_text(encoding="utf-8"))
    f = manifest["frames"][manifest["tags"][tag]["from"]]
    x, y, w, h = [f[k] for k in ("x", "y", "w", "h")]
    with Image.open(folder / manifest["image"]) as image:
        a = image.convert("RGBA").crop((x, y, x + w, y + h)).getchannel("A")
    left, top, right, bottom = a.point(lambda v: 255 if v >= 80 else 0).getbbox()
    return left, top, right - left, bottom - top


def main():
    m = json.loads(MAP.read_text(encoding="utf-8"))
    layers = {l["name"]: l for l in m["layers"]}
    cols, rows, tile = m["width"], m["height"], m["tilewidth"]
    objects = layers["objects"]["objects"]
    if {o["id"] for o in objects if o["type"] == "decor"} != set(LAYOUT):
        raise ValueError("Le mobilier du Café a changé : revalider la liste avant de réécrire la carte.")
    solid = [(int(gid != 0)) for gid in layers["architecture"]["data"]]
    for o in objects:
        i = o["id"]
        if i in SIGNS:
            o["x"], o["y"] = SIGNS[i]
        if i in SCREEN_Y:
            o["y"] = SCREEN_Y[i]
            o["height"] = 36
        if i not in LAYOUT:
            continue
        x, y, width, body_w, depth = LAYOUT[i]
        o["x"], o["y"] = x, y
        props = {p["name"]: p["value"] for p in o["properties"]}
        crop = bounds(props["sheet"], props["tag"])
        put(o, "renderCrop", "string", ",".join(map(str, crop)))
        put(o, "renderWidth", "int", width)
        put(o, "solidWidth", "int", body_w)
        put(o, "solidDepth", "int", depth)
        if i in SURFACE_DEPTH:
            put(o, "renderSortY", "int", SURFACE_DEPTH[i])
        if i == 60:
            put(o, "renderLayer", "string", "sol")
        if depth and body_w:
            for cy in range(rows):
                for cx in range(cols):
                    px, py = tile * (cx + .5), tile * (cy + .5)
                    if x - body_w / 2 <= px < x + body_w / 2 and y - depth <= py < y:
                        solid[cy * cols + cx] = 1
    layers["collision"]["data"] = solid
    MAP.write_text(json.dumps(m, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
