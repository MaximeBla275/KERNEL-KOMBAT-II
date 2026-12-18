#!/usr/bin/env python3
"""Découpe les 48 cases de la planche validée, en préservant l'alpha."""
from hashlib import sha256
from pathlib import Path
from sys import argv
from PIL import Image

source = Path(argv[1])
assert sha256(source.read_bytes()).hexdigest() == "edcee6375cd8f1f5d8036c7c354f109bb3d46b85c7f75af7c9d502839fd20286"
original = Image.open(source).convert("RGBA")
width, height = original.size
atlas = Image.new("RGBA", (8 * 64, 6 * 64))
for y in range(6):
    for x in range(8):
        tile = original.crop((round(width*x/8), round(height*y/6), round(width*(x+1)/8), round(height*(y+1)/6)))
        tile.putalpha(tile.getchannel("A").point(lambda a: a if a >= 24 else 0))
        box = tile.getchannel("A").getbbox()
        assert box and 0 < box[0] < box[2] < tile.width and 0 < box[1] < box[3] < tile.height, (x, y, box)
        tile = tile.crop(box)
        tile.thumbnail((58, 58), Image.Resampling.LANCZOS)
        atlas.paste(tile, (64*x+(64-tile.width)//2, 64*y+(64-tile.height)//2))
atlas.save(Path(__file__).resolve().parents[1] / "public/assets/sprites/root-cafe-food.png", optimize=True)
