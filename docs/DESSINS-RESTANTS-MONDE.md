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
- **Musiques** : huit MP3 existants ; les conserver pendant les changements visuels.
