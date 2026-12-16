# KERNEL KOMBAT II — Tileset hall 16/12 (Vibe 1)

Branche `tache/tileset-hall-16dec` depuis `deploy/coolify @ 767fdab`.

Nouveau tileset **`public/assets/maps/tilesets/hall.png` (256×64, 8×2 tuiles de 32 px) + `hall.tsj`**.
Même échelle que `prov` (32 px). `hall.tmj` / `linux_lab.tmj` / `WorldView.tsx` **non modifiés** :
gid 1 = sol, gid 2 = mur, gid 4 = collision (id 3, `collides=true` repris de `prov.tsj`) — la carte fonctionne telle quelle,
`prov.png`/`prov.tsj` conservés en secours. Vibe 2 branche en changeant `tilesets[0].source` dans le .tmj et peut placer les nouveaux gids (angles, seuils, sols variants).

Source : planche architecturale violette du stock 15/12, copiée dans `assets-src/planches-violettes/2026-12-15/` (hors public/).

Aperçus : `docs/images/tileset-hall-strip.png` (planche étiquetée), `docs/images/tileset-hall-preview.png` (hall.tmj rendu 1:1 avec le nouveau tileset).

## Table de correspondance

| gid | id | nom | source (case 96px de la planche) | usage |
|---|---|---|---|---|
| 1 | 0 | `sol_carrelage_clair` | planche architecturales case 96px (0, 0) (sous-tuile auto la plus pleine) | sol principal (hall.tmj gid 1) |
| 2 | 1 | `mur_sombre_appliques` | planche architecturales case 96px (0, 1) (sous-tuile auto la plus pleine) | mur principal (hall.tmj gid 2) |
| 3 | 2 | `sol_carrelage_sombre` | planche architecturales case 96px (1, 0) (sous-tuile auto la plus pleine) | sol secondaire |
| 4 | 3 | `collision` | prov.png (repris) | collision (hall.tmj gid 4, propriété collides conservée) |
| 5 | 4 | `sol_parquet` | planche architecturales case 96px (2, 0) (sous-tuile auto la plus pleine) | sol bois |
| 6 | 5 | `seuil_lumineux` | planche architecturales case 96px (0, 3) (sous-tuile auto la plus pleine) | seuil/entrée |
| 7 | 6 | `mur_brique` | planche architecturales case 96px (1, 1) (sous-tuile auto la plus pleine) | mur brique |
| 8 | 7 | `mur_marbre` | planche architecturales case 96px (2, 1) (sous-tuile auto la plus pleine) | mur marbre |
| 9 | 8 | `sol_plaque_rivets` | planche architecturales case 96px (3, 0) (sous-tuile auto la plus pleine) | sol tech |
| 10 | 9 | `sol_grille_metal` | planche architecturales case 96px (4, 0) (sous-tuile auto la plus pleine) | sol métal |
| 11 | 10 | `sol_marbre` | planche architecturales case 96px (5, 0) (sous-tuile auto la plus pleine) | sol marbre |
| 12 | 11 | `angle_exterieur` | planche architecturales case 96px (0, 2) (sous-tuile auto la plus pleine) | coin/angle extérieur |
| 13 | 12 | `angle_interieur` | planche architecturales case 96px (2, 2) (sous-tuile auto la plus pleine) | angle intérieur |
| 14 | 13 | `pilier` | planche architecturales case 96px (5, 2) (sous-tuile auto la plus pleine) | pilier |
| 15 | 14 | `porte_ouverte` | planche architecturales case 96px (2, 3) (sous-tuile auto la plus pleine) | porte/seuil ouvert |
| 16 | 15 | `baie_neon` | planche architecturales case 96px (3, 1) (sous-tuile auto la plus pleine) | baie néon |

Générateur : `tools/make_hall_tileset.py`.