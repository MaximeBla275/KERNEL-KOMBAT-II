# Nourriture et boutique du Root Café

La planche approuvée le 17/12/2026 contient **48 sprites** en 8 colonnes et
6 rangées. Source : `Gemini_Generated_Image_d9bed494ddb5b260.png` (2048 × 1365,
RGBA transparent, SHA-256 `edcee6375cd8f1f5d8036c7c354f109bb3d46b85c7f75af7c9d502839fd20286`).
La planche source reste dans la bibliothèque. N’utiliser que ces dessins
pour ce lot ; ne pas récupérer les icônes depuis une maquette.

## Catalogue graphique (gauche à droite)

| Ligne | Famille | Visuels à découper |
| --- | --- | --- |
| 1 | Café et boissons chaudes | Café, espresso, gobelet à emporter, maté, café glacé, thé, thermos, mug du Noyau |
| 2 | Boissons | Canette rouge, canette électrique verte, canette bleue, canette orange, eau, soda, jus d’orange, fiole grise |
| 3 | Potions | Potion verte ronde, cruche verte, élixir vert, fiole bleue, potion-cœur, potion spirale, miel, capsule du Noyau |
| 4 | Plats | Ramen, soupe miso, riz, soupe à emporter, bento, ragoût, nouilles à emporter, curry |
| 5 | Snacks salés | Pizza, sandwich, burger, wrap, brochettes, hot-dog, frites, raviolis |
| 6 | Fruits et desserts | Barre énergétique, chocolat, pomme, bananes, pastèque, fruits rouges, fraisier, beignet |

## Première boucle de jeu à livrer

- Mettre la boutique au comptoir du Root Café. Y vendre avec une monnaie de jeu, sans achat réel.
- Placer quelques snacks et boissons sur des cases accessibles du Parc des Daemons et de la Route 01 ; les mêmes références doivent pouvoir être proposées en boutique. Garder les potions rares pour des emplacements choisis.
- Achat et ramassage alimentent le même inventaire du personnage. Côté multijoueur : validation de la proximité, du prix, du stock et de la possession côté serveur ; écriture atomique du solde et de la quantité ; les tentatives répétées ne dupliquent pas un ramassage. Les autres joueurs ne partagent pas les objets du compte.
- Priorité : produire l’atlas découpé, puis tester ramassage → inventaire et achat → inventaire → reconnexion. Afficher des quantités, pas une simple collection de vignettes. Effets de nourriture hors duel classé, aucun avantage en PvP ; prix, gains et effets à équilibrer dans un lot distinct.
- Recette attendue : achat valide, fonds insuffisants, tentative d’interaction à distance, second ramassage rejeté, état conservé après reconnexion et redémarrage, ancien compte compatible, mobile et clavier.

Ce document référence les sprites ; il n’active ni la boutique, ni le ramassage ni la consommation.
