"""Dessine le sol du salon sur la grille native Tiled et habille les deux cartes."""
import json
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
MAPS = ROOT / "public/assets/maps"
SIZE = 32
COLS = 8
DIRECTIONS = ("N", "E", "S", "W")
CORNERS = ("NE", "SE", "SW", "NW")
BORDERS = {frozenset(edges): i for i, edges in enumerate(DIRECTIONS + CORNERS)}
BASE = (154, 145, 171)
JOINT = "#736c87"
FLOORS = (1, 2, 3, 5, 6)


def ceramic(seed, tone=0):
    """Le joint et son chanfrein occupent les mêmes pixels sur chaque variante."""
    rng = Random(seed)
    color = tuple(c + tone for c in BASE)
    image = Image.new("RGBA", (SIZE, SIZE), color)
    draw = ImageDraw.Draw(image)
    for _ in range(34):
        x, y = rng.randrange(3, 28), rng.randrange(3, 28)
        w, h = rng.randrange(1, 5), rng.randrange(1, 3)
        delta = rng.choice((-8, -5, -3, 3, 5, 6))
        draw.rectangle((x, y, x + w - 1, y + h - 1), tuple(c + delta for c in color))
    draw.line((0, 0, 31, 0), JOINT)
    draw.line((0, 0, 0, 31), JOINT)
    draw.line((1, 1, 31, 1), "#aca3ba")
    draw.line((1, 1, 1, 31), "#aca3ba")
    return image


def distance(x, y, edge):
    return {"N": y, "E": 31 - x, "S": 31 - y, "W": x}[edge]


