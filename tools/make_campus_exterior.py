"""Planche Tiled orthogonale 32 px et maquette du parvis à trois façades."""
from dataclasses import dataclass
import json
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets-src/exterieur-16dec"
SIZE = 32
COLS = 8
W, H = 60, 24
INK = "#252338"


@dataclass(frozen=True)
class Palette:
    roof: str
    roof_shadow: str
    roof_edge: str
    stone: str
    mortar: str
    trim: str
    glass: str
    light: str


LINUX = Palette("#423d55", "#302d43", "#635b73", "#585061", "#383344", "#887584", "#347d6e", "#ebba69")
GAMES = Palette("#4b4568", "#35304f", "#716787", "#8c525a", "#553749", "#aa7b83", "#aa537a", "#ffc16b")
WINGOXA = Palette("#586786", "#424d70", "#8097b3", "#9a9bb5", "#616a85", "#c3c4d6", "#417fa8", "#9cdef4")


def canvas(color):
    image = Image.new("RGB", (SIZE, SIZE), color)
    return image, ImageDraw.Draw(image)


def pavement(seed, base):
    image, draw = canvas(base)
    random = Random(seed)
    red, green, blue = image.getpixel((1, 1))
    for _ in range(24):
        x, y = random.randrange(3, 29), random.randrange(3, 29)
        offset = random.choice((-7, -4, 4, 7))
        draw.line((x, y, x + random.randrange(1, 4), y),
                  (red + offset, green + offset, blue + offset))
    draw.line((0, 0, 31, 0), "#6b6583")
    draw.line((0, 0, 0, 31), "#6b6583")
    draw.line((1, 1, 31, 1), "#a7a0b7")
    draw.line((1, 1, 1, 31), "#a7a0b7")
    return image


def vegetation(seed):
    image, draw = canvas("#34474c")
    random = Random(seed)
    for _ in range(37):
        x, y = random.randrange(2, 30), random.randrange(2, 30)
        draw.line((x, y, x + 1, y - 1), random.choice(("#485b55", "#58675c", "#40534e", "#2f4148")))
    return image


def border(east=False):
    tile = pavement(36, "#938ca6")
    draw = ImageDraw.Draw(tile)
    for y, pen in enumerate(("#393947", "#565466", "#92899e", "#aaa2b5", "#6a637e", "#3b3a51")):
        draw.line((0, y, 31, y), pen)
    return tile.transpose(Image.Transpose.ROTATE_270) if east else tile


def beacon(color):
    image = pavement(7, "#938ca6")
    draw = ImageDraw.Draw(image)
    draw.rectangle((8, 8, 23, 23), "#81748a")
    draw.rectangle((10, 10, 21, 21), "#413b52")
    draw.rectangle((12, 12, 19, 19), color)
    draw.rectangle((14, 14, 17, 17), "#fff0cd")
    return image


def roof(p):
    image, draw = canvas(p.roof)
    for y in range(0, 32, 8):
        draw.line((0, y, 31, y), p.roof_shadow)
        for x in range(0, 32, 8):
            column = (x + (4 if y % 16 else 0)) % 32
            draw.line((column, y, column, y + 7), p.roof_shadow)
            draw.line((column + 1, y + 1, min(column + 5, 31), y + 1), p.roof_edge)
    return image


def wall(p):
    image, draw = canvas(p.stone)
    for y in range(0, 32, 8):
        draw.line((0, y, 31, y), p.mortar)
        for x in range(0, 32, 16):
            column = (x + (8 if y % 16 else 0)) % 32
            draw.line((column, y, column, y + 7), p.mortar)
            draw.line((column + 1, y + 1, min(column + 12, 31), y + 1), p.trim)
    return image


def window(p, silhouette):
    image = wall(p)
    draw = ImageDraw.Draw(image)
    outlines = {
        "gothic": [(5, 29), (5, 15), (9, 8), (16, 2), (23, 8), (27, 15), (27, 29)],
        "arcade": [(3, 28), (3, 8), (7, 4), (25, 4), (29, 8), (29, 28)],
        "stepped": [(4, 29), (4, 11), (8, 11), (8, 6), (24, 6), (24, 11), (28, 11), (28, 29)],
    }
    draw.polygon(outlines[silhouette], fill=p.roof_shadow, outline=p.trim)
    draw.rectangle((9, 15, 23, 25), p.glass)
    draw.line((16, 12, 16, 27), INK, width=2)
    draw.line((8, 20, 24, 20), INK)
    draw.line((10, 17, 13, 14), p.light)
    draw.line((20, 24, 23, 21), p.light)
    draw.line((7, 28, 25, 28), p.trim)
    return image


