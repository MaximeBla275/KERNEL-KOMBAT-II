# Salon — sol et planches de décor du 16 décembre 2026

Le hall plaçait 124 dalles sur 864 cases et le labo 85 sur 600. Les cases 0 du calque `ground` expliquaient les bandes du fond noir. La planche architecturale du 15 décembre et la vue de l’atelier Linux aux néons ambrés donnent les motifs à reprendre : céramique gris lavande, couvre-murs indigo, brique chaude, tapis bleu nuit liserés or et balises ambrées.

| Famille | Disponible dans le dépôt | Complément de ce lot |
|---|---|---|
| Sol et passages | Segments extraits de la planche architecturale, un calepinage provisoire sur les deux cartes | Dalles pleines, raccords sur quatre côtés, angles, seuils et balises, tapis composables et grilles |
| Architecture | Portes, ascenseurs, fenêtres, piliers, appliques dessinées dans les fonds | Plinthes détachées, extrémités de murs, tuyauterie cuivre, goulottes et garde-corps |
| Atelier | Racks, postes de travail, meubles, deux inventaires Linux et matériel | Établi vide et outillage détachable, brassage, microscopie, électronique de banc et imprimante 3D |
| Détente et arcade | Bornes, flippers, distributeurs, présentoirs, plantes et mobilier | Jardinières en tronçons, balisage, vitrine de lots et accessoires de circulation |

## Sol en jeu

`public/assets/maps/tilesets/salon.png` mesure **256 × 192 px**, avec **48 cases de 32 × 32 px**, 8 colonnes, zéro marge et zéro espacement. Son descripteur est `salon.tsj`. Le hall mesure 36 × 24 cases et le labo 30 × 20.

| GID à partir de 1 | Usage |
|---|---|
| 1–3, 5–6 | Cinq variantes de dalle avec les mêmes joints et le même chanfrein |
| 4 | Marqueur de collision du calque masqué, propriété `collides` |
| 7–8 | Balises de passage, faible et forte |
| 9–12 | Pieds de mur, ordre nord, est, sud, ouest |
| 13–16 | Angles au sol, ordre nord-est, sud-est, sud-ouest, nord-ouest |
| 17–19, 20–22 | Seuil horizontal gauche/centre/droite, vertical haut/centre/bas |
| 23–24, 34 | Grilles dans les deux orientations, trappe de service |
| 25–33 | Tapis 3 × 3, lisible par rangées, milieu répétable |
| 35–36 | Mur éclairé nord et sud |
| 37–40, 41–44 | Murs droits et angles, même ordre que les pieds de mur |
| 45–48 | Montants éclairés des seuils nord et sud |

Les deux ouvertures de porte utilisent les deux cases praticables existantes. Les dalles, tapis et balises se trouvent sur `ground`, les briques et montants sur `walls`. La comparaison structurée avec la base Git vérifie le calque `collision` et les objets à l’identique. `tools/make_salon_floor.py` reproduit le tileset, les données de décor des cartes actuelles et les rendus à taille réelle.

- [Hall](images/sol-salon-hall.png)
- [Salle Linux](images/sol-salon-linux_lab.png)

## Planches préparées pour la découpe

Les trois PNG sont dans `assets-src/planches-violettes/2026-12-16/`. Chaque planche mesure **1536 × 1024 px**, soit **6 × 4 cases de 256 × 256 px**. Chaque case contient une pièce isolée sur fond magenta pur. Le pied du dessin est calé sur la limite `y = 236` dans sa case et centré sur `x = 128`. Les coordonnées et noms des 72 pièces, ainsi que les SHA-256 des trois fichiers, sont dans `salon-decoupe.json`.

## Décors placés

Le hall sépare le coin arcade du coin détente. Les jardinières, les vitrines et les objets de jeu occupent les zones latérales. Les balises encadrent la sortie. Dans le labo, les deux tapis de duel ont chacun un établi, avec des instruments différents. Le long des murs restent le brassage réseau, l’outillage et l’imprimante 3D.

Les 39 placements utilisent 34 dessins. `tools/make_salon_decor.py` produit les trois atlas transparents `salon_architecture`, `salon_atelier` et `salon_accessoires` depuis l’index source et vérifie les empreintes des planches. Les cases des sources font 256 px et les découpes sont empaquetées par cases de 96 px à partir de leurs pixels utiles. À l’écran, chaque sprite garde ses proportions et se cale au bas de son emprise sur la grille de 32 px. La caméra charge les atlas référencés par les objets de la salle.

Les objets ajoutés sont décoratifs. Les accès, les sièges et les collisions utilisent les données d’origine. Les autres pièces restent disponibles dans les planches sources.

- [Hall décoré en jeu](images/decor-salon-hall.png)
- [Atelier Linux en jeu](images/decor-salon-linux.png)
