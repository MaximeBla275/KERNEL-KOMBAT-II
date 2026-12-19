#!/usr/bin/env python3
"""Réunit les poses de carte validées ; les atlas de combat restent intacts."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SPRITES = ROOT / "public/assets/sprites"
SOURCES = ROOT / "assets-src/recup"
FRAME = 80
FOOT = 76
NAMES = ("stallman", "redhat", "arch", "debian", "ballmer", "explorer", "gates")

# Deux planches RPG à personnages entiers : leurs anciens atlas monde ouvrent sur un buste.
VIOLET = {
    "redhat": ("2026-12-15_Héros au fedora rouge _ sprites RPG-14.png", 6, 6),
    "arch": ("2026-12-15_Planche de sprites du ninja cybernétique-14.png", 6, 4),
}


def source_pose(name):
    if name in VIOLET:
        filename, cols, rows = VIOLET[name]
        im = Image.open(SOURCES / filename).convert("RGBA")
        im = im.crop((0, 0, im.width // cols, im.height // rows))
        # Ne traiter que le fond magenta depuis les bords. Garder les couleurs du sujet.
        pixels = im.load()
        background = Image.new("L", im.size)
        mask = background.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, _ = pixels[x, y]
                if r > 165 and b > 165 and g < 95 and abs(r - b) < 70:
                    mask[x, y] = 128
        for x, y in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)):
            if mask[x, y] == 128:
                ImageDraw.floodfill(background, (x, y), 255)
        im.putalpha(background.point(lambda v: 0 if v == 255 else 255))
    else:
        directory = SPRITES / (name + "_world")
        manifest = json.loads((directory / (name + "_world.json")).read_text())
        frame_id = manifest["tags"]["down"]["from"]
        frame = manifest["frames"][frame_id]
        x, y, w, h = (frame[k] for k in ("x", "y", "w", "h"))
        im = Image.open(directory / manifest["image"]).convert("RGBA").crop((x, y, x + w, y + h))
    bounds = im.getchannel("A").point(lambda v: 255 if v >= 100 else 0).getbbox()
    if not bounds or bounds == (0, 0, *im.size):
        raise ValueError(f"{name} : pose vide ou fond non retiré")
    return im.crop(bounds)


def main():
    name = "rpg_rencontres"
    image = Image.new("RGBA", (FRAME * len(NAMES), FRAME))
    tags, frames = {}, []
    for i, fighter in enumerate(NAMES):
        x, y = i * FRAME, 0
        pose = source_pose(fighter)
        scale = min(68 / pose.height, 70 / pose.width)
        pose = pose.resize((round(pose.width * scale), round(pose.height * scale)), Image.Resampling.NEAREST)
        image.alpha_composite(pose, (x + (FRAME - pose.width) // 2, y + FOOT - pose.height))
        frames.append(dict(i=i, x=x, y=y, w=FRAME, h=FRAME))
        tags[fighter] = {"from": i, "to": i}
    out = SPRITES / name
    out.mkdir(exist_ok=True)
    image.save(out / "sheet.png", optimize=True)
    manifest = dict(name=name, image="sheet.png", frameW=FRAME, frameH=FRAME, cols=len(NAMES), rows=1, frames=frames, tags=tags)
    (out / (name + ".json")).write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
