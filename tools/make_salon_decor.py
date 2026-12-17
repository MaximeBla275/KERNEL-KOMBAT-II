"""Exports transparents des décors placés, à partir de l’index de découpe du salon."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets-src/planches-violettes/2026-12-16"
MAPS = ROOT / "public/assets/maps"
SPRITES = ROOT / "public/assets/sprites"
CELL = 96
COLS = 6

# Boîtes visuelles maximales en tuiles de 32 px, ancrées au sol.
EMPRISES = {
    "architecture": {
        "applique_verticale": (1, 1.5),
        "applique_horizontale": (1.5, 1),
        "borne_lumineuse": (1, 1.5),
        "cuivre_horizontal": (2, 1),
        "cuivre_coude": (1.5, 1.5),
    },
    "atelier": {
        "rack_vide": (1.5, 2),
        "panneau_brassage": (1.75, 1.5),
        "coffret_fusibles": (1.25, 1.25),
        "panneau_outils": (2, 1.75),
        "etabli_vide": (3, 1.75),
        "oscilloscope": (1.25, 1),
        "alimentation": (1.25, 1),
        "microscope": (1, 1.25),
        "station_soudure": (1.25, 1),
        "imprimante_3d": (1.75, 2),
        "casier_composants": (1.25, 1),
        "devidoir": (1.5, 1.5),
        "onduleur": (1, 1.5),
    },
    "accessoires": {
        "plaque_direction": (1, 1),
        "meuble_jeux": (2, 1.5),
        "changeur_monnaie": (1.25, 2),
        "vitrine_lots": (2, 2),
        "vitrine_vide": (2, 1.75),
        "socle_trophee": (1.25, 1.75),
        "panier_manettes": (1.25, 1),
        "pouf_rouge": (1.25, 1.25),
        "plante_pot_terre": (1, 1.25),
        "jardiniere_centre": (2, 1),
        "jardiniere_bout_gauche": (1.75, 1),
        "jardiniere_bout_droit": (1.75, 1),
        "liane_murale": (1.25, 1.75),
        "coffret_extincteur": (1, 1.5),
        "poubelle": (1, 1.25),
        "plante_haute": (1.5, 1.75),
    },
}


def cut(image, frame):
    x, y, w, h = (frame[key] for key in ("x", "y", "w", "h"))
    rgb = image.crop((x, y, x + w, y + h)).convert("RGB")
    key = Image.new("RGB", rgb.size, "#ff00ff")
    # Le fond indexé utilise exactement #ff00ff. Les tons violets du dessin sont conservés.
    difference = ImageChops.difference(rgb, key)
    red, green, blue = difference.split()
    mask = ImageChops.lighter(ImageChops.lighter(red, green), blue).point([0] + [255] * 255)
    bbox = mask.getbbox()
    if not bbox:
        raise ValueError(f"Case vide : {frame['tag']}")
    rgb.putalpha(mask)
    sprite = rgb.crop(bbox)
    sprite.thumbnail((CELL - 2, CELL - 2), Image.Resampling.NEAREST)
    return sprite


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")


def placed_tags():
    used = set()
    for name in ("hall", "linux_lab"):
        room = json.loads((MAPS / f"{name}.tmj").read_text())
        for layer in room["layers"]:
            for obj in layer.get("objects", []):
                props = {p["name"]: p["value"] for p in obj["properties"]}
                if obj["type"] == "decor" and props["sheet"].startswith("salon_"):
                    used.add((props["sheet"], props["tag"]))
    return used


def main():
    source_index = json.loads((SOURCE / "salon-decoupe.json").read_text())
    used = placed_tags()
    expected = {(f"salon_{family}", tag) for family, props in EMPRISES.items() for tag in props}
    if used != expected:
        raise ValueError(f"Écart entre décors placés et emprises : {used ^ expected}")
    for sheet in source_index["sheets"]:
        filename = sheet["image"]
        path = SOURCE / filename
        if sha256(path.read_bytes()).hexdigest() != sheet["sha256"]:
            raise ValueError(f"Empreinte de la planche modifiée : {filename}")
        family = path.stem.removeprefix("salon-")
        name, emprises = f"salon_{family}", EMPRISES[family]
        entries = [frame for frame in sheet["frames"] if frame["tag"] in emprises]
        if {frame["tag"] for frame in entries} != set(emprises):
            raise ValueError(f"Tags manquants dans {filename}")
        rows = (len(entries) + COLS - 1) // COLS
        atlas = Image.new("RGBA", (CELL * COLS, CELL * rows))
        frames, tags = [], {}
        with Image.open(path) as source:
            for index in range(rows * COLS):
                x, y = (index % COLS) * CELL, (index // COLS) * CELL
                w, h = CELL, CELL
                if index < len(entries):
                    entry = entries[index]
                    sprite = cut(source, entry)
                    w, h = sprite.size
                    x += 1
                    y += 1
                    atlas.paste(sprite, (x, y))
                    tags[entry["tag"]] = {"from": index, "to": index}
                frames.append(dict(i=index, x=x, y=y, w=w, h=h))
        out = SPRITES / name
        out.mkdir(exist_ok=True)
        atlas.save(out / "sheet.png", optimize=True)
        write_json(out / f"{name}.json", dict(
            name=name, image="sheet.png", frameW=CELL, frameH=CELL,
            cols=COLS, rows=rows, frames=frames, tags=tags,
        ))
        write_json(out / f"{name}.emprise.json", dict(items={
            tag: dict(tuiles=emprises[tag], ancre="bas-centre", z="y-sort", fit="contain")
            for tag in tags
        }))


if __name__ == "__main__":
    main()
