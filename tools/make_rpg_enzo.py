#!/usr/bin/env python3
"""Cut the audited, already transparent Enzo artwork for the RPG only."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image

SOURCES = {
    "idle": "f2a9940572a6d8a32707733407aefbd679931ff57ac83527cc75880d81ef4b3e",
    "walk": "2267f29d7e7141c6e495dfd63e7ec09ddca82bcb08895582a78cbf82ccc9b3e1",
}
DIRS = ("down", "up", "left", "right")
NAME = "rpg_enzo"
FRAME = 80
FOOT = 76


def open_source(path, role):
    if hashlib.sha256(path.read_bytes()).hexdigest() != SOURCES[role]:
        raise ValueError(f"{role}: ce n’est pas la planche validée de la bibliothèque V2")
    im = Image.open(path)
    if im.mode != "RGBA" or im.size != (1536, 1024) or im.getchannel("A").getextrema() != (0, 255):
        raise ValueError(f"{role}: PNG 1536×1024 avec transparence requis")
    return im


def frame(im, x, y, col, row):
    slot = im.crop((x[col], y[row], x[col + 1], y[row + 1]))
    a = slot.getchannel("A")
    bounds = a.point(lambda v: 255 if v >= 100 else 0).getbbox()
    if not bounds or not (170 < bounds[3] - bounds[1] < 250):
        raise ValueError(f"Pose mal cadrée ou vide : {col}/{row}")
    # L'alpha du dessin est conservé. La colonne Y n'est pas une grille uniforme
    # sur la marche : la première rangée dépasse y=256 de deux pixels.
    sprite = slot.crop(bounds)
    size = tuple(round(v * 0.31) for v in sprite.size)
    sprite = sprite.resize(size, Image.Resampling.NEAREST)
    result = Image.new("RGBA", (FRAME, FRAME))
    result.alpha_composite(sprite, ((FRAME - sprite.width) // 2, FOOT - sprite.height))
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--idle", required=True, type=Path)
    parser.add_argument("--walk", required=True, type=Path)
    parser.add_argument("--out", type=Path, default=Path("public/assets/sprites/rpg_enzo"))
    args = parser.parse_args()
    idle = open_source(args.idle, "idle")
    walk = open_source(args.walk, "walk")
    out = Image.new("RGBA", (FRAME * 5, FRAME * 4))
    tags, frames = {}, []
    for row, direction in enumerate(DIRS):
        still = frame(idle, [0, 384, 768, 1152, 1536], [0, 260, 515, 772, 1024], 0, row)
        steps = [frame(walk, [0, 310, 550, 795, 1030, 1270, 1536], [0, 269, 520, 765, 1024], col, row) for col in range(1, 5)]
        for col, sprite in enumerate([still, *steps]):
            x, y = col * FRAME, row * FRAME
            i = row * 5 + col
            out.alpha_composite(sprite, (x, y))
            frames.append(dict(i=i, x=x, y=y, w=FRAME, h=FRAME))
        tags["idle_" + direction] = {"from": row * 5, "to": row * 5}
        tags[direction] = {"from": row * 5 + 1, "to": row * 5 + 4}
    args.out.mkdir(parents=True, exist_ok=True)
    out.save(args.out / "sheet.png", optimize=True)
    manifest = dict(name=NAME, image="sheet.png", frameW=FRAME, frameH=FRAME, cols=5, rows=4, frames=frames, tags=tags)
    (args.out / (NAME + ".json")).write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
