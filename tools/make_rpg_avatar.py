#!/usr/bin/env python3
"""Cut the audited, already transparent artwork for the RPG only."""
import argparse
from collections import deque
import hashlib
import json
from pathlib import Path
from PIL import Image

SOURCES = {
    "enzo": {
        "idle": "f2a9940572a6d8a32707733407aefbd679931ff57ac83527cc75880d81ef4b3e",
        "walk": "2267f29d7e7141c6e495dfd63e7ec09ddca82bcb08895582a78cbf82ccc9b3e1",
    },
    "nino": {
        "idle": "8d07a7457be6675a989d23c62c4f31c13dc5d78d223cc7c6fa4aff31ade1c154",
        "walk": "82490b2618b891ce08a56b3e2c648b93f814d9839aefe4968f151574dd29c6d2",
    },
}
LIBRARY_POSES = json.loads(Path(__file__).with_name("rpg_avatar_sources.json").read_text(encoding="utf-8"))
DIRS = ("down", "up", "left", "right")
FRAME = 80
FOOT = 76


def open_source(path, character, role):
    source = LIBRARY_POSES.get(character, {}).get(role)
    expected_hash = source["sha256"] if source else SOURCES[character][role]
    if hashlib.sha256(path.read_bytes()).hexdigest() != expected_hash:
        raise ValueError(f"{role}: ce n’est pas la planche validée de la bibliothèque V2")
    im = Image.open(path)
    expected_size = tuple(source["size"]) if source else (1536, 1024)
    if im.mode != "RGBA" or im.size != expected_size:
        raise ValueError(f"{role}: PNG RGBA {expected_size} requis")
    low, high = im.getchannel("A").getextrema()
    if low != 0 or high < 240:
        raise ValueError(f"{role}: planche sans transparence exploitable")
    return im


def frame(im, x, y, col, row):
    slot = im.crop((x[col], y[row], x[col + 1], y[row + 1]))
    a = slot.getchannel("A")
    bounds = a.point(lambda v: 255 if v >= 100 else 0).getbbox()
    if not bounds or not (170 < bounds[3] - bounds[1] < 250):
        raise ValueError(f"Pose mal cadrée ou vide : {col}/{row}")
    # L'alpha du dessin est conservé. La colonne Y n'est pas une grille uniforme
    # sur la marche : la première rangée dépasse y=256 de deux pixels.
    return anchor(slot.crop(bounds), 0.31)


def anchor(sprite, scale):
    size = tuple(round(v * scale) for v in sprite.size)
    if min(size) < 1 or size[0] > FRAME or size[1] > FOOT:
        raise ValueError("La pose ne tient pas dans la case RPG")
    sprite = sprite.resize(size, Image.Resampling.NEAREST)
    result = Image.new("RGBA", (FRAME, FRAME))
    result.alpha_composite(sprite, ((FRAME - sprite.width) // 2, FOOT - sprite.height))
    return result


def remove_nino_matte(sprite):
    """Clear magenta remnants reachable from the already transparent edge only."""
    pixels = sprite.load()
    pending = deque((x, y) for y in range(FRAME) for x in range(FRAME) if pixels[x,y][3] == 0)
    visited = set(pending)
    while pending:
        x, y = pending.popleft()
        for nx, ny in ((x - 1,y),(x + 1,y),(x,y - 1),(x,y + 1)):
            if not (0 <= nx < FRAME and 0 <= ny < FRAME) or (nx, ny) in visited:
                continue
            r, g, b, a = pixels[nx,ny]
            if a and r > 140 and b > 125 and b >= r * .8 and g < r * .55:
                pixels[nx,ny] = (0,0,0,0)
                visited.add((nx,ny))
                pending.append((nx,ny))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--character", choices=[*SOURCES, *LIBRARY_POSES], default="enzo")
    parser.add_argument("--idle", required=True, type=Path)
    parser.add_argument("--walk", required=True, type=Path)
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    name = "rpg_" + args.character
    target = args.out or Path("public/assets/sprites") / name
    idle = open_source(args.idle, args.character, "idle")
    walk = open_source(args.walk, args.character, "walk")
    out = Image.new("RGBA", (FRAME * 5, FRAME * 4))
    tags, frames = {}, []
    for row, direction in enumerate(DIRS):
        if args.character in LIBRARY_POSES:
            spec = LIBRARY_POSES[args.character]
            still = anchor(idle.crop(spec["idle"]["poses"][row][0]), spec["idle"]["scale"])
            steps = [anchor(walk.crop(box), spec["walk"]["scale"]) for box in spec["walk"]["poses"][row]]
        else:
            still = frame(idle, [0, 384, 768, 1152, 1536], [0, 260, 515, 772, 1024], 0, row)
            steps = [frame(walk, [0, 310, 550, 795, 1030, 1270, 1536], [0, 269, 520, 765, 1024], col, row) for col in range(1, 5)]
        for col, sprite in enumerate([still, *steps]):
            x, y = col * FRAME, row * FRAME
            i = row * 5 + col
            if args.character == "nino":
                remove_nino_matte(sprite)
            out.alpha_composite(sprite, (x, y))
            frames.append(dict(i=i, x=x, y=y, w=FRAME, h=FRAME))
        tags["idle_" + direction] = {"from": row * 5, "to": row * 5}
        tags[direction] = {"from": row * 5 + 1, "to": row * 5 + 4}
    target.mkdir(parents=True, exist_ok=True)
    out.save(target / "sheet.png", optimize=True)
    manifest = dict(name=name, image="sheet.png", frameW=FRAME, frameH=FRAME, cols=5, rows=4, frames=frames, tags=tags)
    (target / (name + ".json")).write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
