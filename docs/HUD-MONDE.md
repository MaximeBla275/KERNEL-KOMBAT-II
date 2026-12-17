# HUD du monde

Depuis le Root Café et les autres salles en ligne, le bouton **Menu** en bas à gauche déploie un panneau compact, sans colonne latérale. Fermé au départ, il laisse la place au monde. Le panneau donne accès à :

- **Chat** : repliable, y compris sur petit écran. Le bouton affiche les non-lus ; ouvrir le chat remet le compteur à zéro. Entrée donne le focus à la saisie depuis la carte ; Échap quitte la saisie, ou replie le menu si la saisie n’est pas active. Les messages restent propres à la salle.
- **Réglages du jeu** : son général, musique, volume, effets sonores et difficulté du CPU. Les réglages de musique et de difficulté gardent la clé locale des réglages existants ; le son général reste un bouton de session. La difficulté s’applique au solo et à l’expédition, jamais au PvP. Les MP3, règles, sessions et sauvegardes serveur sont inchangés.
- **Carte** : plan indicatif de la salle avec le repère du joueur et les portes du fichier Tiled courant. L’onglet « Carte du monde » reprend l’illustration déjà présente au Root Café. Pas de téléportation depuis la carte.
- **Inventaire** : avatar équipé et carnet des découvertes sur ce navigateur ; entrée directe vers les deux onglets du KernelDex. Le ramassage d’objets et les consommables ne sont pas encore disponibles.

La carte, l’inventaire et les réglages sont des dialogues natifs. Échap rend le focus au bouton qui a ouvert le panneau. Le mouvement et les interactions du monde sont suspendus tant qu’un panneau modal est ouvert, mais le salon reste connecté.

## Recette
Lancer `npm run check`. Dans le build, ouvrir deux sessions du salon avec des comptes de recette : replier le chat sur A, envoyer un message sur B, vérifier le non-lu puis la remise à zéro sur A. Ouvrir la carte (salle et illustration), l’inventaire (KernelDex et retour), les réglages (volume et difficulté puis rechargement). Rejouer l’ouverture à 390 px : barre sans débordement, chat et dialogues utilisables. Vérifier que le jeu occupe la zone centrale et que le menu se déploie vers le haut sans déplacer le décor. Avec la carte ouverte, le joueur ne doit pas marcher ; après Échap il doit pouvoir marcher à nouveau.
