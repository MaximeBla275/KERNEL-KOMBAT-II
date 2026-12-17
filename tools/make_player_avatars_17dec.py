#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 : avatars de salon Jordy / Julien / Pauline / Touria.
# Sources déjà importées (SHA-256 indexées) dans assets-src/planches-avatars/2026-12-17/<perso>/.
# Toutes les planches sont RGBA 1536x1024 (alpha réel, PAS de fond magenta à keyer) :
#   marche 6x4 @256 (rangées down/up/left/right), assis-debout 6x2 @256, arcade 6x2 @256,
#   fiche 4x2 @384x512 (rangée 0 = down/up/left/right, rangée 1 = 4 portraits).
# Exports publiés dans public/assets/sprites/ :
#   player_<id>            monde 6x7 @256x352 (down/up/left/right 6f, sit_left/sit_right 1f, arcade_* 6f)
#   player_<id>_portrait   fiche 4x2 @384x512 (down/up/left/right 1f + portrait 4 expressions)
import json, os, unicodedata
from PIL import Image

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, "assets-src", "planches-avatars", "2026-12-17")
OUT = os.path.join(REPO, "public", "assets", "sprites")
CAPTURES = r"C:\Users\azoth\captures\joueurs17"
os.makedirs(CAPTURES, exist_ok=True)


def norm(s):
    s = unicodedata.normalize("NFKC", s).lower()
    return "".join(c for c in s if c.isalnum() or c in " -_")


def find(perso, wanted):
    disk = {norm(f): f for f in os.listdir(os.path.join(SRC, perso))}
    real = disk.get(norm(wanted))
    assert real, f"{perso}: planche introuvable: {wanted}"
    return os.path.join(SRC, perso, real)


def cell(im, cols, rows, c, r):
    cw, ch = im.size[0] // cols, im.size[1] // rows
    return im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))


