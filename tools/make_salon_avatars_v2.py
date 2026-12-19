#!/usr/bin/env python3
"""Réintègre les corps entiers, à l'échelle du salon, depuis la bibliothèque V2."""
import argparse
import hashlib
import json
from pathlib import Path
from statistics import median

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SPRITES = ROOT / "public/assets/sprites"
SOURCES = json.loads(Path(__file__).with_name("salon_avatar_sources.json").read_text())
WIDTH, HEIGHT, COLS, ROWS = 96, 104, 6, 6
DIRS = ("down", "up", "left", "right")


def open_sheet(name):
    directory = SPRITES / name
    manifest = json.loads((directory / f"{name}.json").read_text())
    return Image.open(directory / manifest["image"]).convert("RGBA"), manifest


def trim(im):
    box = im.getchannel("A").point(lambda v: 255 if v >= 100 else 0).getbbox()
    if not box:
        raise ValueError("Pose vide")
    return im.crop(box)


def read_frame(im, manifest, i):
    frame = manifest["frames"][i]
    x, y = frame["x"], frame["y"]
    return trim(im.crop((x, y, x + frame["w"], y + frame["h"])))


def scale_sprite(im, factor):
    return im.resize((round(im.width * factor), round(im.height * factor)), Image.Resampling.NEAREST)


def poses_from_source(source_dir, id):
    specs = SOURCES[id]
    for mode in ("sit", "arcade"):
        s = specs[mode]
        p = source_dir / s["file"]
        if hashlib.sha256(p.read_bytes()).hexdigest() != s["sha256"]:
            raise ValueError(f"{p.name} : empreinte V2 inconnue")
        im = Image.open(p)
        if im.mode != "RGBA" or list(im.size) != s["size"]:
            raise ValueError(f"{p.name} : format inattendu")
        yield [[trim(im.crop(box)) for box in row] for row in s["boxes"]]


def build(id, source_dir):
    generic = id == "arcade"
    model = "yann_loic" if generic else id
    name = "salon_arcade" if generic else f"player_{id}"
    poses, tags = [], {}

    def add(tag, frames):
        start = len(poses)
        poses.extend(frames)
        tags[tag] = {"from": start, "to": len(poses) - 1}

    im, m = open_sheet("player_arcade" if generic else f"rpg_{id}")
    for direction in DIRS:
        t = m["tags"][direction]
        idle_id = m["tags"].get(f"idle_{direction}", t)["from"]
        if generic:
            frames = [read_frame(im, m, i) for i in [idle_id, *range(t["from"] + 1, t["from"] + 5)]]
            poses_scaled = [scale_sprite(s, 68 / frames[0].height) for s in frames]
        else:
            poses_scaled = [read_frame(im, m, i) for i in [idle_id, *range(t["from"], t["to"] + 1)]]
        add(f"idle_{direction}", poses_scaled[:1])
        add(direction, poses_scaled[1:])

    seats, arcade = poses_from_source(source_dir, model)
    sit_specs = SOURCES[model]["sit"]
    for row, face in enumerate(("left", "right")):
        seated = seats[row][0]
        factor = 68 / sit_specs["standing"][row]
        seated = scale_sprite(seated, factor)
        if not 44 <= seated.height <= 64:
            raise ValueError(f"{id}: l'assise {face} n'est pas à son échelle ({seated.height})")
        add(f"sit_{face}", [seated])
    for row, face in enumerate(("left", "right")):
        seated = poses[tags[f"sit_{face}"]["from"]]
        factor = (seated.height + 5) / median(s.height for s in arcade[row])
        add(f"arcade_{face}", [scale_sprite(s, factor) for s in arcade[row]])

    assert len(poses) == 34
    atlas = Image.new("RGBA", (WIDTH * COLS, HEIGHT * ROWS))
    frames = []
    for i in range(COLS * ROWS):
        x, y = (i % COLS) * WIDTH, (i // COLS) * HEIGHT
        frames.append(dict(i=i, x=x, y=y, w=WIDTH, h=HEIGHT))
        if i >= len(poses):
            continue
        pose = poses[i]
        if pose.width > WIDTH or pose.height > HEIGHT:
            raise ValueError(f"{id}: pose {i} hors case")
        atlas.alpha_composite(pose, (x + (WIDTH - pose.width) // 2, y + HEIGHT - pose.height))
    out = SPRITES / name
    out.mkdir(exist_ok=True)
    atlas.save(out / "sheet.png", optimize=True)
    manifest = dict(name=name, image="sheet.png", frameW=WIDTH, frameH=HEIGHT, cols=COLS, rows=ROWS, frames=frames, tags=tags)
    (out / f"{name}.json").write_text(json.dumps(manifest, indent=2) + "\n")
    meta = dict(perso=id, sources={
        "marche_et_repos": "player_arcade (atlas historique)" if generic else f"rpg_{id} (bibliothèque V2)",
        "assise": sit_specs["file"],
        "arcade": SOURCES[model]["arcade"]["file"],
    }, note="Échelle uniforme, pieds au bas de la case ; assise fixe, mobilier dessiné à part.")
    (out / f"{name}.meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, required=True)
    parser.add_argument("--personnage", choices=[*SOURCES, "arcade"])
    args = parser.parse_args()
    for id in ([args.personnage] if args.personnage else [*SOURCES, "arcade"]):
        build(id, args.sources)
