"""Planche de pièces modulaires 32 px et agrandissement du parvis à partir de la carte Tiled."""
import json
from random import Random

from PIL import Image, ImageDraw

from make_campus_exterior import OUT, ROOT, SIZE, write_json

COLS = 8
W, H = 96, 46
BITS = (1, 2, 4, 8)  # N E S O
OLD = 64
FAMILIES = (
    "sentier", "voie_technique", "berge", "garde_corps",
    "terrain", "canal_pont", "marquage", "vegetation",
)


def tile(fill=None):
    image = Image.new("RGBA", (SIZE, SIZE), fill or (0, 0, 0, 0))
    return image, ImageDraw.Draw(image)


def texture(seed, base, colors):
    image, draw = tile(base)
    random = Random(seed)
    for _ in range(24):
        x, y = random.randrange(2, 29), random.randrange(2, 29)
        draw.line((x, y, x + random.randrange(1, 4), y), random.choice(colors))
    return image


def arms(draw, mask, lo, hi, color):
    draw.rectangle((lo, lo, hi, hi), color)
    arms_by_direction = [(lo, 0, hi, lo), (hi, lo, 31, hi), (lo, hi, hi, 31), (0, lo, lo, hi)]
    for bit, rect in zip(BITS, arms_by_direction):
        if mask & bit:
            draw.rectangle(rect, color)


def pathway(mask, technical=False):
    image, draw = tile()
    colors = ("#282c43", "#535775", "#737d9b") if technical else ("#494255", "#77718b", "#9d96ae")
    for inset, color in zip((3, 5, 6), colors):
        arms(draw, mask, inset, 31 - inset, color)
    edge = "#39415c" if technical else "#817991"
    for xy in [(6, 15, 25, 15), (15, 6, 15, 25)]:
        draw.line(xy, edge)
    draw.point((22, 22), "#92ddd5" if technical else "#d2baa9")
    return image


def shore(mask):
    image, draw = tile()
    for bit, rects in zip(BITS, (
        [(0, 0, 31, 2), (0, 3, 31, 4)],
        [(29, 0, 31, 31), (27, 0, 28, 31)],
        [(0, 29, 31, 31), (0, 27, 31, 28)],
        [(0, 0, 2, 31), (3, 0, 4, 31)],
    )):
        if mask & bit:
            draw.rectangle(rects[0], "#282f43")
            draw.rectangle(rects[1], "#69939c")
    return image


def rail(mask):
    image, draw = tile()
    for inset, color in ((12, "#1c2035"), (13, "#4e5476"), (15, "#828ba9")):
        arms(draw, mask, inset, 31 - inset, color)
    draw.rectangle((13, 12, 18, 19), "#34344d")
    draw.line((14, 13, 17, 13), "#a5aabe")
    return image


def canal(index):
    colors = ("#223c58", "#284762", "#2d506b", "#355875")
    if index < 8:
        image, draw = tile(colors[index % 4])
        random = Random(400 + index)
        for _ in range(10):
            x, y = random.randrange(3, 24), random.randrange(2, 30)
            draw.line((x, y, x + 5, y), random.choice(("#344f69", "#405c75", "#2b4660")))
        return image
    image, draw = tile("#5e5668")
    for y in range(0, 32, 8):
        draw.line((0, y, 31, y), "#282a3e")
        draw.line((0, y + 1, 31, y + 1), "#8f7980")
    if index & 2:
        draw.line((2, 0, 2, 31), "#b89984")
    if index & 4:
        draw.line((29, 0, 29, 31), "#b89984")
    return image


