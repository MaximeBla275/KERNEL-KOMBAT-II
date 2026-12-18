"""Installe le parvis Tiled et son accès nord dans les ressources du jeu."""
import json
from shutil import copyfile

from make_campus_exterior import OUT, ROOT, SIZE, write_json

MAPS = ROOT / "public/assets/maps"
SPRITES = ROOT / "public/assets/sprites"


def load(path):
    return json.loads(path.read_text())


def layers(map_data):
    return {layer["name"]: layer for layer in map_data["layers"]}


def map_object(name, kind, x, y, width=0, height=0, **properties):
    return dict(name=name, type=kind, x=x, y=y, width=width, height=height,
                point=kind == "spawn", visible=True, rotation=0, properties=[
                    dict(name=key, type="string", value=value) for key, value in properties.items()
                ])


def add_access(room, *entries):
    objects = layers(room)["objects"]["objects"]
    by_name = {obj.get("name"): obj["id"] for obj in objects}
    names = {obj["name"] for obj in entries}
    objects[:] = [obj for obj in objects if obj.get("name") not in names]
    next_id = max(room["nextobjectid"], max(obj["id"] for obj in objects) + 1)
    for obj in entries:
        name = obj["name"]
        if name in by_name:
            obj["id"] = by_name[name]
        else:
            obj["id"] = next_id
            next_id += 1
        objects.append(obj)
    room["nextobjectid"] = next_id


def ensure_music(room):
    props = room.setdefault("properties", [])
    if not any(p["name"] == "music" for p in props):
        props.append(dict(name="music", type="string", value="lounge"))


def main():
    campus = load(OUT / "campus-rpg.tmj")
    campus["tilesets"] = [dict(firstgid=1, source="tilesets/rpg-terrain.tsj")]
    objects = layers(campus)["objects"]["objects"]
    for obj in objects:
        obj.pop("gid", None)  # Les façades sont rendues par leurs tags de sprites.

    entrance = next(obj for obj in objects if obj["type"] == "landmark" and obj["name"] == "jeux")
    x, y = entrance["x"], entrance["y"]
    mine_gate = next(obj for obj in objects if obj["type"] == "landmark" and obj["name"] == "acces_mine")
    mx, my = mine_gate["x"], mine_gate["y"]
    add_access(campus,
               map_object("parvis_mine", "door", mx - 1.5 * SIZE, my, 3 * SIZE, SIZE,
                          doorId="parvis_mine", targetRoom="mine", targetSpawn="from_campus"),
               map_object("arrivee_de_la_mine", "spawn", mx, my + 2.5 * SIZE, spawnId="from_mine"),
               map_object("parvis_hall", "door", x - 1.5 * SIZE, y, 3 * SIZE, SIZE,
                          doorId="parvis_hall", targetRoom="hall", targetSpawn="from_parvis"),
               map_object("arrivee_du_salon", "spawn", x, y + 2 * SIZE, spawnId="from_hall"))
    ensure_music(campus)
    write_json(MAPS / "parvis.tmj", campus)

    mine = load(OUT / "mine-rpg.tmj")
    mine["tilesets"] = campus["tilesets"]
    ensure_music(mine)
    write_json(MAPS / "mine.tmj", mine)
    for name in ("rpg-terrain.png", "rpg-terrain.tsj"):
        copyfile(OUT / name, MAPS / "tilesets" / name)
    for family in (OUT / "sprites").iterdir():
        output = SPRITES / family.name
        output.mkdir(exist_ok=True)
        for file in family.iterdir():
            copyfile(file, output / file.name)

    hall_path = MAPS / "hall.tmj"
    hall = load(hall_path)
    hall_layers = layers(hall)
    first, last = 17, 20
    hall_layers["walls"]["data"][first:last] = [0, 0, 0]
    hall_layers["collision"]["data"][first:last] = [0, 0, 0]
    # La bannière quitte le haut de l’ouverture et reste sur la façade nord.
    for obj in hall_layers["objects"]["objects"]:
        if obj["type"] == "decor" and any(p["name"] == "tag" and p["value"] == "banniere"
                                          for p in obj["properties"]) and obj["x"] == 576:
            obj["x"] = 528
    add_access(hall,
               map_object("hall_parvis", "door", first * SIZE, 0, 3 * SIZE, SIZE,
                          doorId="hall_parvis", targetRoom="parvis", targetSpawn="from_hall"),
               map_object("arrivee_du_parvis", "spawn", (first + last) * SIZE / 2, 2.5 * SIZE,
                          spawnId="from_parvis"))
    hall_path.write_text(json.dumps(hall, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
