# BIBLIOTHEQUE-PROPRE-V2 — base propre de tous les visuels

**Emplacement (GAMMA, hors Git)** : `C:\Users\azoth\Desktop\BIBLIOTHEQUE-PROPRE-V2\`
(2 zips du dossier de transfert décompressés le 17/12 : 482 fichiers, 2,0 Go)

Pourquoi hors Git : 744 Mo de PNG une fois dédupliqués — trop lourd pour l'historique Git
(le push bloque au-delà de ~25 min). La bibliothèque reste la **base de travail propre** sur GAMMA ;
le dépôt ne garde que l'index des empreintes (`tools/import_bibliotheque_v2.json`) et ce document.
Pour remettre les binaires dans Git plus tard : Git LFS, ou push ciblé quand la connexion le permet.

## Contenu (12 catégories, PNG RGBA déjà détourés proprement — plus de chroma-key/halos à faire)

| Dossier | Fichiers | Taille | Contenu |
|---|---:|---:|---|
| 01-avatars-joueurs | 96 | 329 Mo | avatars chibi par perso (enzo, jordy, julien, mika, nora, …) |
| 02-combattants | 212 | 921 Mo | planches de combat nettoyées par combattant (la grosse masse) |
| 03-objets-et-mobilier | 31 | 155 Mo | mobilier, bornes, machines |
| 04-tilesets-et-cartes | 25 | 123 Mo | tilesets + 2 fichiers .tmj de référence |
| 05-arenes-et-decors | 29 | 109 Mo | arènes et décors de salles |
| 06-interface | 24 | 62 Mo | HUD, écrans, icônes |
| 07-effets-vfx | 26 | 85 Mo | effets (20 planches à inspecter dans le moteur d'après le README) |
| 08-a-verifier | 12 | 51 Mo | 11 ressources ambiguës (dont planche Tux tronquée à la source) |
| 09-references | 4 | 156 Mo | références/maquettes — PAS des assets moteur |
| 10-audio | 9 | 43 Mo | 8 mp3 (déjà dans `public/assets/audio/`) |
| 11-documentation | 5 | 60 Ko | fiches/ordres de planches |
| 12-pnj-spectateurs | 6 | 24 Mo | PNJ/spectateurs |

Docs livrées : `README-BIBLIOTHEQUE-V2.md`, `RAPPORT-VERIFICATION-V2.md`, `INVENTAIRE-COMPLET.csv`
(correspondance source → destination, décisions de tri, empreintes).

## Règle d'utilisation

- Base propre pour tout nouveau dessin/découpage : ne plus partir des planches magenta de
  `assets-src/planches-violettes/` quand un équivalent nettoyé existe ici (compare par SHA-256
  et par nom de perso via `INVENTAIRE-COMPLET.csv`).
- On ne publie dans `public/` que les **exports réellement utilisés** par le jeu.
- `08-a-verifier` : à inspecter avant usage. `09-references` : jamais en moteur.
