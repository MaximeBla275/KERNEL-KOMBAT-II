#!/usr/bin/env python3
"""Découpe déterministe des deux planches Root Café (originaux conservés hors public)."""
import hashlib
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / 'assets-src/planches-violettes/2026-12-17/root-cafe'
OUT = ROOT / 'public/assets/sprites/root_cafe'
NAME = 'root_cafe'
SIZE = 256
COLS = 3
PROPS = [
    ('comptoir', 'cafe', (20, 45, 326, 270), 5),
    ('machine_cafe', 'cafe', (580, 40, 825, 275), 3),
    ('vitrine', 'cafe', (850, 50, 1075, 277), 3),
    ('arcade_double', 'duel', (30, 70, 286, 260), 5),
    ('canape', 'cafe', (1220, 320, 1520, 530), 4),
    ('plante', 'cafe', (1300, 545, 1500, 738), 2),
]


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    src = {key: Image.open(INPUT / f'{key}.png').convert('RGBA') for key in ('cafe', 'duel')}
    assert all(im.size == (1536, 1024) for im in src.values())
    atlas = Image.new('RGBA', (COLS * SIZE, 2 * SIZE))
    frames, tags, emprises = [], {}, {}
    for i, (tag, key, box, width) in enumerate(PROPS):
        tile = src[key].crop(box)
        pix = tile.load()
        for y in range(tile.height):
            for x in range(tile.width):
                r, g, b, a = pix[x, y]
                if r > 165 and b > 165 and g < 95 and min(r, b) - g > 120:
                    pix[x, y] = (0, 0, 0, 0)
        tile = tile.crop(tile.getchannel('A').getbbox())
        tile.thumbnail((244, 244), Image.Resampling.NEAREST)
        x, y = (i % COLS) * SIZE, (i // COLS) * SIZE
        atlas.paste(tile, (x + (SIZE - tile.width) // 2, y + SIZE - tile.height))
        frames.append(dict(i=i, x=x, y=y, w=SIZE, h=SIZE))
        tags[tag] = dict(from_=i, to=i)
        tags[tag]['from'] = tags[tag].pop('from_')
        emprises[tag] = dict(tuiles=[width, width], z='y-sort')
    atlas.save(OUT / 'sheet.png')
    write_json(OUT / f'{NAME}.json', dict(name=NAME, image='sheet.png', frameW=SIZE, frameH=SIZE,
                                          cols=COLS, rows=2, frames=frames, tags=tags))
    write_json(OUT / f'{NAME}.emprise.json', dict(items=emprises))
    write_json(INPUT / 'EXTRACTION.json', {
        'sources': {k+'.png': hashlib.sha256((INPUT / (k+'.png')).read_bytes()).hexdigest() for k in src},
        'export': 'public/assets/sprites/root_cafe',
        'recadrages': {tag: dict(source=key+'.png', pixels=box) for tag,key,box,_ in PROPS},
    })


if __name__ == '__main__':
    main()
