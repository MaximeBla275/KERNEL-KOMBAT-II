# Planches RPG à importer

Le [registre SHA-256](index-import-sha256.json) contient les chemins relatifs, dimensions, grilles et ancres de chaque PNG. Chaque planche est un fichier distinct de 1536 × 1024 px. Les fichiers sources sont déposés ici pour l’import par empreinte. Les lots déjà livrés restent dans leurs emplacements.

| Ordre | Lieu | Planches |
|---|---|---|
| 1 | Parc | [Tuiles opaques](maps/parc/parc-tuiles.png), [objets transparents](sprites/parc/parc-props.png) |
| 2 | Bâtiment central | [Tuiles opaques](maps/batiment-central/batiment-central-tuiles.png), [objets transparents](sprites/batiment-central/batiment-central-props.png) |
| 3 | Temple Linux | [Tuiles opaques](maps/temple-linux/temple-linux-tuiles.png), [objets transparents](sprites/temple-linux/temple-linux-props.png) |
| 3 | Temple Windows | [Tuiles opaques](maps/temple-windows/temple-windows-tuiles.png), [objets transparents](sprites/temple-windows/temple-windows-props.png) |
| 4 | Cathédrale Linux, intérieur | [Tuiles opaques](maps/cathedrale-linux-interieur/cathedrale-linux-interieur-tuiles.png), [objets transparents](sprites/cathedrale-linux-interieur/cathedrale-linux-interieur-props.png) |
| 4 | Cathédrale Windows, intérieur | [Tuiles opaques](maps/cathedrale-windows-interieur/cathedrale-windows-interieur-tuiles.png), [objets transparents](sprites/cathedrale-windows-interieur/cathedrale-windows-interieur-props.png) |
| Hors priorité | Extérieur, forêt et mine | [Mobilier extérieur](sprites/exterieur/mobilier-exterieur-props.png), [forêt](sprites/foret/foret-props.png), [planche de mine détourée](sprites/mine/mine-props-detoures.png) |

Les six planches de tuiles ont 48 colonnes et 32 lignes de tuiles 32 × 32 px, sans marge. Chaque famille occupe huit colonnes. Le fichier `.tsj` attenant déclare les éléments bloquants et, pour le parc et le bâtiment central, les animations de l’eau et du néon. Les objets occupent 6 × 4 cases de 256 × 256 px et sont calés bas-centre en (128, 236). La table de duel et l’estrade ont des emprises prévues de 6 × 3 et 8 × 5 tuiles.

| Boss | Planche | Cases actives |
|---|---|---|
| Root Archmage | [Attaques](personnages/root-archmage/root-archmage-attaques.png) | 36, grille 6 × 6, 128 px, pieds à y = 120, orientation droite |
| Root Archmage | [Marche RPG](personnages/root-archmage/root-archmage-marche-rpg.png) | 24, grille 6 × 4, 256 px |
| Root Archmage | [Réactions RPG](personnages/root-archmage/root-archmage-reactions-rpg.png) | 24, grille 6 × 4, 256 px |
| Root Archmage | [Portraits](personnages/root-archmage/root-archmage-portraits.png) | 12, grille 4 × 3, 256 px |
| Root Archmage | [Effets](personnages/root-archmage/root-archmage-effets.png) | 24, grille 6 × 4, 128 px, centre en (64, 64) |
| Root Tux | [K.O. allongé](personnages/root-tux/root-tux-ko-allonge.png) | 12, grille 6 × 2, 128 px, pied de pose à y = 120, orientation droite |

Les grilles actives des boss commencent à l’origine du PNG. La marche RPG est rangée du haut vers le bas selon les directions bas, haut, gauche et droite. Les dessins des props et des boss ont été produits avec ImageGen d’après les références du jeu, puis recalés sur leurs gabarits. La planche de mine reprend le fichier sélectionné pour le détourage. Aucun avatar facultatif n’est inclus dans ce lot.