def paste_anchored(sheet, img, frame_i, cols, fw, fh):
    """Contenu cadré sur sa bbox alpha, centré en bas de case : pieds stables."""
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)
    assert img.width <= fw and img.height <= fh, (frame_i, img.size, fw, fh)
    ox = (frame_i % cols) * fw + (fw - img.width) // 2
    oy = (frame_i // cols) * fh + (fh - img.height)
    sheet.paste(img, (ox, oy), img)


def publish(name, fw, fh, cols, rows, cells, tags, meta):
    sheet = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
    for i, img in enumerate(cells):
        paste_anchored(sheet, img, i, cols, fw, fh)
    frames = [{"i": i, "x": (i % cols) * fw, "y": (i // cols) * fh, "w": fw, "h": fh}
              for i in range(cols * rows)]
    man = {"name": name, "image": "sheet.png", "frameW": fw, "frameH": fh,
           "cols": cols, "rows": rows, "frames": frames, "tags": tags}
    d = os.path.join(OUT, name)
    os.makedirs(d, exist_ok=True)
    sheet.save(os.path.join(d, "sheet.png"))
    with open(os.path.join(d, name + ".json"), "w", encoding="utf-8") as f:
        json.dump(man, f, ensure_ascii=False, indent=1)
    with open(os.path.join(d, name + ".meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    for bgname, rgb in (("clair", (240, 240, 244)), ("sombre", (24, 24, 32))):
        bg = Image.new("RGBA", sheet.size, rgb + (255,))
        bg.alpha_composite(sheet)
        im = bg.convert("RGB")
        scale = min(1.0, 1400 / im.width)
        if scale < 1.0:
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        im.save(os.path.join(CAPTURES, f"exp_{name}_{bgname}.jpg"), quality=88)
    print("OK", name, f"{cols}x{rows} @{fw}x{fh}", len(tags), "tags")


WORLD_TAGS = {
    "down": {"from": 0, "to": 5}, "up": {"from": 6, "to": 11},
    "left": {"from": 12, "to": 17}, "right": {"from": 18, "to": 23},
    "sit_left": {"from": 24, "to": 24}, "sit_right": {"from": 25, "to": 25},
    "arcade_left": {"from": 26, "to": 31}, "arcade_right": {"from": 32, "to": 37},
}

# perso -> (marche 6x4, assis-debout 6x2, arcade 6x2, fiche 4x2)
PERSOS = {
    "jordy": ("Planche de sprites pixel art de Jordy-4.png",
              "Planche de sprites 16-bit de Jordy-3.png",
              "Jordy, planche de sprites 16-bit d’arcade-6.png",
              "Planche de sprites 16 bits de Jordy-1.png"),
    "julien": ("Julien en sprites 16 bits-3.png",
               "Planche de sprites 16 bits de Julien-4.png",
               "Julien, joueur d’arcade en pixel art-5.png",
               "Fiche modèle pixel art de Julien-1.png"),
    "pauline": ("Sprites de marche de Pauline-3.png",
               "Pauline, joueuse d’arcade en sprites 16-bit-2.png",
               "Pauline, joueuse d’arcade en sprites 16 bits-5.png",
               "Pauline, avatar pixel art en 8 poses-1.png"),
    "touria": ("Sprites de Touria en pixel art-4.png",
               "Touria, animations pixel art 16 bits-6.png",
               "Touria, joueuse d’arcade en pixel art-3.png",
               "Touria en pixel art, huit poses-1.png"),
}

SIT_COL = 3  # case assise dans les planches assis-debout (assis complet)

for perso, (marche_f, assise_f, arcade_f, fiche_f) in PERSOS.items():
    marche = Image.open(find(perso, marche_f)).convert("RGBA")    # 6x4 @256
    assise = Image.open(find(perso, assise_f)).convert("RGBA")    # 6x2 @256
    arcade = Image.open(find(perso, arcade_f)).convert("RGBA")    # 6x2 @256
    fiche = Image.open(find(perso, fiche_f)).convert("RGBA")      # 4x2 @384x512
    assert marche.size == (1536, 1024) and assise.size == (1536, 1024) and arcade.size == (1536, 1024), perso
    assert fiche.size == (1536, 1024), fiche.size

    def half(im):
        # planches assis/arcade dessinées en 6x2 @256x512 (perso 2x) -> on réduit
        # de moitié pour retrouver l'échelle des cases marche 256x256
        return im.resize((im.width // 2, im.height // 2), Image.LANCZOS)

    cells = []
    for r in range(4):  # marche : rangées down/up/left/right, 6 frames
        for c in range(6):
            cells.append(cell(marche, 6, 4, c, r))
    cells.append(half(cell(assise, 6, 2, SIT_COL, 0)))   # sit_left  (rangée 0 = face gauche)
    cells.append(half(cell(assise, 6, 2, SIT_COL, 1)))   # sit_right (rangée 1 = face droite)
    for c in range(6):
        cells.append(half(cell(arcade, 6, 2, c, 0)))      # arcade_left
    for c in range(6):
        cells.append(half(cell(arcade, 6, 2, c, 1)))      # arcade_right
    cells += [Image.new("RGBA", (8, 8), (0, 0, 0, 0))] * 4  # 38-41 vides
    meta = {"perso": perso,
            "sources": {"marche": marche_f, "assise": assise_f, "arcade": arcade_f, "fiche": fiche_f},
            "note": "planches 17/12 déjà RGBA transparent (pas de fond keyé), cases 256x256, pieds ancrés en bas de case 256x352"}
    publish(f"player_{perso}", 256, 352, 6, 7, cells, WORLD_TAGS, meta)

    pcells = [cell(fiche, 4, 2, c, r) for r in range(2) for c in range(4)]
    ptags = {"down": {"from": 0, "to": 0}, "up": {"from": 1, "to": 1},
             "left": {"from": 2, "to": 2}, "right": {"from": 3, "to": 3},
             "portrait": {"from": 4, "to": 7}}
    publish(f"player_{perso}_portrait", 384, 512, 4, 2, pcells, ptags,
            {"perso": perso, "source": fiche_f})

print("terminé.")
