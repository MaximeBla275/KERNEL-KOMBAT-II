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

Chaque planche source fait **1536 × 1024 px**, soit une grille 6 × 4 de cases **256 × 256 px**. Les trois PNG utilisent le fond magenta pur et une ligne de pied à 236 px. L’index [sources.json](../assets-src/exterieur-16dec/sources.json) identifie les **72 pièces** et donne les empreintes des planches. Les illustrations originales ont été produites avec ImageGen d’après la perspective du salon, puis recalées sur la grille et détourées par couleur de fond exacte.

Les trois dossiers dans [sprites](../assets-src/exterieur-16dec/sprites/) contiennent les atlas transparents, les manifestes de sprites et emprises au format du salon. Les cases de 128 px y servent à stocker les pièces. Les emprises du monde restent en tuiles de 32 px, avec un ancrage bas-centre.

## Carte de montage

Ouvrir [parvis.tmj](../assets-src/exterieur-16dec/parvis.tmj) dans Tiled en gardant les fichiers voisins aux mêmes emplacements. Cette carte de **60 × 24 cases** assemble les trois bâtiments, le parvis et les accessoires. Elle utilise `ground`, `walls`, `collision` masqué et `objects` comme le salon. Les pièces de façade sont des objets Tiled avec tags de sprites. La planche de sol occupe les GID 1 à 64, et les façades objet ont leurs trois références externes au-delà. Les 3 seuils et le point d’arrivée sont reliés sur la grille de collision.

Cette livraison s’arrête au montage des extérieurs. Le lien depuis le salon et les destinations à l’intérieur des cathédrales restent des étapes de raccordement distinctes. Les fichiers de façade suivent la PR #16 sur les deux cathédrales, avec le nom Wingoxa pour celle de droite.

Pour reproduire les exports, exécuter `python tools/make_campus_exterior.py` puis `python tools/make_campus_facades.py` avec Pillow.
