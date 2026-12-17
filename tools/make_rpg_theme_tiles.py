"""Planche opaque 48×32 de tuiles 32 px par thème, au format Tiled."""
from pathlib import Path
from random import Random

from PIL import Image, ImageDraw

from make_campus_exterior import ROOT, SIZE, write_json

OUT = ROOT / "assets-src/planches-violettes/2026-12-17/maps"
COLS, ROWS = 48, 32
THEMES = {
    "parc": (
        "#3f584c", "#2a3841", "#66766e", "#aaa2b4", "#304f66", "#7bb5c0", "#dfa768",
        ("gazon", "allee", "eau", "massif", "bordure", "cloture"),
    ),
    "batiment-central": (
        "#443a60", "#252236", "#845363", "#bc8e8f", "#397d8d", "#8af1dd", "#f0ac62",
        ("moquette", "mur", "estrade", "gradins", "neon", "enseigne-arena"),
    ),
    "temple-linux": (
        "#53485e", "#292339", "#655b71", "#9d8b91", "#367e69", "#7cce93", "#e7b576",
        ("dalle", "mur", "colonne", "vitrail", "embleme", "seuil"),
    ),
    "temple-windows": (
        "#7e819d", "#34374f", "#69748b", "#bac6d8", "#386da9", "#8fdff4", "#d9c090",
        ("dalle", "mur", "colonne", "vitrail", "embleme", "seuil"),
    ),
    "cathedrale-linux-interieur": (
        "#51455b", "#2c263d", "#6f576a", "#a58b99", "#437a69", "#64c498", "#eabc79",
        ("nef", "pierre", "pilier", "rosace", "orgue", "autel"),
    ),
    "cathedrale-windows-interieur": (
        "#697895", "#292d49", "#647592", "#aebcd6", "#366da5", "#9ce9f8", "#e6ce93",
        ("nef", "pierre", "pilier", "rosace", "orgue", "autel"),
    ),
}
BLOCKED = {"eau", "massif", "cloture", "mur", "pierre", "gradins", "colonne", "pilier", "vitrail", "rosace", "orgue", "autel"}


def shift(color, delta):
    return tuple(min(255, max(0, int(color[i:i+2], 16) + delta)) for i in (1, 3, 5))


def slab(draw, edge, light, motif):
    step = (8, 16, 32, 16, 16, 8, 32, 16)[motif]
    for y in range(0, 32, step):
        draw.line((0, y, 31, y), edge)
        offset = step // 2 if motif % 2 and y % (step * 2) else 0
        for x in range(offset, 32, step):
            draw.line((x, y, x, min(y + step - 1, 31)), edge)
        draw.line((1, y + 1, 31, y + 1), light)
    if motif in (4, 7):
        draw.polygon(((16, 11), (20, 16), (16, 21), (12, 16)), outline=light)


def ornament(draw, shade, light, motif):
    if motif & 1:
        draw.ellipse((6, 6, 25, 25), outline=light, width=2)
    draw.polygon(((15, 5), (26, 15), (16, 26), (5, 16)), fill=shade, outline=light)
    draw.line((9, 15, 22, 15), light, width=2)
    draw.line((15, 9, 15, 22), light, width=2)


