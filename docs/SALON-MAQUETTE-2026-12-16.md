# KERNEL KOMBAT II — Maquette salon 16/12 (Vibe 1) : éléments à la taille réelle du jeu

Branche `tache/avatars-salon-16dec`. **Aucune carte modifiée, aucune collision touchée** — maquette = rendu 1:1 de `hall.tmj` / `linux_lab.tmj` (tuile = 32 px, fond `#0b0e17` comme `WorldView.tsx`) + exports du lot salon placés à la taille réelle : **avatar = 56 px de haut** (`AVATAR_H` dans `WorldView.tsx`), objets contenus dans leur emprise de tuiles, **ancre bas-centre**, triés par y d'ancre.

Captures (aperçu validé = maquette, **pas encore vérifié dans le jeu**) :

- `docs/images/salon-16dec/maquette-hall.png` (1152×768) + `maquette-hall-zoom.png` (×2)
- `docs/images/salon-16dec/maquette-lab.png` (960×640) + `maquette-lab-zoom.png` (×2, sièges de la table `linux_lab:1` occupés par `sit_right` / `sit_left`)

Générateur : `tools/make_salon_maquette.py`.

## Emprise / ancre / z — par export

Sidecars écrits à côté de chaque manifeste : `public/assets/sprites/<id>/<id>.emprise.json` (tag → `tuiles: [w,h]`, `ancre: bas-centre`, `z`).

| Export | Items | Emprise | Ancre | Z (devant/derrière le joueur) |
|---|---|---|---|---|
| `avatar_chibi` | `down/up/left/right` (6 frames), `sit_left`, `sit_right` (1 frame fixe) | 1×1 tuile, hauteur affichée **56 px** (scale 56/256) | **pieds** (bas du frame, x centré) | y-sort avec les objets (tri par y d'ancre, self dernier à y égal — comme `WorldView.tsx`) |
| `pnj_salon` | `pnj_dev/employe/tech/barista` (6 frames) | 1×1, hauteur 56 px comme l'avatar | pieds | y-sort |
| `borne_arcade` | `idle` (case r0c3) | **1×1 tuile de 32 px** (déjà dans `borne_arcade.meta.json`) | bas-centre de la tuile | y-sort — la borne passe devant le joueur quand le joueur est derrière (y < ancre) |
| `objets_arcade` | 24 tags (bornes ×6, flippers ×3, `console_tele`, `rack_serveur`, …, `tapis`, `pouf`, `canape` 2×1, `reception` 2×1) | 1×1, ou **2×1** si l'alpha est plus large que haut (aspect > 1,15) — voir sidecar | bas-centre | `tapis`/`pouf` = **sol** (rendu avant tout, jamais devant) ; le reste en y-sort |
| `mobilier_salon` | 24 tags (`bureau`, `chaise_bureau`, `canape` 2×1, `table_reunion` 2×1, `plante`, …) | idem | bas-centre | y-sort |
| `machines_salon` | 24 tags (portes d'ascenseur ×6, ascenseurs ×6, distributeurs ×6, machines à café ×6) | 1×1 (portes/ascenseurs : 1×2 si plus hautes que larges — voir sidecar) | bas-centre | y-sort |

Règle z proposée pour Vibe 2 : **rendu par y d'ancre croissante** (avatars + objets mélangés), les objets `z: sol` d'abord ; la chaise des sièges reste un sprite séparé (consigne PR #10), l'avatar assis se dessine par-dessus.

## Tailles réelles mesurées (pour le placement)

- Tuile = 32 px ; hall = 1152×768 px monde, labo = 960×640 px.
- Avatar chibi affiché : **49×56 px** (frame 224×256, scale 56/256).
- Borne Command Arcade : boîte 32×32, sprite ~19×29 px (bbox 154×231 dans sa case 256).
- Spawn hall (576,640), porte sud (544,736) → labo ; sièges table `linux_lab:1` : (224,384) facing right, (352,384) facing left.

## Poids des exports (public/assets/sprites)

| Export | sheet.png (mesuré) | Contenu |
|---|---|---|
| `avatar_chibi` | 894 Ko | 6×6 frames 224×256 |
| `pnj_salon` | 2,09 Mo | 24 frames 256×256 (4 PNJ × 6) |
| `objets_arcade` | 2,11 Mo | 24 tags 256×256 |
| `mobilier_salon` | 1,91 Mo | 24 tags 256×256 |
| `machines_salon` | 2,10 Mo | 24 tags 256×256 |
| `borne_arcade` | 90 Ko | 1 case 256×256 |
| `avatar_chibi_emotes` | 2,02 Mo | 30 tags |

Sources + SHA-256 : `tools/salon_16dec_sources.json`. Manques : aucun pour le salon (les 5 planches Root Archmage + K.O. Root Tux restent à récupérer dans la Bibliothèque — hors lot salon).
