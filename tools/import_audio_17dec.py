#!/usr/bin/env python3
# KERNEL KOMBAT II — 17/12 : musiques de BIBLIOTHEQUE-PROPRE-V2 (racine) -> public/assets/audio/
# "X.mp3" = version A, "X (1).mp3" = version B. Noms normalisés snake_case.
import hashlib, json, os, shutil, unicodedata

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.path.join(os.path.dirname(REPO).replace(".vibe\\worktrees\\kk2-deploy", ""), "Desktop", "BIBLIOTHEQUE-PROPRE-V2")
# fallback robuste :
if not os.path.isdir(LIB):
    LIB = r"C:\Users\azoth\Desktop\BIBLIOTHEQUE-PROPRE-V2"
OUT = os.path.join(REPO, "public", "assets", "audio")
os.makedirs(OUT, exist_ok=True)

# (nom GAMMA, nom propre A, suffixe B si "(1)")
TRACKS = [
    ("Balade parmi les bugs.mp3", "balade_parmi_les_bugs"),
    ("Boot du jeu.mp3", "boot_du_jeu"),
    ("Café sous Linux.mp3", "cafe_sous_linux"),
    ("Cozy Cyber Café.mp3", "cozy_cyber_cafe"),
    ("Double crédit.mp3", "double_credit"),
    ("La pierre et le néon.mp3", "la_pierre_et_le_neon"),
    ("La pluie de commandes.mp3", "la_pluie_de_commandes"),
    ("Le Fantôme BSOD.mp3", "le_fantome_bsod"),
    ("Neon Boot Sequence.mp3", "neon_boot_sequence"),
]

def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()

index = {"date": "2026-12-17", "origine": "Desktop\\BIBLIOTHEQUE-PROPRE-V2 (racine, hors 10-audio déjà en dépôt)",
         "fichiers": []}
n = 0
for gamma, slug in TRACKS:
    base = gamma[:-4] if gamma.lower().endswith(".mp3") else gamma
    for suffix, variant in (("", "a"), (" (1)", "b")):
        src = os.path.join(LIB, base + suffix + ".mp3")
        if not os.path.exists(src):
            print("MANQUANT:", src)
            continue
        dst_name = slug + ("_b" if variant == "b" else "") + ".mp3"
        dst = os.path.join(OUT, dst_name)
        shutil.copyfile(src, dst)
        index["fichiers"].append({"fichier": f"public/assets/audio/{dst_name}", "sha256": sha256(src),
                                  "taille": os.path.getsize(src), "source": base + suffix + ".mp3", "variante": variant})
        n += 1
json.dump(index, open(os.path.join(REPO, "tools", "audio_17dec_sources.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("importés:", n, "mp3 ->", OUT)
