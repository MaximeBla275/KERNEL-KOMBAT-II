#!/usr/bin/env python3
# KERNEL KOMBAT II — 16/12 : import des planches joueurs du salon + exports sprites.
# 1. Copie les planches sources (racine de "Fond ecran" sur GAMMA) dans
#    assets-src/planches-violettes/2026-12-16/joueurs/ (originaux jamais modifiés)
#    et consigne les empreintes SHA-256 dans tools/joueurs_16dec_sources.json.
# 2. Découpe (fond magenta -> transparence, sans toucher aux détails du perso)
#    et publie dans public/assets/sprites/ :
#      player_<id>            monde 6x7 @256x256 (down/up/left/right 6f, sit_left/sit_right 1f, arcade_left/right 6f)
#      player_<id>_portrait    fiche 4x2 @384x512 (down/up/left/right 1f + portrait 4 expressions)
#    Captures de contrôle clair/sombre dans captures/joueurs16/.
import hashlib, json, os, shutil, subprocess, sys
from PIL import Image

ROOT_GAMMA = r"C:\Users\azoth\Desktop\Fond ecran"
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_OUT = os.path.join(REPO, "assets-src", "planches-violettes", "2026-12-16", "joueurs")
OUT = os.path.join(REPO, "public", "assets", "sprites")
CAPTURES = r"C:\Users\azoth\captures\joueurs16"
os.makedirs(SRC_OUT, exist_ok=True)
os.makedirs(CAPTURES, exist_ok=True)

# (fichier source à la racine de Fond ecran, perso, usage)
SOURCES = [
    ("Nino, avatar arcade en pixel art-1.png", "nino", "fiche"),
    ("Nino en marche, planche de sprites-2.png", "nino", "marche"),
    ("Nino en sprites d’arcade rétro-3.png", "nino", "arcade"),
    ("Planche de sprites 16 bits de Nino-4.png", "nino", "idle"),
    ("Planche de sprites Nino, animation assise-5.png", "nino", "assise"),
    ("Planche de sprites Nino en course-6.png", "nino", "course"),
    ("Sana, fiche avatar en pixel art-1.png", "sana", "fiche"),
    ("Sana, joueuse d’arcade en pixel art-2.png", "sana", "arcade2"),
    ("Sana, planche de sprites 16 bits-3.png", "sana", "planche3"),
    ("Sana, joueuse d’arcade en pixel art-4.png", "sana", "arcade"),
    ("Sana en marche, sprite sheet 16 bits-5.png", "sana", "marche"),
    ("Sana en course, sprites 16 bits-6.png", "sana", "course"),
    ("Sana, séquence assis-debout en pixel art-7.png", "sana", "assise"),
    ("Planche d’avatar pixel art de MIKA-1.png", "mika", "fiche"),
    ("Planche de sprites Mika _ animation assise-2.png", "mika", "assise"),
    ("Mika en pleine partie d’arcade-3.png", "mika", "arcade"),
    ("Mika, sprites de marche en 16 bits-4.png", "mika", "marche"),
    ("Mika en course, feuille de sprites 16-bit-5.png", "mika", "course"),
    ("Sprites 16 bits de Mika-6.png", "mika", "idle"),
    ("Planche d’avatars 16-bit d’Enzo-1.png", "enzo", "fiche"),
    ("Planche de sprites 16 bits d’Enzo-2.png", "enzo", "assise"),
    ("Enzo marche en pixel art 16 bits-3.png", "enzo", "marche"),
    ("Enzo, joueur d’arcade en pixel art 16-bit-4.png", "enzo", "arcade"),
    ("Enzo, sprites de course en pixel art-5.png", "enzo", "course"),
    ("Enzo, planche de sprites 16 bits-6.png", "enzo", "idle"),
    ("Planche d’avatars pixel art de Yann-Loïc-1.png", "yann_loic", "fiche"),
    ("Sprites de marche d’un joueur d’arcade-2.png", "arcade", "marche"),
    ("Joueur d’arcade, sprites 16 bits-3.png", "arcade", "idle"),
    ("Planche de sprites rétro d’un joueur d’arcade-4.png", "arcade", "course"),
    ("Joueur d’arcade en sprites pixel art-5.png", "arcade", "arcade"),
    ("Joueur d’arcade en sprites pixel art-6.png", "arcade", "assise"),
]

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()

def key_magenta(im):
    """Fond magenta -> transparent ; ne touche qu'au magenta presque pur (perso préservé)."""
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 195 and g < 60 and b > 195:
                px[x, y] = (r, g, b, 0)
    return im

def cell(im, cols, rows, c, r):
    cw, ch = im.size[0] // cols, im.size[1] // rows
    return im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))

def cell_sz(im, cw, ch, c, r):
    return im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))

def paste_anchored(sheet, img, frame_i, cols, fw, fh):
    """Colle le contenu (cadré sur sa bbox alpha) centré en bas de la case : pieds stables."""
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

# ---------- 1. import des sources ----------
log = []
copied = {}
for fname, perso, usage in SOURCES:
    src = os.path.join(ROOT_GAMMA, fname)
    if not os.path.exists(src):
        print("MANQUANT:", fname); sys.exit(1)
    digest = sha256(src)
    dst = os.path.join(SRC_OUT, fname)
    if not os.path.exists(dst) or sha256(dst) != digest:
        shutil.copy2(src, dst)
    copied[(perso, usage)] = os.path.join(SRC_OUT, fname)
    log.append([perso, usage, fname, digest])
