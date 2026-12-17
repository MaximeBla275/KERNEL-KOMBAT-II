"""Planche forêt et mine 32 px, raccords extérieurs et carte Tiled de la mine."""
import json
from random import Random

from PIL import Image, ImageDraw

from make_campus_exterior import OUT, ROOT, SIZE, write_json
from make_outdoor_world import BITS, arms, tile, texture, write_tiles

BASE = 192
FOREST = BASE + 1
FOREST_TRAIL = BASE + 17
RAIL = BASE + 33
ROCK = BASE + 49


def forest(family):
    palettes = (
        ("#354b45", ("#466456", "#54775d", "#293f3c")),
        ("#424a44", ("#596051", "#707051", "#343b36")),
        ("#53483f", ("#6d5645", "#80644b", "#423c38")),
        ("#36494a", ("#42625d", "#5a7768", "#2a3c3e")),
    )
    return texture(318 + family, *palettes[family // 4])


def forest_path(mask):
    image, draw = tile()
    for inset, color in ((3, "#393b43"), (5, "#63534d"), (6, "#897157")):
        arms(draw, mask, inset, 31 - inset, color)
    for x, y in ((9, 21), (11, 23), (20, 8), (23, 12), (15, 17)):
        draw.line((x, y, x + 2, y), "#aa8a6c")
    return image


def rails(mask):
    image, draw = tile()
    arms(draw, mask, 8, 23, "#342f41")
    for bit, rect in zip(BITS, ((9, 0, 22, 16), (16, 9, 31, 22), (9, 16, 22, 31), (0, 9, 16, 22))):
        if not mask & bit:
            continue
        x0, y0, x1, y1 = rect
        if bit in (1, 4):
            for y in range(y0 + 1, y1 + 1, 5):
                draw.line((x0, y, x1, y), "#73585b", width=2)
            for x in (11, 20):
                draw.line((x, y0, x, y1), "#9fa2b1", width=2)
        else:
            for x in range(x0 + 1, x1 + 1, 5):
                draw.line((x, y0, x, y1), "#73585b", width=2)
            for y in (11, 20):
                draw.line((x0, y, x1, y), "#9fa2b1", width=2)
    draw.rectangle((11, 11, 20, 20), outline="#767c91", width=1)
    return image


def rock(index):
    tones = ("#383849", "#3f3c4d", "#43404f", "#383c51")
    image = texture(421 + index, tones[index % 4], ("#494859", "#4d4a5a", "#30303c"))
    if index < 8:
        return image
    draw = ImageDraw.Draw(image)
    draw.polygon(((0, 0), (31, 1), (31, 20), (20, 25), (12, 21), (0, 24)), "#27283c")
    draw.line((0, 21, 12, 18, 20, 22, 31, 18), "#555269", width=2)
    draw.line((8, 0, 9, 8, 3, 12), "#555269")
    if index in range(8, 12):
        palette = ("#c68171", "#70b7ab", "#917eb9", "#88abc4")
        for x, y in ((17, 7), (22, 11), (26, 6), (19, 13)):
            draw.polygon(((x-2, y+1), (x, y-2), (x+2, y+1), (x, y+3)), fill=palette[index-8])
    if index == 13:
        draw.rectangle((12, 7, 19, 18), "#5b4051")
        draw.rectangle((14, 8, 17, 16), "#e8a065")
        draw.point((16, 10), "#fff0bc")
    if index >= 14:
        draw.rectangle((2, 0, 5, 28), "#6a525b")
        draw.rectangle((26, 0, 29, 28), "#6a525b")
        draw.line((3, 5, 28, 5), "#ad776b", width=4)
    if index == 15:
        draw.rectangle((0, 13, 31, 31), "#454154")
        draw.line((0, 14, 31, 14), "#8f746f", width=2)
    return image


def make_pieces():
    return ([forest(i) for i in range(16)] + [forest_path(mask) for mask in range(16)]
            + [rails(mask) for mask in range(16)] + [rock(i) for i in range(16)])


def from_atlas(path):
    with Image.open(path) as original:
        im = original.convert("RGBA")
    return [im.crop((x, y, x + SIZE, y + SIZE)) for y in range(0, im.height, SIZE) for x in range(0, im.width, SIZE)]


def props(**items):
    return [dict(name=key, type="string", value=value) for key, value in items.items()]


def mine_map():
    width, height = 28, 18
    random = Random(23)
    floor = [ROCK + random.randrange(8) for _ in range(width * height)]
    decoration = [0] * len(floor)
    walls = [ROCK + 12] * len(floor)
    collision = [4] * len(floor)
    walkable = {(x, y) for xa, ya, xb, yb in ((2, 3, 11, 12), (16, 3, 25, 12), (10, 7, 17, 10), (13, 9, 15, 16))
                for x in range(xa, xb + 1) for y in range(ya, yb + 1)}
    for x, y in walkable:
        i = y * width + x
        walls[i] = collision[i] = 0
    for x, y in ((3, 2), (8, 2), (17, 2), (23, 2), (1, 8), (26, 8), (12, 14), (16, 14)):
        walls[y * width + x] = ROCK + 13
    for x, y, offset in ((5, 2, 8), (7, 2, 9), (19, 2, 10), (22, 2, 11), (20, 13, 9), (6, 13, 8)):
        walls[y * width + x] = ROCK + offset
    track = {(14, y) for y in range(8, 17)} | {(x, 8) for x in range(4, 24)}
    for x, y in track:
        mask = sum(bit for bit, neighbor in zip(BITS, ((x, y-1), (x+1, y), (x, y+1), (x-1, y))) if neighbor in track)
        decoration[y * width + x] = RAIL + mask

    def layer(name, data, visible=True):
        return dict(name=name, type="tilelayer", width=width, height=height, data=data,
                    visible=visible, opacity=1, x=0, y=0)

    objects = [
        dict(id=1, name="arrivee", type="spawn", x=464, y=464, point=True, properties=props(spawnId="default")),
        dict(id=2, name="arrivee_campus", type="spawn", x=464, y=464, point=True, properties=props(spawnId="from_campus")),
        dict(id=3, name="retour_campus", type="door", x=416, y=512, width=96, height=32,
             properties=props(doorId="mine_parvis", targetRoom="parvis", targetSpawn="from_mine")),
    ]
    layers = [layer("ground", floor), layer("ground_detail", decoration), layer("walls", walls),
              layer("collision", collision, False),
              dict(name="objects", type="objectgroup", draworder="topdown", objects=objects)]
    for i, current in enumerate(layers, 1):
        current["id"] = i
    return dict(type="map", orientation="orthogonal", renderorder="right-down",
                width=width, height=height, tilewidth=SIZE, tileheight=SIZE, infinite=False,
                nextlayerid=6, nextobjectid=4, properties=props(roomId="mine", displayName="Mine du campus"),
                layers=layers, tilesets=[dict(firstgid=1, source="rpg-terrain.tsj")])


def extend_campus():
    room = json.loads((OUT / "monde-exterieur.tmj").read_text())
    ground, details, walls = [layer["data"] for layer in room["layers"][:3]]
    for y in range(2, 21):
        for x in range(1, 17):
            i = y * room["width"] + x
            ground[i] = FOREST + (x * 5 + y * 7) % 16
            if 65 <= details[i] <= 80:
                details[i] += FOREST_TRAIL - 65
    for y in range(6, 13):
        for x in range(80, 95):
            i = y * room["width"] + x
            ground[i] = ROCK + (x * 3 + y * 5) % 8
    for x in range(85, 90):
        i = 11 * room["width"] + x
        walls[i] = ROCK + (14 if x in (85, 89) else 15)
    for ref in room["tilesets"][1:]:
        ref["firstgid"] += 64
    room["tilesets"][0]["source"] = "rpg-terrain.tsj"
    layer = room["layers"][-1]
    for obj in layer["objects"]:
        if "gid" in obj:
            obj["gid"] += 64
    layer["objects"].append(dict(id=room["nextobjectid"], name="acces_mine", type="landmark",
                                 x=87.5 * SIZE, y=12 * SIZE, point=True))
    room["nextobjectid"] += 1
    return room


def draw_map(room, tiles, filename):
    width, height = room["width"], room["height"]
    image = Image.new("RGBA", (width * SIZE, height * SIZE), "#242535")
    for layer in room["layers"][:3]:
        for i, number in enumerate(layer["data"]):
            if number:
                image.alpha_composite(tiles[number - 1], (i % width * SIZE, i // width * SIZE))
    from make_outdoor_world import sprite_preview
    sprite_preview(image, room)
    scale = 2 if width > 50 else 1
    image.convert("RGB").resize((width * SIZE // scale, height * SIZE // scale),
                                Image.Resampling.NEAREST).save(ROOT / "docs/images" / filename, optimize=True)


def main():
    pieces = make_pieces()
    assert len(pieces) == 64
    atlas = from_atlas(OUT / "monde-exterieur.png") + pieces
    write_tiles("biomes-tuiles-32", pieces)
    write_tiles("rpg-terrain", atlas, marked=True)
    for stage, name, preview in (
        (extend_campus(), "campus-rpg.tmj", "campus-rpg.png"),
        (mine_map(), "mine-rpg.tmj", "mine-rpg.png"),
    ):
        write_json(OUT / name, stage)
        draw_map(stage, atlas, preview)


if __name__ == "__main__":
    main()
