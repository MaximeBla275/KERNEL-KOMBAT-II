# Plan des extérieurs · Root Café

Le dessin du 17 décembre donne la géographie et les noms, pas la grille de collision. La [carte originale versionnée](https://github.com/propann/KERNEL-KOMBAT-II/blob/d5a175c4d2fd527cbf438b2a60a0f7414fff7a5a/assets-src/planches-violettes/2026-12-17/carte-monde/Gemini_Generated_Image_31586b7c19f270fe.png) montre les mêmes repères que la version détourée remise ensuite. Le trait « Départ : Parc des Daemons » est un libellé de la carte d’origine ; **nouvelle partie : départ au Root Café**, puis le Parc devient la première sortie d’aventure. Ne pas déplacer le point d’apparition pour coller à cet ancien libellé.

| Repère du dessin | Déjà accessible dans le monde en ligne | Travail à faire |
| --- | --- | --- |
| Root Café et Carrefour central / tournoi | `central_hall` (départ, trois duels à deux) et `arena` par sa porte nord | Extérieur de jonction propre et identifiable ; conserver les accès et les sièges |
| Route 01 · Champ de Bugs et Parc des Daemons, sud-ouest | `central_hall ↔ park` ; tuiles d’herbe, d’eau et de sentiers dans `overworld.tsj` | Habiller et signaler le chemin depuis le Café, avec un pont praticable et un retour clair |
| Terres du logiciel libre, Temple Linux et Cathédrale du Noyau, ouest | `park ↔ temple_linux ↔ cathedrale_linux` | Rendre les étapes et le Pont de la Compilation lisibles ; réutiliser les façades et tuiles disponibles |
| Empire propriétaire, Temple Windows et Cathédrale du Système, est | `park ↔ temple_windows ↔ cathedrale_windows` | Différencier l’ambiance, poser l’Avenue du Registre et le Pont du Runtime selon la géographie du plan |
| Escalier de la Syntaxe et Sanctuaire du Scripteur Ultime, nord | `cathedrale_linux ↔ sanctuaire` pour l’instant | Préparer la vraie montée depuis le centre sans supprimer l’accès existant tant que la nouvelle liaison n’est pas validée. Le boss actuel est décoratif |
| Hall technique, labo, parvis et mine | `park ↔ hall ↔ parvis ↔ mine`, `hall ↔ linux_lab` | Garder comme parcours secondaires, sans bloquer leur retour |

## Tuiles et intégration

- **Branchées aujourd’hui.** `campus-sol.tsj` sert au Parc et aux quatre routes connectées. Il réassemble les textures d’origine en herbe, bordures de chemin, pavés, rives et planches de pont, sur la grille de 32 px. L’Expédition conserve ses tuiles d’exploration. Le parvis et la mine utilisent `rpg-terrain.tsj`, le Café `central_building.tsj`, les temples, les cathédrales et le sanctuaire `cathedrale.tsj`.
- **En réserve :** six planches 32 × 32 sous `assets-src/planches-violettes/2026-12-17/maps/` (Parc, bâtiment central, deux temples, deux intérieurs de cathédrale). Les façades et terrains du campus sont aussi sous `assets-src/exterieur-16dec/`.
- **Réserve BIBLIOTHEQUE-PROPRE-V2 :** repérage fait côté Drive : parc/nature, eau et quais, bâtiments et toitures, intérieurs, mobilier. Choisir par rôle et vérifier le découpage et l’empreinte avant remplacement ; pas de copie globale.
- Le lecteur du navigateur charge le premier tileset d’une carte. Garder **un atlas par salle** pour ce lot ; si plusieurs familles de tuiles sont nécessaires, les réunir dans cet atlas, avec des GID vérifiés. Ne jamais coller le plan illustré comme sol jouable.
- **Premier lot à jouer :** Café → Route 01 / Champ de Bugs → Parc → retour Café. Conserver les portes, la collision, les trois bornes, le solo direct et les musiques. Tester à deux navigateurs que le trajet isole les bonnes salles et qu’aucun seuil vert ne bloque le retour. Rejouer `python3 tools/validate_world.py` et la CI.
- Ensuite : deux parcours de faction, puis Sanctuaire. La progression, les rencontres par commandes Linux/Windows et le boss restent des lots distincts ; les combats appartiennent au moteur existant et non aux décorations de carte.

## Mobilier extérieur placé

Le Parc a déjà ses bancs, lampes, jardinières, fontaine et tables de pique-nique. La réserve extérieure contient aussi la table ronde et le parasol. Les nouvelles planches complètent ces pièces avec des profils et des accessoires destinés aux abords du Café, au parvis et aux haltes des routes.

| Zone | Planche | Contenu |
| --- | --- | --- |
| Terrasse du Root Café | [terrasse-root-cafe.png](../assets-src/planches-violettes/2026-12-19/exterieur/terrasse-root-cafe.png) | Chaise bistrot et banc de profil, chevalet de menu, chauffage de terrasse, pare-vent et desserte à plateaux. |
| Parvis et routes | [mobilier-parvis-routes.png](../assets-src/planches-violettes/2026-12-19/exterieur/mobilier-parvis-routes.png) | Range-vélos, station de réparation vélo, panneau directionnel, abri de repos, angle de garde-corps et borne de recharge. |

Les planches PNG RGBA mesurent 1536 × 1024 px avec des cases de 256 × 256 et l’ancre bas-centre (128,236). La première rangée présente la variante orientée vers la droite ou le retour droit du meuble, la deuxième sa variante gauche. Les rangées 3 et 4 sont libres. L’[index](../assets-src/planches-violettes/2026-12-19/exterieur/INDEX.json) indique les cadres, empreintes et emprises au sol indicatives.

Les six éléments de terrasse sont en place dans le Parc, près de la façade du Café. Le parvis reçoit le range-vélos, la station de réparation, la borne de recharge et l’angle de garde-corps. La Route 04 reçoit le panneau et l’abri. L’abri et le garde-corps utilisent des emprises séparées pour les pieds, le banc et les traverses. Le toit de l’abri laisse le passage libre. Les tests de navigation vérifient les trajets depuis chaque point d’apparition vers les portes et les rencontres.

## Raccord du Café et du Parc

L’intérieur reprend le cadrage extérieur de 960 × 600 px et la même hauteur de sprite pour l’avatar. Le seuil visible du Café déclenche l’entrée depuis le Parc, et la sortie place le joueur sur le chemin devant la façade. Le chemin central rejoint l’axe ouest-est, les embranchements des temples et les passages vers les ponts au sud. La terrasse est pavée en retrait du chemin principal. Les bancs, lampes et haies du Parc ont des largeurs explicites en pixels monde.

Le poster indique la direction des secteurs. Les connexions plus éloignées, dont l’Escalier de la Syntaxe, restent à aligner sur une carte jouable.
