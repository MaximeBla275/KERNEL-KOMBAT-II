#!/usr/bin/env python3
# Nora — 12e avatar de salon (planches 17/12 dans planches-violettes/2026-12-17/joueurs/).
# Même pipeline que make_player_avatars_17dec.py.
import json, os, unicodedata
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-17", "joueurs")
OUT = os.path.join(REPO, "public", "assets", "sprites")
CAPTURES = r"C:\Users\azoth\captures\joueurs17"
os.makedirs(CAPTURES, exist_ok=True)


def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    return "".join(c for c in s if c.isalnum() or c in " -_")


def find(wanted):
    disk = {norm(f): f for f in os.listdir(SRC)}
    real = disk[norm(wanted)]
    return os.path.join(SRC, real)


def cell(im, cols, rows, c, r):
    cw, ch = im.size[0] // cols, im.size[1] // rows
    return im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))


def paste_anchored(sheet, img, frame_i, cols, fw, fh):
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    assert img.width <= fw and img.height <= fh, (frame_i, img.size, fw, fh)
    ox = (frame_i % cols) * fw + (fw - img.width) // 2
    oy = (frame_i // cols) * fh + (fh - img.height)
    sheet.paste(img, (ox, oy), img)


def publish(name, fw, fh, cols, rows, cells, tags, meta):
    sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
    for i, img in enumerate(cells):
        paste_anchored(sheet, img, i, cols, fw, fh)
    frames = [{"i": i, "x": (i % cols) * fw, "y": (i // cols) * fh, "w": fw, "h": fh}
              for i in range(cols * rows)]
    man = {"name": name, "image": "sheet.png", "frameW": fw, "frameH": fh,
           "cols": cols, "rows": rows, "frames": frames, "tags": tags}
    d = os.path.join(OUT, name)
    os.makedirs(d, exist_ok=True)
    sheet.save(os.path.join(d, "sheet.png"))
    json.dump(man, open(os.path.join(d, name + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(meta, open(os.path.join(d, name + ".meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    for bgname, rgb in (("clair", (240, 240, 244)), ("sombre", (24, 24, 32))):
        bg = Image.new("RGBA", sheet.size, rgb + (255,))
        bg.alpha_composite(sheet)
        im = bg.convert("RGB")
        sc = min(1.0, 1400 / im.width)
        if sc < 1.0:
            im = im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS)
        im.save(os.path.join(CAPTURES, f"exp_{name}_{bgname}.jpg"), quality=88)
    print("OK", name, f"{cols}x{rows} @{fw}x{fh}")


WORLD_TAGS = {
    "down": {"from": 0, "to": 5}, "up": {"from": 6, "to": 11},
    "left": {"from": 12, "to": 17}, "right": {"from": 18, "to": 23},
    "sit_left": {"from": 24, "to": 24}, "sit_right": {"from": 25, "to": 25},
    "arcade_left": {"from": 26, "to": 31}, "arcade_right": {"from": 32, "to": 37},
}

marche = Image.open(find("Nora en marche, sprite 16 bits.png")).convert("RGBA")   # 6x4 @256
assise = Image.open(find("Planche de sprites 16-bit de Nora-2.png")).convert("RGBA")  # 6x2 @256x512
arcade = Image.open(find("Nora, joueuse d’arcade en pixel art.png")).convert("RGBA")  # 6x2 @256x512
fiche = Image.open(find("Nora, planche de sprites pixel art.png")).convert("RGBA")   # 4x2 @384x512
assert marche.size == assise.size == arcade.size == fiche.size == (1536, 1024)


def half(im):
    return im.resize((im.width // 2, im.height // 2), Image.LANCZOS)


SIT_COL = 3
cells = []
for r in range(4):
    for c in range(6):
        cells.append(cell(marche, 6, 4, c, r))
cells.append(half(cell(assise, 6, 2, SIT_COL, 0)))
cells.append(half(cell(assise, 6, 2, SIT_COL, 1)))
for c in range(6):
    cells.append(half(cell(arcade, 6, 2, c, 0)))
for c in range(6):
    cells.append(half(cell(arcade, 6, 2, c, 1)))
cells += [Image.new("RGBA", (8, 8), (0, 0, 0, 0))] * 4
publish("player_nora", 256, 352, 6, 7, cells, WORLD_TAGS,
        {"perso": "nora", "note": "planches 17/12 RGBA transparentes, assis/arcade 6x2 @256x512 réduites 1/2"})

pcells = [cell(fiche, 4, 2, c, r) for r in range(2) for c in range(4)]
ptags = {"down": {"from": 0, "to": 0}, "up": {"from": 1, "to": 1},
         "left": {"from": 2, "to": 2}, "right": {"from": 3, "to": 3},
         "portrait": {"from": 4, "to": 7}}
publish("player_nora_portrait", 384, 512, 4, 2, pcells, ptags, {"perso": "nora"})
print("terminé.")
