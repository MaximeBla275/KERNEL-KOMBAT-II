# Rafraîchissement du casting visible dans le RPG

Une entrée par personnage. Ne pas remplacer un portrait, un atlas du salon ou un combattant d’arène par effet de bord. Vérifier le sprite rendu par le jeu, pas seulement la présence de sa PNG.

## 01 · Enzo, avatar du joueur dans l’Expédition

- Avant : l’Expédition chargeait toujours le même chibi, même quand un compte avait choisi Enzo.
- Après : le jeu lit l’avatar choisi par le compte. Enzo utilise le nouveau dessin transparent (bonnet rouge et casque). Les autres profils réutilisent leur atlas de salon existant, sans remplacement de fichiers. Si l’image d’Enzo échoue, l’ancien atlas Enzo, puis le chibi, restent des replis. Le choix séparé du combattant d’arène et les collisions ne changent pas.
- Sources : BIBLIOTHEQUE-PROPRE-V2 / 01-avatars-joueurs / enzo, fichiers enzo-idle.png et enzo-marche.png. Les deux originaux restent dans la bibliothèque. SHA-256 : f2a9940572a6d8a32707733407aefbd679931ff57ac83527cc75880d81ef4b3e et 2267f29d7e7141c6e495dfd63e7ec09ddca82bcb08895582a78cbf82ccc9b3e1 (correspondent au registre d’import).
- Export : public/assets/sprites/rpg_enzo ; 20 cases 80×80, quatre directions, repos fixe par direction, quatre poses de marche, pied à 76/80. Les marges de découpe suivent les images réelles : une grille uniforme coupait les pieds de la première rangée. Aucune régénération, aucun nouveau détourage automatique.
- Refaire depuis les originaux avec : python3 tools/make_rpg_enzo.py --idle enzo-idle.png --walk enzo-marche.png

## 02 · Nino, avatar du joueur dans l’Expédition

- La planche dédiée au RPG remplace l’ancien atlas du salon uniquement pour l’exploration : sweat jaune, casque rouge, quatre directions. L’ancien atlas et le chibi restent des replis. Salon, fiche et combats inchangés.
- Origine : BIBLIOTHEQUE-PROPRE-V2 / 01-avatars-joueurs / nino. Les empreintes des fichiers nino-idle.png et nino-marche.png correspondent au registre V2 : 8d07a7457be6675a989d23c62c4f31c13dc5d78d223cc7c6fa4aff31ade1c154 et 82490b2618b891ce08a56b3e2c648b93f814d9839aefe4968f151574dd29c6d2. Les originaux restent dans la bibliothèque.
- Générer : python3 tools/make_rpg_avatar.py --character nino --idle nino-idle.png --walk nino-marche.png. 20 cases 80×80, pieds à 76/80, repos fixe et quatre poses de marche par direction. Seules les franges magenta raccordées aux zones transparentes sont nettoyées ; les couleurs du personnage restent en place. Aucune régénération du dessin.

## Ordre des prochains contrôles

1. **Sana**, puis **Mika** : comparer repos/marche et pieds avec leurs originaux détourés, un export à la fois. Ne pas rebrancher à l’aveugle les feuilles de portraits.
2. **Stallman**, premier adversaire fixe de la Route 01 : comparer son rendu exploratoire avec la meilleure vraie feuille monde. L’animation de combat doit rester sur l’atlas d’arène.
3. Puis les autres adversaires, un par un ; garder le meilleur visuel actuel si la source ne correspond pas au personnage.