def floor_edge(edges):
    image = ceramic(17)
    pixels = image.load()
    shades = (38, 31, 22, 14, 8, 3)
    for y in range(SIZE):
        for x in range(SIZE):
            depth = min(distance(x, y, edge) for edge in edges)
            if depth < len(shades):
                red, green, blue, _ = pixels[x, y]
                shade = shades[depth]
                pixels[x, y] = (red - shade, green - shade, blue - shade // 2, 255)
    return image


def inset_light(bright):
    image = ceramic(18)
    pixels = image.load()
    reach = 11 if bright else 8
    for y in range(SIZE):
        for x in range(SIZE):
            depth = max(abs(x - 15), abs(y - 15)) + min(abs(x - 15), abs(y - 15)) // 2
            if depth <= reach:
                alpha = (reach - depth) / 22
                pixels[x, y] = tuple(round(c + (v - c) * alpha) for c, v in
                                      zip(pixels[x, y][:3], (255, 164, 87))) + (255,)
    draw = ImageDraw.Draw(image)
    draw.rectangle((11, 12, 19, 18), "#645063")
    draw.rectangle((12, 12, 18, 17), "#db904e")
    draw.rectangle((13, 13, 17, 16), "#ffe49a" if bright else "#eeb774")
    draw.line((14, 14, 16, 14), "#fff5d6" if bright else "#ffdaa0")
    return image


def threshold(end):
    image = ceramic(18)
    draw = ImageDraw.Draw(image)
    for y, pen in enumerate(("#39364c", "#75718d", "#8d88a0", "#545571",
                             "#50506a", "#5a5770", "#77718b", "#39364c"), 12):
        draw.line((0, y, 31, y), pen)
    if end:
        x = 5 if end == "W" else 26
        draw.rectangle((x - 3, 12, x + 3, 19), "#332d43")
        draw.line((x - 1, 14, x + 1, 14), "#e8ac62")
        draw.line((x - 1, 15, x + 1, 15), "#8f603f")
    return image


def service_plate(grate):
    image = ceramic(42)
    draw = ImageDraw.Draw(image)
    draw.rectangle((3, 5, 28, 27), "#403b55")
    draw.rectangle((4, 5, 27, 25), "#676783")
    draw.rectangle((5, 7, 26, 24), "#4c4a66")
    for x, y in ((6, 8), (25, 8), (6, 23), (25, 23)):
        draw.point((x, y), "#c0ad9d")
    if grate:
        for x in range(9, 24, 4):
            draw.line((x, 9, x, 22), "#26253a")
            draw.line((x + 1, 9, x + 1, 22), "#7b7693")
    else:
        draw.rectangle((12, 12, 19, 18), "#37334b")
        draw.line((14, 15, 17, 15), "#bf915b")
    return image


def rug(edges):
    image = Image.new("RGBA", (SIZE, SIZE), "#464667")
    pixels = image.load()
    for y in range(SIZE):
        for x in range(SIZE):
            depth = min((distance(x, y, edge) for edge in edges), default=32)
            if depth < 5:
                pixels[x, y] = ((44, 40, 61), (77, 69, 82), (172, 132, 79),
                                (217, 171, 107), (69, 59, 87))[depth] + (255,)
            elif (x + 2 * y) % 8 == 3:
                pixels[x, y] = (76, 75, 110, 255)
    return image


def wall(edges, jamb=None, sconce=False):
    """Couvre-murs indigo, brique chaude au nord, montants de seuil dans les murs."""
    image = Image.new("RGBA", (SIZE, SIZE), "#22203a")
    cap = ("#25233a", "#45415d", "#66627e", "#575370", "#514e6a", "#48455f",
           "#3b3954", "#302e49", "#24223a")
    draw = ImageDraw.Draw(image)
    for y in range(SIZE):
        for x in range(SIZE):
            depth = min(distance(x, y, edge) for edge in edges)
            if depth < len(cap):
                along = y if edges in ("E", "W") else x
                draw.point((x, y), "#403c57" if 3 <= depth <= 7 and along % 16 == 0 else cap[depth])
            elif edges == "N" and y < 27:
                mortar = y % 5 == 0 or (x + 4 * (y // 5 % 2)) % 8 == 0
                clay = ("#86505a", "#90545a", "#9d5a58", "#80505a")
                draw.point((x, y), "#57374c" if mortar else clay[(x // 8 + y // 5) % 4])
            elif depth == 26:
                draw.point((x, y), "#5b536f")
            elif depth > 26:
                draw.point((x, y), "#383550")
    if sconce:
        y = 16 if edges == "N" else 13
        draw.rectangle((7, y - 2, 24, y + 6), "#4c3b4e")
        draw.rectangle((8, y - 1, 23, y + 5), "#30273c")
        draw.rectangle((10, y, 21, y + 4), "#a06544")
        draw.rectangle((11, y + 1, 20, y + 3), "#e8a45b")
        draw.line((12, y + 2, 19, y + 2), "#ffefba")
    if jamb:
        x = 24 if jamb == "E" else 3
        draw.rectangle((x, 8, x + 4, 24), "#161729")
        draw.rectangle((x + 1, 10, x + 3, 22), "#d69a58")
        draw.line((x + 2, 11, x + 2, 20), "#ffebad")
    return image


def tileset():
    collision = Image.new("RGBA", (SIZE, SIZE), "#c34770")
    rotated = Image.Transpose.ROTATE_270
    flat = [ceramic(11), ceramic(23, 2), ceramic(29, -2), collision,
            ceramic(91, 1), ceramic(127, -1), inset_light(False), inset_light(True)]
    flat += [floor_edge(edges) for edges in DIRECTIONS + CORNERS]
    sills = [threshold(end) for end in ("W", None, "E")]
    flat += sills + [tile.transpose(rotated) for tile in sills]
    grate = service_plate(True)
    flat += [grate, grate.transpose(rotated)]
    flat += [rug(edges) for edges in ("NW", "N", "NE", "W", "", "E", "SW", "S", "SE")]
    flat += [service_plate(False), wall("N", sconce=True), wall("S", sconce=True)]
    flat += [wall(edges) for edges in DIRECTIONS + CORNERS]
    flat += [wall(edge, jamb) for edge in ("N", "S") for jamb in ("E", "W")]
    return flat


def rectangle(data, width, x0, y0, x1, y1):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            row = 0 if y == y0 else 2 if y == y1 else 1
            col = 0 if x == x0 else 2 if x == x1 else 1
            data[y * width + x] = 25 + row * 3 + col


def dress_room(path):
    room = json.loads(path.read_text())
    width, height = room["width"], room["height"]
    by_name = {layer["name"]: layer for layer in room["layers"]}
    blocked = by_name["collision"]["data"]
    ground = by_name["ground"]["data"]
    walls = by_name["walls"]["data"]
    rng = Random(1226)
    for y in range(height):
        for x in range(width):
            i = y * width + x
            ground[i] = 0 if blocked[i] else rng.choice(FLOORS)
            if walls[i]:
                outside = (y == 0, x == width - 1, y == height - 1, x == 0)
                edges = frozenset(edge for edge, at_boundary in zip(DIRECTIONS, outside) if at_boundary)
                walls[i] = 37 + BORDERS[edges]
            elif 0 < x < width - 1 and 0 < y < height - 1:
                neighbors = (i - width, i + 1, i + width, i - 1)
                edges = frozenset(side for side, neighbor in zip(DIRECTIONS, neighbors) if blocked[neighbor])
                if edges:
                    ground[i] = 9 + BORDERS[edges]

    hall = path.stem == "hall"
    for bounds in ([(4, 2, 9, 5), (24, 16, 29, 21)] if hall else [(5, 7, 12, 13), (19, 7, 26, 13)]):
        rectangle(ground, width, *bounds)
    for x, y in ([(17, 20), (17, 22), (18, 20), (18, 22)] if hall else [(14, 2), (15, 2), (14, 4), (15, 4)]):
        ground[y * width + x] = 7 if y % 4 == 0 else 8
    for x, y in ([(3, 12), (31, 12)] if hall else [(3, 3), (26, 3)]):
        ground[y * width + x] = 23
    door_y = height - 1 if hall else 0
    start, end = (17, 18) if hall else (14, 15)
    for x, gid in ((start, 17), (end, 19)):
        ground[door_y * width + x] = gid
    walls[door_y * width + start - 1] = 47 if hall else 45
    walls[door_y * width + end + 1] = 48 if hall else 46
    for x in (4, 10, width - 11, width - 5):
        walls[x] = 35
        walls[(height - 1) * width + x] = 36
    room["tilesets"][0]["source"] = "tilesets/salon.tsj"
    path.write_text(json.dumps(room, ensure_ascii=False) + "\n")

    preview = Image.new("RGBA", (width * SIZE, height * SIZE), "#0b0e17")
    for layer in (ground, walls):
        for i, gid in enumerate(layer):
            if gid:
                preview.alpha_composite(TILES[gid - 1], (i % width * SIZE, i // width * SIZE))
    return preview.convert("RGB")


TILES = tileset()


def main():
    rows = len(TILES) // COLS
    atlas = Image.new("RGBA", (COLS * SIZE, rows * SIZE))
    for i, tile in enumerate(TILES):
        atlas.paste(tile, (i % COLS * SIZE, i // COLS * SIZE))
    dest = MAPS / "tilesets"
    atlas.save(dest / "salon.png", optimize=True)
    metadata = json.loads((dest / "hall.tsj").read_text())
    metadata.update(name="salon", image="salon.png", imageheight=atlas.height, tilecount=len(TILES))
    (dest / "salon.tsj").write_text(json.dumps(metadata, indent=1) + "\n")
    for name in ("hall", "linux_lab"):
        preview = dress_room(MAPS / f"{name}.tmj")
        preview.save(ROOT / "docs/images" / f"sol-salon-{name}.png", optimize=True)


if __name__ == "__main__":
    main()
