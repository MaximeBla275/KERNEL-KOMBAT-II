#!/usr/bin/env python3
"""Exporte les 30 poses transparentes de la planche existante des monstres."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SPRITES = ROOT / "public/assets/sprites"
SOURCE = SPRITES / "mechants_route"
OUT = SPRITES / "rpg_creatures"
FAMILIES = ("buffer_overflow", "rootkit_stealth", "fork_bomb", "boss_botnet", "malware_spyware", "cron_demon")
SUFFIXES = ("", "_guard", "_jab", "_attack", "_hit")
FRAME, FOOT = 128, 120


def main():
    m = json.loads((SOURCE / "mechants_route.json").read_text())
    source = Image.open(SOURCE / m["image"])
    if source.mode != "RGBA":
        raise ValueError("La planche source doit être transparente (RGBA).")
    sheet = Image.new("RGBA", (len(SUFFIXES) * FRAME, len(FAMILIES) * FRAME))
    tags, frames = {}, []
    for row, family in enumerate(FAMILIES):
        poses = []
        for col in range(len(SUFFIXES)):
            tag = m["tags"][f"{family}_{col + 1}"]
            f = m["frames"][tag["from"]]
            x,y,w,h = (f[k] for k in ("x", "y", "w", "h"))
            # Deux scories de texte isolées à gauche des premières poses (hors silhouette).
            gutter = {"rootkit_stealth": 80, "fork_bomb": 64}.get(family, 0) if col == 0 else 0
            sprite = source.crop((x+gutter, y, x+w, y+h))
            bounds = sprite.getchannel("A").point(lambda a: 255 if a >= 80 else 0).getbbox()
            if not bounds or bounds == (0, 0, *sprite.size):
                raise ValueError(f"{family}, pose {col + 1} : image vide ou pas détourée")
            poses.append(sprite.crop(bounds))
        scale = min(120 / max(s.width for s in poses), 112 / max(s.height for s in poses))
        for col, sprite in enumerate(poses):
            sprite = sprite.resize((round(sprite.width * scale), round(sprite.height * scale)), Image.Resampling.NEAREST)
            x, y = col * FRAME, row * FRAME
            i = row * len(SUFFIXES) + col
            sheet.alpha_composite(sprite, (x + (FRAME - sprite.width) // 2, y + FOOT - sprite.height))
            frames.append(dict(i=i, x=x, y=y, w=FRAME, h=FRAME))
            tags[family + SUFFIXES[col]] = {"from": i, "to": i}
    OUT.mkdir(exist_ok=True)
    sheet.save(OUT / "sheet.png", optimize=True)
    (OUT / "rpg_creatures.json").write_text(json.dumps(dict(name="rpg_creatures", image="sheet.png", frameW=FRAME, frameH=FRAME, cols=len(SUFFIXES), rows=len(FAMILIES), frames=frames, tags=tags), indent=2) + "\n")


if __name__ == "__main__":
    main()