def entrance(p, silhouette):
    image = Image.new("RGB", (96, 64), p.stone)
    masonry = wall(p)
    for y in (0, 32):
        for x in (0, 32, 64):
            image.paste(masonry, (x, y))
    draw = ImageDraw.Draw(image)
    portals = {
        "gothic": [(15, 63), (15, 29), (23, 17), (48, 3), (72, 17), (80, 29), (80, 63)],
        "arcade": [(10, 63), (10, 22), (17, 13), (78, 13), (85, 22), (85, 63)],
        "stepped": [(12, 63), (12, 23), (20, 23), (20, 12), (31, 12), (31, 6),
                    (64, 6), (64, 12), (75, 12), (75, 23), (83, 23), (83, 63)],
    }
    form = portals[silhouette]
    draw.polygon(form, fill=p.roof_shadow)
    draw.line(form, p.trim, width=5, joint="curve")
    draw.line([(x, y + 4) for x, y in form], p.light, width=2, joint="curve")
    draw.rectangle((32, 42, 63, 63), INK)
    draw.rectangle((33, 54, 62, 63), p.mortar)
    draw.line((33, 62, 62, 62), p.trim, width=2)
    return [image.crop((x, y, x + 32, y + 32)) for y in (0, 32) for x in (0, 32, 64)]


def building_tiles(p, silhouette):
    roof_tile = roof(p)
    cornice = roof_tile.copy()
    draw = ImageDraw.Draw(cornice)
    for y, color in enumerate((INK, p.trim, p.roof_edge, p.roof, p.roof, p.roof_shadow, INK), 25):
        draw.line((0, y, 31, y), color)
    pier = wall(p)
    draw = ImageDraw.Draw(pier)
    draw.rectangle((9, 0, 22, 31), p.roof_shadow)
    draw.rectangle((10, 0, 20, 31), p.trim)
    draw.rectangle((12, 2, 19, 30), p.stone)
    draw.line((12, 29, 20, 29), p.light)
    stairs = Image.new("RGB", (96, 32), "#201e30")
    draw = ImageDraw.Draw(stairs)
    for y in (0, 8, 16, 24):
        draw.rectangle((0, y, 95, y + 7), p.roof_edge)
        draw.line((1, y + 1, 94, y + 1), p.trim, width=2)
        draw.line((0, y + 7, 95, y + 7), p.roof_shadow)
    draw.line((0, 0, 0, 31), INK)
    draw.line((95, 0, 95, 31), INK)
    steps = [stairs.crop((x, 0, x + 32, 32)) for x in (0, 32, 64)]
    wall_foot = wall(p)
    draw = ImageDraw.Draw(wall_foot)
    draw.rectangle((0, 24, 31, 31), p.roof_shadow)
    draw.line((0, 24, 31, 24), p.trim)
    sill = wall_foot.copy()
    draw = ImageDraw.Draw(sill)
    draw.rectangle((6, 12, 25, 19), p.roof_shadow)
    draw.line((8, 14, 23, 14), p.light, width=3)
    return [roof_tile, cornice, wall(p), window(p, silhouette), pier,
            *entrance(p, silhouette), *steps, wall_foot, sill]


def ground_tiles():
    paving = [pavement(23, "#938ca6"), pavement(51, "#958fa9"), pavement(89, "#908ba4")]
    grass = [vegetation(4), vegetation(15), vegetation(39)]
    horizontal, vertical = border(), border(True)
    return [*paving, canvas("#c94379")[0], *grass,
            horizontal, vertical, horizontal.transpose(Image.Transpose.FLIP_TOP_BOTTOM),
            vertical.transpose(Image.Transpose.FLIP_LEFT_RIGHT),
            beacon(LINUX.light), beacon(GAMES.light), beacon(WINGOXA.light),
            pavement(91, "#857b96"), pavement(4, "#a29ab1")]


def layer(name, data, visible=True):
    return dict(type="tilelayer", name=name, width=W, height=H, data=data,
                visible=visible, opacity=1, x=0, y=0)


