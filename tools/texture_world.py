#!/usr/bin/env python3
"""Habille les cartes existantes avec les atlas du jeu ; ne touche pas aux objets ni aux collisions."""
import json
from pathlib import Path

MAPS = Path(__file__).resolve().parents[1] / "public/assets/maps"


def gid(tx, ty, columns=48):
    return ty * columns + tx + 1


def motif(x, y, tx, ty, width=4, height=4):
    return gid(tx + x % width, ty + y % height)


# Coordonnées dans les atlas PNG existants, en tuiles de 32 px.
STONE = (0, 0)
MARBLE = (24, 0)
WOOD = (8, 0)
SLATE = (4, 0)
METAL = (36, 0)


def interior(room, x, y, w, h):
    if room == "central_hall":
        # Parquet du café, carrelage périphérique et moquette sombre côté arcade.
        if x < 3 or x >= w - 3 or y < 3 or y >= h - 3:
            return motif(x, y, *METAL)
        if x >= w - 13 or (w // 2 - 2 <= x < w // 2 + 2 and y >= h - 14):
            return motif(x, y, *SLATE)
        return motif(x, y, *WOOD)
    if room == "arena":
        # Allée rouge, sol industriel dans l'arène, encadrement plus sombre.
        if w // 2 - 1 <= x < w // 2 + 1:
            return motif(x - (w // 2 - 1) + 1, y, 12, 0)
        return motif(x, y, *(SLATE if x < 3 or x >= w - 3 else METAL))
    # Linux : pierre ; Windows : marbre. Une allée colorée guide vers le fond.
    windows = room.endswith("_windows")
    if w // 2 - 2 <= x < w // 2 + 2:
        return motif(x - (w // 2 - 2), y, 32 if windows else 28, 0)
    return motif(x, y, *(MARBLE if windows else STONE))


def outdoor(room, x, y, w, h, blocked, wild):
    # Atlas 24×16 sur la route 01 et dans le parc de l'expédition.
    # Les rectangles "zone" sont les vraies zones de rencontre du moteur.
    if blocked:
        return gid(4 + (x % 2), 4, 24)
    horizontal = y == (10 if room == "aventure" else 13)
    vertical = room == "aventure_parc" and x == 20
    if horizontal or vertical:
        return gid(5 if vertical else 6, 1 if horizontal else 0, 24)
    if wild:
        return gid(12 + (x % 2), y % 2, 24)
    grass = [1, 2, 3, 4, 25, 49, 73]
    return grass[(x * 7 + y * 13 + (x*y) % 17) % len(grass)]


INTERIORS = ("central_hall", "arena", "temple_linux", "temple_windows",
             "cathedrale_linux", "cathedrale_windows", "sanctuaire", "aventure_temple")
OUTDOORS = ("aventure", "aventure_parc")


def texture(room):
    path = MAPS / f"{room}.tmj"
    m = json.loads(path.read_text(encoding="utf-8"))
    w, h = m["width"], m["height"]
    layers = {l["name"]: l for l in m["layers"]}
    cols = layers["collision"]["data"]
    zones = [o for o in layers["objects"]["objects"] if o.get("type") == "zone"]

    def is_wild(x, y):
        px, py = 32 * x + 16, 32 * y + 16
        return any(o["x"] <= px < o["x"] + o["width"] and o["y"] <= py < o["y"] + o["height"] for o in zones)

    if room in OUTDOORS:
        m["tilesets"] = [{"firstgid": 1, "source": "tilesets/overworld.tsj"}]
        layers["ground"]["data"] = [
            outdoor(room, x, y, w, h, bool(cols[y*w+x]), is_wild(x, y))
            for y in range(h) for x in range(w)
        ]
        # Les anciens murs graphiques n'ont plus les mêmes GID dans le nouvel atlas.
        # Leur silhouette est reprise sur le sol depuis le calque collision, qui reste intact.
        layers["walls"]["data"] = [0] * (w * h)
    else:
        layers["ground"]["data"] = [interior(room, x, y, w, h) for y in range(h) for x in range(w)]
    path.write_text(json.dumps(m, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    for room in (*INTERIORS, *OUTDOORS):
        texture(room)