with open(os.path.join(REPO, "tools", "joueurs_16dec_sources.json"), "w", encoding="utf-8") as f:
    json.dump(log, f, ensure_ascii=False, indent=1)
print(f"import: {len(log)} sources -> assets-src/planches-violettes/2026-12-16/joueurs/")

def load(perso, usage):
    return key_magenta(Image.open(copied[(perso, usage)]).convert("RGBA"))

# ---------- 2. exports monde ----------
# monde 6x7 @256 : down 0-5, up 6-11, left 12-17, right 18-23, sit_left 24, sit_right 25,
# arcade_left 26-31, arcade_right 32-37 (38-41 vides)
WORLD_TAGS = {
    "down": {"from": 0, "to": 5}, "up": {"from": 6, "to": 11},
    "left": {"from": 12, "to": 17}, "right": {"from": 18, "to": 23},
    "sit_left": {"from": 24, "to": 24}, "sit_right": {"from": 25, "to": 25},
    "arcade_left": {"from": 26, "to": 31}, "arcade_right": {"from": 32, "to": 37},
}

def build_world(perso, marche_usage="marche", assise_usage="assise", arcade_usage="arcade",
                sit_l=(0, 3), sit_r=(1, 3), arc_l_row=0, arc_r_row=1, cols_m=6, rows_m=4,
                cols_a=6, rows_a=2, cols_b=6, rows_b=2, name=None):
    name = name or f"player_{perso}"
    marche = load(perso, marche_usage)   # 6x4 @256 (ou 6x2/6x4 selon planche)
    assise = load(perso, assise_usage)
    arcade = load(perso, arcade_usage)
    cells = []
    for r in range(4):  # 4 directions de marche, 6 frames chacune
        for c in range(6):
            cells.append(cell(marche, cols_m, rows_m, c, r))
    cells.append(cell(assise, cols_a, rows_a, sit_l[1], sit_l[0]))   # sit_left
    cells.append(cell(assise, cols_a, rows_a, sit_r[1], sit_r[0]))   # sit_right
    for c in range(6):
        cells.append(cell(arcade, cols_b, rows_b, c, arc_l_row))     # arcade_left
    for c in range(6):
        cells.append(cell(arcade, cols_b, rows_b, c, arc_r_row))     # arcade_right
    cells += [Image.new("RGBA", (8, 8), (0, 0, 0, 0))] * 4             # 38-41 vides
    meta = {"perso": perso, "sources": {u: os.path.basename(copied[(perso, u)]) for u in
            ("marche", "assise", "arcade") if (perso, u) in copied},
            "note": "fond magenta keyé, cases 256x352, pieds ancrés en bas de case"}
    publish(name, 256, 352, 6, 7, cells, WORLD_TAGS, meta)

# ---------- 3. exports portraits ----------
def build_portrait(perso, name, cols=4, rows=2, fw=384, fh=512, idle=False):
    im = load(perso, "fiche" if not idle else "idle")
    if idle:  # planche idle 4x4 @384x256 -> on prend les 2 premières rangées, frame 384x512
        cells = [cell_sz(im, 384, 256, c, r) for r in range(rows) for c in range(cols)]
    else:
        cells = [cell(im, cols, rows, c, r) for r in range(rows) for c in range(cols)]
    tags = ({"portrait": {"from": 0, "to": cols - 1}, "down": {"from": 0, "to": 0},
             "up": {"from": 1, "to": 1}, "left": {"from": 2, "to": 2}, "right": {"from": 3, "to": 3}}
            if idle else
            {"down": {"from": 0, "to": 0}, "up": {"from": 1, "to": 1},
             "left": {"from": 2, "to": 2}, "right": {"from": 3, "to": 3},
             "portrait": {"from": 4, "to": 7}})
    meta = {"perso": perso, "source": os.path.basename(copied[(perso, "fiche" if not idle else "idle")])}
    publish(name, fw, fh, cols, rows, cells, tags, meta)

# Nino : témoin complet
build_world("nino", sit_l=(0, 3), sit_r=(1, 3), arc_l_row=0, arc_r_row=1, cols_a=6, rows_a=2, cols_b=6, rows_b=2)
build_portrait("nino", "player_nino_portrait")
# Sana : assise 6x2@362 (r0 gauche, r1 droite), arcade 6x2@362
build_world("sana", sit_l=(0, 3), sit_r=(1, 3), cols_a=6, rows_a=2, cols_b=6, rows_b=2)
build_portrait("sana", "player_sana_portrait")
# Mika : assise 6x4@256, arcade 6x4@256
build_world("mika", sit_l=(0, 3), sit_r=(1, 3), cols_a=6, rows_a=4, cols_b=6, rows_b=4)
build_portrait("mika", "player_mika_portrait")
# Enzo : idem 6x4
build_world("enzo", sit_l=(0, 3), sit_r=(1, 3), cols_a=6, rows_a=4, cols_b=6, rows_b=4)
build_portrait("enzo", "player_enzo_portrait")
# Joueur d'arcade générique (= modèle Yann-Loïc) : monde + portrait depuis planche idle 4x4@384x256
build_world("arcade", sit_l=(0, 3), sit_r=(1, 3), cols_a=6, rows_a=4, cols_b=6, rows_b=4, name="player_arcade")
build_portrait("arcade", "player_arcade_portrait", cols=4, rows=2, fw=384, fh=256, idle=True)
# Yann-Loïc : fiche dédiée pour le portrait, même modèle que le joueur d'arcade en monde
build_portrait("yann_loic", "player_yann_loic_portrait")
print("terminé.")