def detail(index):
    image, draw = tile()
    accent = ("#65b9c9", "#d0a071", "#aa87b2", "#92aa89")[index % 4]
    if index < 4:
        for x in range(4, 30, 7):
            draw.line((x, 7, x, 24), accent, width=2)
    elif index < 8:
        draw.rectangle((7, 7, 24, 24), "#303449", outline="#766f8a", width=2)
        for y in range(10, 23, 3):
            draw.line((10, y, 21, y), accent)
    elif index < 12:
        draw.polygon(((16, 5), (26, 16), (20, 16), (20, 24), (12, 24), (12, 16), (6, 16)), fill=accent)
        image = image.rotate((index % 4) * 90)
    else:
        draw.rectangle((10, 10, 21, 21), "#444054", outline="#2d2d40", width=2)
        draw.rectangle((13, 13, 18, 18), accent)
        draw.line((14, 14, 17, 14), "#e8dace")
    return image


def greenery(index):
    image, draw = tile()
    random = Random(820 + index)
    shades = (("#4a634f", "#718764", "#9fac77"), ("#40575d", "#588579", "#81a699"),
              ("#5d5064", "#985f7f", "#d88c9f"), ("#474d58", "#677982", "#93a5a4"))
    colors = shades[index // 4]
    for _ in range(3 + index % 4):
        x, y = random.randrange(5, 26), random.randrange(6, 27)
        draw.polygon(((x - 3, y), (x, y - 4), (x + 3, y - 5), (x + 4, y - 1), (x, y + 2)), fill=colors[0])
        draw.line((x - 1, y - 1, x + 3, y - 4), random.choice(colors[1:]))
    return image


def outdoor_tiles():
    ground = (
        ("#354b48", ("#416053", "#537160", "#2b403f")),
        ("#414853", ("#555969", "#616679", "#343b47")),
        ("#958da6", ("#a199b0", "#a9a0b7", "#80798f")),
        ("#51484e", ("#655759", "#796465", "#403b45")),
    )
    return (
        [pathway(mask) for mask in range(16)] + [pathway(mask, True) for mask in range(16)]
        + [shore(mask) for mask in range(16)] + [rail(mask) for mask in range(16)]
        + [texture(i, *ground[i // 4]) for i in range(16)] + [canal(i) for i in range(16)]
        + [detail(i) for i in range(16)] + [greenery(i) for i in range(16)]
    )


def gid(family, index):
    return OLD + FAMILIES.index(family) * 16 + index + 1


def dimensions(name, data, visible=True):
    return dict(name=name, type="tilelayer", width=W, height=H, data=data,
                x=0, y=0, opacity=1, visible=visible)


def compose(source):
    random = Random(13)
    floor = [gid("terrain", random.randrange(4)) for _ in range(W * H)]
    detail_layer, walls, collision = ([0] * (W * H) for _ in range(3))
    ox, oy = 18, 6

    def fill(dest, rect, value):
        x0, y0, x1, y1 = rect
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                dest[y * W + x] = value() if callable(value) else value

    def trail(family, rectangles):
        points = {(x, y) for x0, y0, x1, y1 in rectangles
                  for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)}
        for x, y in points:
            mask = sum(bit for bit, pos in zip(BITS, ((x, y-1), (x+1, y), (x, y+1), (x-1, y))) if pos in points)
            detail_layer[y * W + x] = gid(family, mask)

    for name, dest in (("ground", floor), ("walls", walls), ("collision", collision)):
        src = next(l for l in source["layers"] if l["name"] == name)
        for y in range(source["height"]):
            line = src["data"][y * src["width"]:(y + 1) * src["width"]]
            start = (y + oy) * W + ox
            if name == "collision":
                # Les limites de la petite maquette deviennent des passages.
                line = [v if v and walls[start + i] else 0 for i, v in enumerate(line)]
            dest[start:start + len(line)] = line

    avenue = lambda: random.randint(1, 3)
    fill(floor, (1, 22, 17, 25), avenue)
    fill(floor, (78, 22, 94, 25), avenue)
    fill(floor, (45, 28, 51, 45), avenue)
    fill(floor, (1, 18, 17, 21), lambda: gid("terrain", random.randrange(4)))
    fill(floor, (79, 10, 94, 32), lambda: gid("terrain", random.randrange(4, 8)))
    fill(floor, (79, 22, 94, 25), avenue)

    trail("sentier", [(8, 8, 8, 21), (3, 12, 16, 12), (3, 8, 16, 8), (3, 8, 3, 12),
                       (16, 8, 16, 12), (5, 25, 5, 32), (5, 32, 43, 32), (43, 29, 43, 32),
                       (45, 32, 51, 32), (48, 28, 48, 33), (48, 39, 48, 44),
                       (34, 43, 60, 43), (34, 40, 34, 43), (60, 40, 60, 43)])
    trail("voie_technique", [(87, 11, 87, 21), (81, 13, 93, 13), (81, 13, 81, 19),
                              (93, 13, 93, 19), (81, 19, 93, 19), (87, 25, 87, 32),
                              (53, 32, 87, 32), (53, 29, 53, 32)])

    for x0, x1 in ((1, 45), (51, 94)):
        fill(floor, (x0, 34, x1, 38), lambda: gid("canal_pont", random.randrange(8)))
        fill(collision, (x0, 34, x1, 38), 4)
        fill(detail_layer, (x0, 34, x1, 34), gid("berge", 1))
        fill(detail_layer, (x0, 38, x1, 38), gid("berge", 4))
        fill(detail_layer, (x0, 33, x1, 33), gid("garde_corps", 10))
        fill(detail_layer, (x0, 39, x1, 39), gid("garde_corps", 10))
    for x in range(46, 51):
        index = 10 if x == 46 else 12 if x == 50 else 8
        fill(floor, (x, 34, x, 38), gid("canal_pont", index))
    for rect in ((0, 0, W-1, 0), (0, H-1, W-1, H-1), (0, 0, 0, H-1), (W-1, 0, W-1, H-1)):
        fill(collision, rect, 4)
    for x, y in ((7, 16), (11, 17), (4, 5), (15, 6), (83, 21), (91, 21), (55, 42), (40, 42)):
        fill(detail_layer, (x, y, x, y), gid("vegetation", random.randrange(16)))
    for x in (11, 37, 59, 85):
        fill(detail_layer, (x, 24, x, 24), gid("marquage", 13))
    for x in (82, 91):
        fill(detail_layer, (x, 29, x, 29), gid("marquage", 5))
    for x in (46, 50):
        fill(detail_layer, (x, 33, x, 33), gid("marquage", 14))

    objects = next(l for l in source["layers"] if l["name"] == "objects")["objects"]
    for obj in objects:
        obj["x"] += ox * SIZE
        obj["y"] += oy * SIZE
        if "gid" in obj:
            obj["gid"] += 128

    decor_ids = {}
    for ref in source["tilesets"][1:]:
        data = json.loads((OUT / ref["source"]).read_text())
        name = data["name"].replace("-", "_")
        decorated = OUT / "sprites" / name / (name + ".json")
        manifest = json.loads(decorated.read_text())
        decor_ids[name] = {tag: ref["firstgid"] + 128 + value["from"] for tag, value in manifest["tags"].items()}
    extra = [
        ("cathedrale_linux", "arbre", 4, 8, 2.4), ("cathedrale_linux", "arbre", 15, 8, 2.4),
        ("batiment_salon", "banc", 11, 17, 2.35), ("batiment_salon", "jardiniere", 4, 16, 2.4),
        ("batiment_salon", "banc", 7, 31, 2.35), ("batiment_salon", "arbuste", 32, 31, 1.7),
        ("batiment_salon", "jardiniere", 40, 42, 2.45), ("batiment_salon", "banc", 55, 42, 2.35),
        ("cathedrale_wingoxa", "terminal", 84, 16, 1.5), ("cathedrale_wingoxa", "ventilation", 91, 16, 2),
        ("cathedrale_wingoxa", "pupitre", 90, 29, 1.4), ("cathedrale_wingoxa", "reverbere", 88, 31, 1.6),
        ("cathedrale_linux", "lanterne_ambre", 45, 34, 1.35), ("cathedrale_wingoxa", "reverbere", 51, 34, 1.6),
    ]
    next_id = max(obj["id"] for obj in objects) + 1
    for sheet, tag, x, y, size in extra:
        objects.append(dict(id=next_id, name=tag, type="decor", gid=decor_ids[sheet][tag],
                            x=x * SIZE, y=y * SIZE, width=round(size * SIZE), height=round(size * SIZE),
                            rotation=0, visible=True, properties=[
                                dict(name="sheet", type="string", value=sheet),
                                dict(name="tag", type="string", value=tag),
                            ]))
        next_id += 1

    source.update(width=W, height=H, nextlayerid=6, nextobjectid=next_id)
    source["tilesets"][0]["source"] = "monde-exterieur.tsj"
    for ref in source["tilesets"][1:]:
        ref["firstgid"] += 128
    source["layers"] = [dimensions("ground", floor), dimensions("ground_detail", detail_layer),
                        dimensions("walls", walls), dimensions("collision", collision, False),
                        dict(name="objects", type="objectgroup", objects=objects, draworder="topdown")]
    for i, layer in enumerate(source["layers"], 1):
        layer["id"] = i
    return source


def atlas_of(tiles):
    atlas = Image.new("RGBA", (COLS * SIZE, len(tiles) // COLS * SIZE))
    for i, im in enumerate(tiles):
        atlas.paste(im, (i % COLS * SIZE, i // COLS * SIZE))
    return atlas


def write_tiles(name, tiles, marked=False):
    image = atlas_of(tiles)
    image.save(OUT / (name + ".png"), optimize=True)
    metadata = dict(image=name + ".png", columns=COLS, tilewidth=SIZE, tileheight=SIZE,
                    imagewidth=image.width, imageheight=image.height, margin=0, spacing=0,
                    name=name, type="tileset", tilecount=len(tiles))
    if marked:
        metadata["tiles"] = [dict(id=3, properties=[dict(name="collides", type="bool", value=True)])]
    write_json(OUT / (name + ".tsj"), metadata)


def render(room, tiles):
    image = Image.new("RGBA", (W * SIZE, H * SIZE), "#242535")
    for layer in room["layers"][:3]:
        for i, number in enumerate(layer["data"]):
            if number:
                image.alpha_composite(tiles[number - 1], (i % W * SIZE, i // W * SIZE))
    sprite_preview(image, room)
    image.convert("RGB").resize((W * 16, H * 16), Image.Resampling.NEAREST).save(
        ROOT / "docs/images/monde-exterieur.png", optimize=True)


def sprite_preview(image, room):
    tile_sets = []
    for ref in room["tilesets"][1:]:
        tsj = json.loads((OUT / ref["source"]).read_text())
        with Image.open(OUT / tsj["image"]) as atlas:
            tile_sets.append((ref["firstgid"], atlas.convert("RGBA")))
    objects = [obj for obj in room["layers"][-1]["objects"] if "gid" in obj]
    for obj in sorted(objects, key=lambda o: o["y"]):
        first, atlas = next(item for item in reversed(tile_sets) if item[0] <= obj["gid"])
        row, col = divmod(obj["gid"] - first, 6)
        frame = atlas.crop((col*128, row*128, (col+1)*128, (row+1)*128))
        size = obj["width"]
        image.alpha_composite(frame.resize((size, size), Image.Resampling.NEAREST),
                              (round(obj["x"] - size / 2), round(obj["y"] - size)))


def main():
    pieces = outdoor_tiles()
    assert len(pieces) == 128
    with Image.open(OUT / "exterieur-32.png") as original:
        atlas = original.convert("RGBA")
        tiles = [atlas.crop((x, y, x + SIZE, y + SIZE))
                 for y in range(0, 256, SIZE) for x in range(0, 256, SIZE)] + pieces
    write_tiles("monde-tuiles-32", pieces)
    write_tiles("monde-exterieur", tiles, marked=True)
    room = compose(json.loads((OUT / "parvis.tmj").read_text()))
    write_json(OUT / "monde-exterieur.tmj", room)
    render(room, tiles)


if __name__ == "__main__":
    main()
