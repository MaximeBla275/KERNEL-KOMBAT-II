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

## 03–10 · Les autres profils nommés de l’Expédition

Les huit profils utilisent les originaux transparents de **BIBLIOTHEQUE-PROPRE-V2 / 01-avatars-joueurs**. Empreintes, zones de découpe et dimensions des originaux : [registre des poses](../tools/rpg_avatar_sources.json). Les sources ne sont pas redistribuées et les atlas du salon ne sont pas remplacés.

| Personnage | Choix vérifié sur les planches |
|---|---|
| Sana | Le repos source est en 1774×887 ; mise à l’échelle assortie à la marche. |
| Mika | Marche et repos de sa tenue turquoise, quatre orientations. |
| Yann-Loïc | Ses planches dédiées remplacent le joueur d’arcade générique dans l’Expédition. |
| Jordy | Repos et marche dédiés, même tenue. |
| Julien | Repos et marche en quatre orientations, sans reprendre les cases portrait. |
| Pauline | `marche-v02` : c’est une vraie marche, la première planche montre une course. |
| Touria | `idle-v02` : les quatre directions sont en colonnes, l’export les remet en rangées. |
| Nora | `marche-v02` : quatre poses de marche, cohérentes avec le repos. |

Format commun : 20 poses 80×80, quatre directions, pieds à 76/80. Refaire avec `python3 tools/make_rpg_avatar.py --character ID --idle FICHIER_IDLE --walk FICHIER_MARCHE` (ID `yann_loic` pour Yann-Loïc). **Chibi** et **Joueur d’arcade** restent deux choix génériques existants, distincts des profils nommés.

## Suite · Combattants

Commencer par Stallman dans la Route 01 : comparer son rendu exploratoire avec sa feuille monde et conserver l’atlas d’arène pour le combat. Procéder adversaire par adversaire sans changer les règles.

## Salon · Le casting joueur est distinct du casting combattant

Les dix profils nommés utilisent leurs poses de marche et de repos du RPG, et leurs planches V2 pour l’assise et les gestes d’arcade. Les découpes anciennes pouvaient afficher une tête seule d’un côté (Enzo, Mika, générique) ou une assise trop grande (Nino, Sana). Les poses sont maintenant entières, à échelle constante et pieds ancrés au sol. L’assise reste **une seule image fixe par côté** ; seuls les gestes du mini-jeu sont animés.

- Yann-Loïc a un atlas de salon propre ; le Joueur d’arcade conserve sa marche historique et utilise les poses entières du même modèle pour l’assise et la borne. Chibi reste le choix générique de secours.
- Les portraits et la fiche ne sont pas redessinés par ce lot. Choix de compte et choix de combattant restent indépendants.
- La génération se refait avec `python3 tools/make_salon_avatars_v2.py --sources DOSSIER_DES_ORIGINAUX` ; les empreintes des fichiers et les cadres sont dans [le registre salon](../tools/salon_avatar_sources.json). Les feuilles historiques de joueurs modernes sont remplacées, les originaux ne sont ni déplacés ni dupliqués.
- Ordre de travail : **joueurs** (fiche, salon, Expédition) → **combattants** (rendu de terrain puis arène) → **monstres** (sprites, rencontres, récompenses et KernelDex). Les sept adversaires fixes de l’Expédition sont un premier lot visuel distinct, pas un recensement des monstres sauvages.