def make_map():
    random = Random(612)
    ground = [random.choice((5, 6, 7)) for _ in range(W * H)]
    walls = [0] * (W * H)
    collision = [0] * (W * H)

    def put(data, x, y, gid):
        data[y * W + x] = gid

    for y in range(H):
        for x in range(W):
            if 15 <= y <= 20 or 27 <= x <= 33 and y >= 18:
                put(ground, x, y, random.choice((1, 2, 3)))
            if y == 15:
                put(ground, x, y, 8)
            if y == 20 and not 27 <= x <= 33:
                put(ground, x, y, 10)
            if x in (0, W - 1) or y in (0, H - 1):
                put(collision, x, y, 4)

    entries = [(3, 16, 9, 17, 12, "linux"), (21, 38, 29, 33, 13, "jeux"),
               (43, 56, 49, 49, 14, "wingoxa")]
    objects = []
    for left, right, door, gid, light, name in entries:
        for y in range(3, 15):
            for x in range(left, right + 1):
                height = (5 if name == "jeux" else 3) + (1 if name == "wingoxa" and abs(x - door - 1) > 4 else 0)
                if name == "linux" and min(x - left, right - x) < 3:
                    height = 3
                elif name == "linux":
                    height = 5
                if y < height:
                    continue
                tile = gid
                if y == 9:
                    tile = gid + 1
                elif y == 10:
                    tile = gid + (4 if x in (left, right) else 2)
                elif y == 11:
                    tile = gid + (4 if x in (left, right) else 3 if x % 2 == 0 else 2)
                elif y >= 12:
                    tile = gid + (15 if x in (left, right) else 14)
                if y in (11, 12) and door <= x <= door + 2:
                    tile = gid + 5 + (y - 11) * 3 + x - door
                if y <= 12:
                    put(walls, x, y, tile)
                    put(collision, x, y, 4)
                elif door <= x <= door + 2:
                    put(ground, x, y, gid + 11 + x - door if y == 13 else 16)

        for y in (14, 15, 16, 17):
            for x in range(door - 1, door + 4):
                put(ground, x, y, 15 if x in (door - 1, door + 3) else 16)
        for y in (14, 16):
            for x in (door - 1, door + 3):
                put(ground, x, y, light)
        objects.append(dict(id=len(objects) + 1, name=name, type="landmark",
                            x=(door + 1.5) * SIZE, y=13 * SIZE, point=True))
    objects.append(dict(id=4, name="arrivee", type="spawn", x=30.5 * SIZE, y=22 * SIZE, point=True,
                        properties=[dict(name="spawnId", type="string", value="default")]))
    layers = [layer("ground", ground), layer("walls", walls), layer("collision", collision, False),
              dict(type="objectgroup", name="objects", draworder="topdown", objects=objects)]
    for i, item in enumerate(layers, 1):
        item["id"] = i
    return dict(type="map", orientation="orthogonal", renderorder="right-down",
                width=W, height=H, tilewidth=SIZE, tileheight=SIZE, infinite=False,
                nextlayerid=5, nextobjectid=5,
                properties=[dict(name="roomId", type="string", value="parvis"),
                            dict(name="displayName", type="string", value="Parvis du campus")],
                tilesets=[dict(firstgid=1, source="exterieur-32.tsj")],
                layers=layers)


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")


def main():
    tiles = ground_tiles()
    for palette, shape in ((LINUX, "gothic"), (GAMES, "arcade"), (WINGOXA, "stepped")):
        tiles.extend(building_tiles(palette, shape))
    assert len(tiles) == 64
    atlas = Image.new("RGB", (COLS * SIZE, len(tiles) // COLS * SIZE))
    for i, tile in enumerate(tiles):
        atlas.paste(tile, (i % COLS * SIZE, i // COLS * SIZE))
    OUT.mkdir(exist_ok=True)
    atlas.save(OUT / "exterieur-32.png", optimize=True)
    write_json(OUT / "exterieur-32.tsj", dict(
        image="exterieur-32.png", columns=COLS, tilewidth=SIZE, tileheight=SIZE,
        imagewidth=atlas.width, imageheight=atlas.height, margin=0, spacing=0,
        name="exterieur-32", type="tileset", tilecount=len(tiles),
        tiles=[dict(id=3, properties=[dict(name="collides", type="bool", value=True)])],
    ))
    room = make_map()
    write_json(OUT / "parvis.tmj", room)
    preview = Image.new("RGB", (W * SIZE, H * SIZE))
    for data in room["layers"][:2]:
        for i, gid in enumerate(data["data"]):
            if gid:
                preview.paste(tiles[gid - 1], (i % W * SIZE, i // W * SIZE))
    preview.save(ROOT / "docs/images/parvis-tuiles.png", optimize=True)


if __name__ == "__main__":
    main()
