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

La première implémentation est décrite ci-dessous.

## Premier lot jouable

- **48 dessins** découpés à partir de la planche validée dans un seul atlas transparent. **8 produits** activés : café, thé, eau, jus, ramen, sandwich, pomme et beignet. Les autres restent prêts graphiquement, mais hors vente.
- Un compte existant ou neuf démarre avec **25 crédits du jeu**. Approcher du comptoir du Root Café, puis choisir « Parler au comptoir ». Aucun moyen de paiement ni achat réel.
- Cinq objets sont placés sur des cases libres du **Parc des Daemons** et du **Parvis**, en ligne. L’objet disparaît pour le compte qui le ramasse, sans priver les autres joueurs. La Route 01 solo est indépendante des comptes et n’alimente pas cet inventaire en ligne.
- Le serveur reprend la position du joueur connecté, le prix du catalogue et l’objet de la carte. Solde, quantités et ramassages sont sauvegardés ensemble dans le stockage atomique des comptes. Aucun champ libre du client ne peut définir un prix ou une quantité. Débit refusé si la sauvegarde échoue, si le joueur est trop loin ou assis.
- Le menu **Inventaire** affiche les quantités. Pas de consommation, de bonus, de gain de crédits ni de changement des duels dans ce lot.

Regénération à partir de la planche d’origine : `python tools/cut_root_cafe_food.py /chemin/planche.png`. Le script vérifie le SHA-256, l’absence de chevauchement visible et conserve la transparence.

## Habillage du comptoir et du sac

La carte du café et les provisions partagent les mêmes sprites 64 px sans lissage.
Boissons et snacks sont séparés ; les cartes affichent le prix en crédits du jeu,
la quantité déjà détenue ou le solde insuffisant. La confirmation d’achat reste
visible en haut de la carte. Quatre colonnes sur PC, deux sur téléphone.
Aucun changement des prix, des sauvegardes ni des effets en combat.

## Revendre au barista

Le sprite `pnj_salon/pnj_barista` signale le comptoir sur la carte, sans nouveau
dialogue IA ni nouveau dessin. Depuis le comptoir, **Acheter** ouvre le catalogue
et **Vendre** montre le contenu revendable du sac. Prix de reprise : la moitié
du tarif d’achat, arrondie à l’inférieur (ramen : 9 → 4, pomme : 3 → 1).
Un objet ramassé peut être revendu, mais le ramassage ne se réactive jamais.
L’achat-revente réduit le solde ; la revente ne crée pas de stock partagé ni de
transaction en argent réel. Aucun paiement, avantage de combat ou transfert entre
joueurs. Le serveur fixe le prix et enregistre crédit et retrait ensemble, même
si deux onglets essaient de vendre le dernier exemplaire.

## Boucle de démo : route → combat → comptoir

- Fantôme BSOD dans l’allée nord du Parc (6 crédits) et Golem Rouillé au Parvis (8).
  S’approcher et choisir **Combattre**. Le jeu réutilise le moteur d’arène contre
  un adversaire joué par le serveur. Les commandes restent des actions de jeu.
- Seul un K.O. victorieux paie. Fuite, délai écoulé et défaite ne rapportent rien.
  Le même monstre récupère une minute après une victoire, par compte. Aucun
  transfert entre comptes ou entre l’aventure hors ligne et le portefeuille en ligne.
- Le serveur ouvre le combat à proximité, vérifie la position et calcule les
  dégâts. La sauvegarde enregistre récompense et délai ensemble, sans endpoint
  permettant de déclarer soi-même un résultat. Le même portefeuille paie le barista.
- **En réserve** : la livraison du jour reste dans le commit
  `dbd4e4ed20591de75aa8b4c0f2e0b8bfeb2a7118`, retirée de la boucle jouable.
  Pas de scénario imposé dans la démo.
