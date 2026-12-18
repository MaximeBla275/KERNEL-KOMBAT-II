# HUD du monde

Depuis le Root Café et les autres salles en ligne, le bouton **Menu** en bas à gauche déploie un panneau compact, sans colonne latérale. Fermé au départ, il laisse la place au monde. Le panneau donne accès à :

- **Chat** : repliable, y compris sur petit écran. Le bouton affiche les non-lus ; ouvrir le chat remet le compteur à zéro. Entrée donne le focus à la saisie depuis la carte ; Échap quitte la saisie, ou replie le menu si la saisie n’est pas active. Les messages restent propres à la salle.
- **Réglages du jeu** : son général, musique, volume, effets sonores et difficulté du CPU. Les réglages de musique et de difficulté gardent la clé locale des réglages existants ; le son général reste un bouton de session. La difficulté s’applique au solo et à l’expédition, jamais au PvP. Les MP3, règles, sessions et sauvegardes serveur sont inchangés.
- **Carte** : plan indicatif de la salle avec le repère du joueur et les portes du fichier Tiled courant. L’onglet « Carte du monde » reprend l’illustration déjà présente au Root Café. Pas de téléportation depuis la carte.
- **Inventaire** : avatar équipé et carnet des découvertes sur ce navigateur ; entrée directe vers les deux onglets du KernelDex. Les produits du café et les objets ramassés sont enregistrés sur le compte. La consommation reste à faire.

La carte, l’inventaire et les réglages sont des dialogues natifs. Échap rend le focus au bouton qui a ouvert le panneau. Le mouvement et les interactions du monde sont suspendus tant qu’un panneau modal est ouvert, mais le salon reste connecté.

## Recette
Lancer `npm run check`. Dans le build, ouvrir deux sessions du salon avec des comptes de recette : replier le chat sur A, envoyer un message sur B, vérifier le non-lu puis la remise à zéro sur A. Ouvrir la carte (salle et illustration), l’inventaire (KernelDex et retour), les réglages (volume et difficulté puis rechargement). Rejouer l’ouverture à 390 px : barre sans débordement, chat et dialogues utilisables. Vérifier que le jeu occupe la zone centrale et que le menu se déploie vers le haut sans déplacer le décor. Avec la carte ouverte, le joueur ne doit pas marcher ; après Échap il doit pouvoir marcher à nouveau.

## Accès directs et textures du campus

Les boutons **Inventaire** et **KernelDex** sont côte à côte, au-dessus du chat repliable. Le KernelDex n'est plus enfoui dans l'inventaire : les deux ouvrent des panneaux séparés et rendent le focus à leur bouton dans le menu. L'inventaire affiche les informations déjà enregistrées ; il n'annonce pas d'achat ou de ramassage tant que la [boutique](BOUTIQUE-ROOT-CAFE.md) n'est pas branchée.

Le parquet et le carrelage du Root Café, le métal de l'arène, les allées des temples/cathédrales et la pierre du sanctuaire proviennent des atlas du jeu. Route 01 et le Parc d'expédition utilisent l'atlas extérieur existant pour distinguer herbe, chemins et zones de rencontre. La caméra suit le joueur sur les cartes d'expédition plus grandes que l'écran ; les dresseurs et le boss réutilisent leurs sprites d'arène. Les PNJ du salon, bornes, portes, collisions, sauvegardes, combats et musiques restent en place.

Pour régénérer les dix habillages : `python tools/texture_world.py`. Le script est idempotent et ne modifie ni les objets Tiled ni les collisions. Le parc en ligne, le hall historique, le labo, le parvis et la mine conservent leurs textures déjà posées. Pour vérifier : `python tools/validate_world.py`, `npm run check` et la recette navigateur de la PR. Il s'agit des quinze cartes existantes, pas de l'ajout de nouvelles régions.
