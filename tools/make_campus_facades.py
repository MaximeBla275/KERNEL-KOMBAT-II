"""Atlas de façade, manifests et maquette Tiled à partir des trois planches indexées."""
from hashlib import sha256
import json
from pathlib import Path

from PIL import Image, ImageChops

from make_campus_exterior import OUT, ROOT, SIZE, write_json

SOURCE = ROOT / "assets-src/planches-violettes/2026-12-16/exterieur"
FRAME = 128
COLS, ROWS = 6, 4

# Par position dans la planche d’origine, de gauche à droite et de haut en bas.
BOARDS = {
    "cathedrale-linux": (
        "toit_tour fleche contrefort gargouille toit_nervure paratonnerre "
        "portail vitrail_ambre vitrail_vert rosace pilier muret "
        "lanterne_ambre lanterne_verte escalier borne terminal pupitre "
        "grille pilier_gauche pilier_droit jardiniere arbre drain"
    ),
    "batiment-salon": (
        "couronnement toit_nervure ventilation verriere bloc_technique parapet "
        "portail vitrine_arcade vitrine_violette enseigne pilier muret "
        "marquise applique escalier borne terminal kiosque "
        "banc jardiniere arbuste arceau balise grille_sol"
    ),
    "cathedrale-wingoxa": (
        "toit_tour fleche contrefort ventilation toit_nervure antenne "
        "portail vitrail_ogive vitrail_carre rosace pilier muret "
        "applique reverbere escalier borne terminal pupitre "
        "balustrade pilier_gauche pilier_droit jardiniere arbuste grille_sol"
    ),
}

# Ancrage en tuiles dans la maquette. La dernière valeur est le côté de la case
# de dessin placée dans Tiled. Le volume utile occupe environ 90 % de cette case.
PLACEMENTS = {
    "cathedrale-linux": [
        ("toit_tour", 4.5, 6, 4.0), ("toit_tour", 15.5, 6, 4.0),
        ("fleche", 4.5, 4, 3.2), ("fleche", 15.5, 4, 3.2),
        ("toit_nervure", 10.5, 8.5, 4.2), ("paratonnerre", 10.5, 5.2, 1.8),
        ("rosace", 10.5, 11.1, 2.3), ("portail", 10.5, 13.05, 3.6),
        ("vitrail_ambre", 6.5, 12.5, 2.1), ("vitrail_vert", 14.5, 12.5, 2.1),
        ("contrefort", 3.8, 12.95, 2.2), ("contrefort", 16.3, 12.95, 2.2),
        ("lanterne_ambre", 8.0, 15, 1.35), ("lanterne_verte", 13.0, 15, 1.35),
        ("terminal", 14.9, 15, 1.4), ("jardiniere", 5.5, 15.1, 2.1),
        ("arbre", 3, 22.8, 2.1), ("arbre", 15.5, 22.8, 2.0),
        ("grille", 7.5, 22.5, 2.25), ("pilier_gauche", 6.15, 22.5, 1.5),
        ("pilier_droit", 8.85, 22.5, 1.5),
    ],
    "batiment-salon": [
        ("toit_nervure", 25, 8.1, 4), ("toit_nervure", 35.6, 8.1, 4),
        ("ventilation", 23.1, 7.3, 2.2), ("verriere", 30.5, 8.1, 4.8),
        ("bloc_technique", 38, 7.4, 2.3), ("marquise", 30.5, 10.6, 4.8),
        ("portail", 30.5, 13.05, 3.6), ("vitrine_arcade", 25.8, 12.75, 4.1),
        ("vitrine_violette", 36, 12.6, 3.2), ("enseigne", 37.9, 12.0, 1.9),
        ("applique", 28.1, 13, 1.2), ("applique", 32.9, 13, 1.2),
        ("kiosque", 23.3, 15.1, 2.1), ("terminal", 36.2, 15.1, 1.4),
        ("borne", 28.2, 15.2, 1.15), ("borne", 32.8, 15.2, 1.15),
        ("banc", 23.4, 22.7, 2.35), ("banc", 37.0, 22.7, 2.35),
        ("jardiniere", 20.3, 22.7, 2.45), ("jardiniere", 40.2, 22.7, 2.45),
        ("arbuste", 27, 22.7, 1.7), ("arbuste", 33.9, 22.7, 1.7),
        ("arceau", 18.5, 16.2, 2.1),
    ],
    "cathedrale-wingoxa": [
        ("toit_tour", 50.5, 7.5, 6.0), ("fleche", 50.5, 4.6, 2.7),
        ("toit_nervure", 45.3, 8.75, 3.9), ("toit_nervure", 55.8, 8.75, 3.9),
        ("ventilation", 56.0, 6.6, 2.0), ("antenne", 44.8, 6.3, 1.85),
        ("rosace", 50.5, 10.8, 2.3), ("portail", 50.5, 13.05, 3.6),
        ("vitrail_ogive", 46.5, 12.6, 2.1), ("vitrail_carre", 54.45, 12.65, 2.8),
        ("contrefort", 43.8, 13, 2.25), ("pilier", 56.2, 13, 1.8),
        ("reverbere", 48.0, 15.1, 1.6), ("reverbere", 53.0, 15.1, 1.6),
        ("pupitre", 54.3, 15.2, 1.4), ("terminal", 44.8, 15.1, 1.5),
        ("jardiniere", 54.3, 22.7, 2.35), ("arbuste", 57.8, 22.8, 2.0),
        ("balustrade", 47.5, 22.6, 2.3), ("pilier_gauche", 46.05, 22.6, 1.4),
        ("pilier_droit", 48.95, 22.6, 1.4),
    ],
}


