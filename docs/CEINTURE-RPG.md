# Ceinture du campus et progression — 18/12/2026

## Réseau routier (premier lot)
Le Root Café demeure le centre social et économique. Le Parc et le Parvis forment les accès à la ceinture extérieure, sans déplacer les portes du monde déjà en service. Les routes sont des cartes Tiled indépendantes, 40 × 28 tuiles de 32 px, et réemploient le tileset overworld et les props du parc existants.

| Route | Deux voisins de la boucle | Accès ville | Prolongement réservé |
|---|---|---|---|
| 02 — Dorsale du Nord | Ouest, Est | Parvis | Nord |
| 03 — Circuit du Levant | Nord, Sud | Parc | Est |
| 04 — Sentier des Daemons | Est, Ouest | Parc | Sud |
| 05 — Allée des Archives | Sud, Nord | Parvis | Ouest |

La Route 01 et les anciennes cartes restent intactes. Les limites extérieures sont volontairement fermées ; un futur lot ajoute une porte réciproque et un spawn à chaque carte concernée. Pas de téléportation depuis le menu. Le poster historique n'est pas encore redessiné. Tests : graphe réciproque, collision, chemin praticable et tour complet par le serveur.

## Cinq grades de maîtrise (direction validée par l'opérateur, développement à venir)
Les cinq lieux situés au-dessus du Root Café sont les cinq épreuves successives ; le tournoi reste libre. Ordre proposé :
1. Temple Linux — premier maître.
2. Temple Windows — deuxième maître.
3. Cathédrale du Noyau — troisième maître.
4. Cathédrale du Système — quatrième maître.
5. Sanctuaire du Scripteur Ultime — grade ultime.

Chaque grade a un adversaire choisi parmi les combattants du jeu existant. Avant de le défier, le joueur doit compléter une quête simple liée aux créatures des routes (ex. vaincre plusieurs créatures de la famille du maître). Victoire validée → grade et déblocage de l'épreuve suivante. Le sanctuaire clôt la chaîne ; une défaite conserve les grades acquis et autorise une nouvelle tentative. Identités des maîtres, quantités et récompenses à équilibrer dans un lot distinct. L'accès aux défis doit être validé côté serveur ; les routes restent explorables. Pas de verrouillage des anciennes portes tant que la progression n'est pas implémentée et testée.

## Économie initiale
Les victoires contre les créatures des routes financent les achats au café. Pas de scénario imposé : une boucle de jeu simple et autonome. Chaque victoire doit être validée par le résultat de notre moteur, attribuer ses crédits une seule fois, persister le solde et refuser les gains inventés par le client. Les livraisons restent en stock pour la suite : elles ne sont pas la boucle principale. Ne pas modifier le moteur, dégâts, commandes ou règles PvP. Le raccord serveur issu de la branche boutique est intégré : Fantôme BSOD (+6 crédits), Golem Rouille (+8 crédits), délai de 60 secondes par type après victoire ; deux rencontres par route et les deux postes existants du Parc et du Parvis. Les grades restent à développer. La recette intégrée doit vérifier le gain unique et les collisions.

## Remaster interface RPG
Carte d'orientation de la ceinture, position actuelle, points de rencontre indiqués sur le plan local. Le poster historique reste consultable. Écran de fin de chasse : gain et solde du portefeuille issus de la réponse serveur. Aucun changement de TableBattle, des dégâts ou des commandes.

Les quatre routes ont une identité visuelle différenciée à partir de l'atlas existant : Nord (sapins et statue), Est (arbres roses et fleurs), Sud (saules et verdure), Ouest (statues et piliers). Tracés, collisions, spawns et rencontres inchangés. Validation visuelle réelle encore nécessaire.