def make_tile(name, motif, row, theme_palette):
    base, dark, stone, trim, glass, neon, warm = theme_palette
    delta = (row % 8 - 3) * 2 + (row // 8 - 1) * 4
    rng = Random(row * 998 + motif * 43)
    hue = glass if name == "eau" else stone if name in BLOCKED - {"eau"} else base
    paper = Image.new("RGB", (SIZE, SIZE), shift(hue, delta))
    draw = ImageDraw.Draw(paper)
    for _ in range(30):
        x, y = rng.randrange(2, 29), rng.randrange(2, 29)
        draw.line((x, y, x + rng.randrange(1, 4), y), shift(hue, delta + rng.choice((-8, -4, 4, 8))))

    if name in {"gazon", "massif"}:
        for i in range(2 + motif):
            x, y = rng.randrange(5, 27), rng.randrange(4, 28)
            plant = trim if name == "massif" and i % 3 == 0 else shift("#75916f", delta)
            draw.line((x - 1, y + 1, x + 1, y - 2), plant)
            if name == "massif":
                draw.ellipse((x-1, y-2, x+1, y), fill=(warm if motif & 1 else neon))
        if name == "massif" and motif >= 4:
            draw.rectangle((14, 14, 17, 26), "#745552")
            draw.line((15, 19, 15, 25), "#ad8762")
            for x, y in ((9, 12), (13, 9), (19, 12), (17, 15)):
                draw.ellipse((x-5, y-5, x+5, y+5), fill=shift("#4e7559", delta))
                draw.line((x-2, y-3, x+2, y-4), shift("#86a674", delta))
    elif name == "eau":
        for i in range(4):
            x = (7 + i * 7 + motif * 3) % 25
            y = (4 + i * 8 + row) % 29
            draw.line((x, y, x+5, y), shift(neon, -40 - 4 * (i % 3)))
    elif name in {"allee", "dalle", "nef", "moquette", "mur", "pierre"}:
        slab(draw, dark if name in BLOCKED else shift(base, -15), shift(stone, 10), motif)
        if name == "moquette" and motif % 2 == 0:
            ornament(draw, stone, warm if row & 1 else trim, motif)
    elif name in {"bordure", "cloture", "estrade", "gradins", "seuil"}:
        steps = 2 if name in ("bordure", "seuil", "cloture") else 3
        for i in range(steps):
            y = 11 + i * 5
            draw.rectangle((0, y, 31, y + 4), stone)
            draw.line((0, y, 31, y), trim)
            draw.line((0, y+4, 31, y+4), dark)
        if motif in (1, 2, 4, 7):
            x = 5 if motif in (1, 4) else 25
            draw.rectangle((x, 7, x+3, 24), dark)
            draw.point((x+1, 10), warm)
        if motif in (2, 3, 6, 7):
            paper = paper.transpose(Image.Transpose.ROTATE_270)
    elif name in {"colonne", "pilier"}:
        span = 15 if motif & 1 else 11
        left = (32 - span) // 2
        draw.rectangle((left - 3, 0, left + span + 3, 31), dark)
        draw.rectangle((left, 0, left + span, 31), stone, outline=trim)
        draw.line((left+3, 1, left+3, 30), trim)
        for y in (1 + motif % 4, 27):
            draw.rectangle((left-2, y, left+span+2, y+2), stone, outline=trim)
    elif name in {"vitrail", "rosace", "embleme"}:
        if name == "vitrail":
            draw.polygon(((5, 29),(5, 14),(16, 3),(27, 14),(27, 29)), glass, outline=trim)
            draw.line((16, 8, 16, 27), dark, width=2)
            draw.line((8, 20, 24, 20), neon)
        elif name == "embleme":
            draw.rectangle((4, 5, 27, 26), dark, outline=trim)
            if glass == "#367e69":
                draw.line((8, 10, 15, 15, 8, 20), neon, width=2)
                draw.line((17, 20, 23, 20), neon, width=2)
            else:
                for x, y in ((8, 9), (17, 9), (8, 17), (17, 17)):
                    draw.rectangle((x, y, x + 5, y + 5), neon)
        else:
            ornament(draw, glass, neon if motif % 2 else warm, motif)
    elif name == "orgue":
        draw.rectangle((2, 3, 29, 29), dark, outline=trim)
        for i in range(5):
            x = 5 + i * 5
            y = 5 + abs(i-2) * (1 + motif // 2)
            draw.rectangle((x, y, x + 2, 25), warm if row < 16 else trim)
            draw.point((x + 1, y + 2), dark)
        draw.line((2, 27, 29, 27), stone, width=2)
    elif name == "autel":
        draw.rectangle((4, 8, 27, 25), dark)
        draw.rectangle((5, 8, 26, 12), trim)
        draw.rectangle((8, 13, 23, 24), stone)
        draw.line((12, 20, 19, 20), neon if motif & 1 else warm)
    elif name == "neon":
        draw.rectangle((2, 10, 29, 21), dark, outline=stone)
        draw.line((4, 13, 27, 13), shift(neon, -30 + motif * 4), width=3)
        draw.line((4 + motif * 2, 17, 26, 17), warm)
    elif name == "enseigne-arena":
        draw.rectangle((1, 7, 30, 25), dark, outline=warm)
        letters = {
            "A": ("01110","11011","11011","11111","11011","11011","11011"),
            "R": ("11110","11011","11011","11110","11100","11010","11011"),
            "E": ("11111","11000","11000","11110","11000","11000","11111"),
            "N": ("11001","11101","11101","11011","11011","11001","11001"),
        }
        for i, char in enumerate("ARENA"):
            for y, line in enumerate(letters[char], 13):
                for x, bit in enumerate(line, 2 + i * 6):
                    if bit == "1":
                        draw.point((x,y), neon if (i + motif) % 3 == 0 else warm)
    return paper


def main():
    for name, theme in THEMES.items():
        palette, families = theme[:-1], theme[-1]
        folder = OUT / name
        folder.mkdir(parents=True, exist_ok=True)
        atlas = Image.new("RGB", (COLS * SIZE, ROWS * SIZE))
        metadata = []
        for row in range(ROWS):
            for col in range(COLS):
                group, motif = divmod(col, 8)
                family = families[group]
                atlas.paste(make_tile(family, motif, row, palette), (col * SIZE, row * SIZE))
                if family in BLOCKED or family in ("eau", "neon") and motif == 0:
                    item = dict(id=row * COLS + col)
                    if family in BLOCKED:
                        item["properties"] = [dict(name="collides", type="bool", value=True)]
                    if family in ("eau", "neon") and motif == 0:
                        item["animation"] = [dict(tileid=row*COLS + col + i, duration=140) for i in range(8)]
                    metadata.append(item)
        file = f"{name}-tuiles.png"
        atlas.save(folder / file, optimize=True)
        write_json(folder / f"{name}-tuiles.tsj", dict(
            name=name, type="tileset", tilewidth=SIZE, tileheight=SIZE, columns=COLS,
            tilecount=COLS*ROWS, image=file, imagewidth=atlas.width, imageheight=atlas.height,
            spacing=0, margin=0, tiles=metadata,
        ))


if __name__ == "__main__":
    main()
