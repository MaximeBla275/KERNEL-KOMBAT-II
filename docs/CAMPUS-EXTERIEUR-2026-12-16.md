# Parvis du campus

De gauche à droite, la **cathédrale Linux** en pierre sombre à flèches et vitraux verts et ambrés, le **bâtiment du salon de jeux** bas et large en brique, puis la **cathédrale Wingoxa** claire à couronnement étagé et vitraux cyan. Le même dallage relie les trois portes. Les seuils ont trois tuiles de large et reprennent les gris lavande et les accents lumineux du salon.

[Aperçu du parvis assemblé](images/parvis-assemble.png)

## Fichiers d’art

| Pièce | Dimensions et format |
|---|---|
| Sol et maçonnerie | [exterieur-32.png](../assets-src/exterieur-16dec/exterieur-32.png) et [exterieur-32.tsj](../assets-src/exterieur-16dec/exterieur-32.tsj), 64 tuiles de **32 × 32 px**, atlas 256 × 256 px, zéro marge et espacement |
| Cathédrale Linux | [cathedrale-linux.png](../assets-src/planches-violettes/2026-12-16/exterieur/cathedrale-linux.png), flèches, portail gothique, rosace, lanternes et mobilier du parvis |
| Bâtiment central | [batiment-salon.png](../assets-src/planches-violettes/2026-12-16/exterieur/batiment-salon.png), verrière, auvent lumineux, fenêtres d’arcade et mobilier extérieur |
| Cathédrale Wingoxa | [cathedrale-wingoxa.png](../assets-src/planches-violettes/2026-12-16/exterieur/cathedrale-wingoxa.png), couronnement étagé, portail géométrique, balustrades, consoles et luminaire cyan |

Chaque planche source fait **1536 × 1024 px**, soit une grille 6 × 4 de cases **256 × 256 px**. Les trois PNG utilisent un fond transparent et une ligne de pied à 236 px. L’index [sources.json](../assets-src/exterieur-16dec/sources.json) identifie les **72 pièces** et donne les empreintes des planches. Les illustrations originales ont été produites avec ImageGen d’après la perspective du salon, puis recalées sur la grille et exportées avec leur canal alpha.

Les trois dossiers dans [sprites](../assets-src/exterieur-16dec/sprites/) contiennent les atlas transparents, les manifestes de sprites et emprises au format du salon. Les cases de 128 px y servent à stocker les pièces. Les emprises du monde restent en tuiles de 32 px, avec un ancrage bas-centre.

## Carte de montage

Ouvrir [parvis.tmj](../assets-src/exterieur-16dec/parvis.tmj) dans Tiled en gardant les fichiers voisins aux mêmes emplacements. Cette carte de **60 × 24 cases** assemble les trois bâtiments, le parvis et les accessoires. Elle utilise `ground`, `walls`, `collision` masqué et `objects` comme le salon. Les pièces de façade sont des objets Tiled avec tags de sprites. La planche de sol occupe les GID 1 à 64, et les façades objet ont leurs trois références externes au-delà. Les 3 seuils et le point d’arrivée sont reliés sur la grille de collision.

## Extension RPG jouable

Le [campus agrandi](images/campus-rpg.png) mesure 96 × 46 tuiles. Il entoure le parvis avec le jardin à l’ouest, le quartier technique à l’est et un pont franchissant le canal au sud. La forêt s’étend au nord-ouest et l’accès à la [mine](images/mine-rpg.png) se trouve au nord-est. La sortie nord du salon débouche sur le campus. Le bâtiment central permet de revenir au salon et la mine a son propre passage dans les deux sens. Les deux cathédrales restent des repères extérieurs.

- [Planche extérieure découpable](../assets-src/exterieur-16dec/monde-tuiles-32.png), 128 pièces de 32 px.
- [Planche forêt et mine découpable](../assets-src/exterieur-16dec/biomes-tuiles-32.png), 64 pièces de 32 px.
- [Carte du campus](../assets-src/exterieur-16dec/campus-rpg.tmj) et [carte de la mine](../assets-src/exterieur-16dec/mine-rpg.tmj).

Les 16 premiers motifs de chaque famille de raccords sont ordonnés par masque de voisinage nord = 1, est = 2, sud = 4 et ouest = 8. Le sol, la maçonnerie, les chemins, les rails et les berges restent éditables dans Tiled. Les pièces à poser ont des bords transparents dans les planches de raccord.

Pour reproduire les exports avec Pillow, lancer les générateurs dans l’ordre suivant. Le dernier installe le campus et la mine dans les ressources du jeu et pose la porte nord du salon.

```sh
python tools/make_campus_exterior.py
python tools/make_campus_facades.py
python tools/make_outdoor_world.py
python tools/make_rpg_biomes.py
python tools/make_parvis_runtime.py
```
