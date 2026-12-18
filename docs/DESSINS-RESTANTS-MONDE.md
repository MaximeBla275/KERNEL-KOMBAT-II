# Dessins du monde : à produire ou simplement à brancher

Inventaire ciblé du candidat Root Café (dépôt et registre d’import du 17/12).
Il ne recense pas les nouveautés éventuellement encore dans Drive ou sur GAMMA.
Avant une commande de dessin, comparer par SHA-256 avec `BIBLIOTHEQUE-PROPRE-V2`.
Les sources restent hors de `public/` ; n’y exporter que les sprites utilisés.

## À produire seulement si aucune variante n’existe dans la bibliothèque

| Priorité | Dessin | Gabarit et usage |
| --- | --- | --- |
| 1 | Enseignes d’extérieur : **Boutique**, **Root Café**, directions **Route 01 / Parc / Parvis** | Une seule planche transparente : cases 256×256, ancre bas-centre (128,236), sans ombre débordante ; silhouettes lisibles au rendu 32–64 px. À poser sur les futurs commerces et carrefours, pas à la place du comptoir actuel. |
| 2 | Portrait du barista pour le dialogue (neutre, sourire, merci, désolé) | Quatre poses sur une rangée transparente, même tenue que `pnj_salon/pnj_barista`. Accessoire facultatif : tasse. Le sprite de comptoir existe déjà : ne pas redessiner son corps, ni une animation de marche. |
| 3 | Petits retours pixel art de l’économie | Une ligne de quatre pictos transparents : crédit, achat, revente, sac plein. Lire la silhouette à 16 px. Les icônes actuelles restent utilisables. |

Rien de cette liste ne bloque l’achat ou la vente. Pas de nouvelle planche de
marchand générique tant que les silhouettes déjà présentes dans `pnj_salon`
et `pnj_campus` n’ont pas été essayées dans les prochains lieux.

## Root Café : planche des murs gauche et droit

Les objets de face déjà intégrés restent en place. Il manque des **vues de profil ou de trois-quarts dans la même perspective que le salon**, pour meubler les murs latéraux sans donner l’impression que le meuble flotte ou coupe le passage.

| Priorité | Objet | Variantes à dessiner |
| --- | --- | --- |
| 1 | Banquette murale | Appui au mur gauche, assise vers la droite ; appui au mur droit, assise vers la gauche. |
| 1 | Étagère à tasses et livres | Deux vues latérales avec la fixation du bon côté. |
| 1 | Applique chaude | Gauche et droite, petite et lisible. Halo facultatif sur une case séparée. |
| 2 | Fenêtre ou hublot | Gauche et droite, dans la profondeur du mur. |
| 2 | Cadre, affiche ou plaque Root Café | Gauche et droite ; ne pas inverser le texte ou le logo en miroir. |
| 2 | Jardinière murale | Deux attaches latérales, feuilles vers l’intérieur de la salle. |

**Gabarit :** PNG 1536×1024, grille 6×4 de 256×256. Même ordre des six objets sur les deux premières rangées : rangée 1 = **mur gauche, visible depuis le centre à droite** ; rangée 2 = **mur droit, visible depuis le centre à gauche**. Rangées 3 et 4 libres pour variantes ou halo. Alpha transparent préféré, magenta pur en secours, pas de décor ni de mur peint derrière le sprite. Même palette bois/laiton que le café.

**Placement et collision :** indiquer le point de fixation des objets suspendus (aucune collision au sol). Garder les pieds et la base du banc lisibles, cible bas-centre (128,236), et noter son emprise réelle au sol ; elle seule doit bloquer. Ne pas élargir le dessin jusqu’aux portes ou aux zones de siège. Vérifier les planches de la bibliothèque avant de redessiner.

## Déjà dessinés : ne pas refaire

- **Root Café** : barista, comptoir, machine à café, vitrine, borne double et
  48 sprites de provisions (8 références branchées, les autres en réserve).
- **Parc, bâtiment central, deux temples et deux intérieurs de cathédrale** :
  tuiles et accessoires inventoriés dans le [lot du 17/12](../assets-src/planches-violettes/2026-12-17/README.md).
  Vérifier les correspondances export → carte, puis placer les accessoires
  à l’endroit prévu : un source importé n’est pas automatiquement rendu dans le jeu.
- **Root Archmage et Root Tux** : les cinq planches de l’Archmage et le K.O.
  allongé de Root Tux sont dans le [lot du 17/12](../assets-src/planches-violettes/2026-12-17/README.md).
  Découpage, contrôles et raccordement restent distincts du dessin ; pas de
  déblocage automatique.
- **Route 01** : la planche exportée `mechants_route` contient déjà six familles
  de cinq images, dont Buffer Overflow, Rootkit Stealth et Cron Demon.
  À relier aux rencontres et au KernelDex avant de produire d’autres monstres.
- **Musiques** : conserver les MP3 du candidat pendant les changements visuels.