def cut_frame(source):
    difference = ImageChops.difference(source, Image.new("RGB", source.size, "#ff00ff"))
    red, green, blue = difference.split()
    mask = ImageChops.lighter(ImageChops.lighter(red, green), blue).point([0] + [255] * 255)
    source.putalpha(mask)
    bbox = source.getbbox()
    if not bbox or not 234 <= bbox[3] <= 236:
        raise ValueError(f"Case sans ancre de découpe attendue : {bbox}")
    sprite = source.crop(bbox)
    sprite.thumbnail((FRAME - 10, FRAME - 10), Image.Resampling.NEAREST)
    return sprite


def pack(stem, tags):
    source_file = SOURCE / f"{stem}.png"
    image_file = "sheet.png"
    name = stem.replace("-", "_")
    directory = OUT / "sprites" / name
    directory.mkdir(parents=True, exist_ok=True)
    with Image.open(source_file) as decoded:
        image = decoded.convert("RGB")
    if image.size != (1536, 1024) or len(tags) != 24:
        raise ValueError(f"Grille source invalide : {stem}")
    atlas = Image.new("RGBA", (COLS * FRAME, ROWS * FRAME))
    frame_list = []
    for i in range(len(tags)):
        col, row = i % COLS, i // COLS
        frame = image.crop((col * 256, row * 256, (col + 1) * 256, (row + 1) * 256))
        sprite = cut_frame(frame)
        x = col * FRAME + (FRAME - sprite.width) // 2
        y = (row + 1) * FRAME - sprite.height
        atlas.paste(sprite, (x, y))
        frame_list.append(dict(i=i, x=x, y=y, w=sprite.width, h=sprite.height))
    atlas.save(directory / image_file, optimize=True)
    write_json(directory / f"{name}.json", dict(
        name=name, image=image_file, frameW=FRAME, frameH=FRAME, cols=COLS, rows=ROWS,
        frames=frame_list, tags={tag: {"from": i, "to": i} for i, tag in enumerate(tags)},
    ))
    spans = {}
    for tag, _, _, span in PLACEMENTS[stem]:
        spans.setdefault(tag, span)
    write_json(directory / f"{name}.emprise.json", dict(items={
        tag: dict(tuiles=[round(frame["w"] * spans.get(tag, 1.5) / FRAME, 4),
                          round(frame["h"] * spans.get(tag, 1.5) / FRAME, 4)],
                  ancre="bas-centre", z="y-sort", fit="contain")
        for tag, frame in zip(tags, frame_list)
    }))
    write_json(OUT / f"{stem}.tsj", dict(
        columns=COLS, image=f"sprites/{name}/{image_file}", imagewidth=atlas.width, imageheight=atlas.height,
        margin=0, spacing=0, name=stem, objectalignment="bottom",
        tilecount=24, tilewidth=FRAME, tileheight=FRAME, type="tileset",
    ))
    source = dict(image=f"planches-violettes/2026-12-16/exterieur/{stem}.png",
                  sha256=sha256(source_file.read_bytes()).hexdigest(),
                  cell_px=256, grid=[6, 4], ancre=[128, 236], tags=tags)
    return atlas, source


def property_of(name, value):
    return dict(name=name, type="string", value=value)


def main():
    room_file = OUT / "parvis.tmj"
    room = json.loads(room_file.read_text())
    room["tilesets"] = room["tilesets"][:1]
    object_layer = next(layer for layer in room["layers"] if layer["name"] == "objects")
    object_layer["objects"] = [obj for obj in object_layer["objects"] if obj["type"] != "decor"]
    preview = Image.open(ROOT / "docs/images/parvis-tuiles.png").convert("RGBA")
    objects, sources, tiles = [], [], []
    for group, (stem, sequence) in enumerate(BOARDS.items()):
        tags = sequence.split()
        atlas, source = pack(stem, tags)
        sources.append(source)
        first_gid = 65 + group * 24
        room["tilesets"].append(dict(firstgid=first_gid, source=f"{stem}.tsj"))
        for tag, gx, gy, tile_span in PLACEMENTS[stem]:
            index = tags.index(tag)
            x, y = round(gx * SIZE), round(gy * SIZE)
            size = round(tile_span * SIZE)
            objects.append(dict(
                id=len(objects) + 10, name=tag, type="decor", gid=first_gid + index,
                x=x, y=y, width=size, height=size, rotation=0, visible=True,
                properties=[property_of("sheet", stem.replace("-", "_")), property_of("tag", tag)],
            ))
            ax, ay = (index % COLS) * FRAME, (index // COLS) * FRAME
            tile = atlas.crop((ax, ay, ax + FRAME, ay + FRAME)).resize((size, size), Image.Resampling.NEAREST)
            tiles.append((y, x - size // 2, tile))
    for y, x, tile in sorted(tiles, key=lambda item: item[0]):
        preview.alpha_composite(tile, (x, y - tile.height))
    object_layer["objects"].extend(objects)
    room["nextobjectid"] = len(objects) + 10
    write_json(room_file, room)
    write_json(OUT / "sources.json", dict(
        provenance="Planches originales générées avec ImageGen, recalées sur la grille et détourées par fond magenta pur.",
        sheets=sources,
    ))
    preview.convert("RGB").save(ROOT / "docs/images/parvis-assemble.png", optimize=True)


if __name__ == "__main__":
    main()
