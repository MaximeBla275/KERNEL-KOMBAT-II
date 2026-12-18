# Candidat jouable du 18 décembre

Base officielle : deploy/coolify à 34d53436e770b6654a2c58cf7ea331a9097584c9.
Sommet de la pile RPG : PR #54 à 31d58a482f75b1f1054c50fde1fe397bc37e5ccb.

## Ce qui converge

- **#45 à #52, puis #54** : ancêtres du candidat. Le terrain, les collisions, les portes, les décors, les sièges et les déclencheurs restent ceux de la pile RPG. Les différences de cartes du lot audio ne sont que les propriétés de musique ; aucun plan n’a été remplacé par l’ancien.
- **#41 à #44** : repris sous forme de snapshot par #45 et ses correctifs en aval (fiche, KernelDex, chat, ramen/inventaire, combats de route et crédits). Ce ne sont pas des ancêtres Git. La livraison reste en réserve, pas dans la démo ; ne pas remonter cette série aveuglément.
- **#53** : la jauge solo est déjà dans #54 ; la jauge réseau et l’espace réservé aux contrôles sont maintenant repris. Les réglages du monde restent en haut à droite, sans doublon dans le chat.
- **#40** : reprise du seul commit documentaire. Son plan indique l’intention du dessin, pas un état des lieux actuel (il précède les quatre routes et la progression des maîtres).
- **#25 et #34** : ne pas réimporter. Les 31 chemins de #34 sont tous présents, les 30 hors journal sont strictement identiques aux blobs de la PR. Les 63 chemins de #25 sont présents : 50 identiques, 13 ont évolué (dont les trois façades sources, les cartes Hall/Parvis/Mine, le rendu et les tests). Les versions actives plus récentes restent en place. Ne pas traiter ces deux branches graphiques comme des commits manquants de la recette.

## Art et audio

- Dans le **Hall d’accueil**, la borne Command Arcade utilise enfin son sprite transparent (borne_arcade/idle), aligné au pied de la même emprise, trié en profondeur avec les chibis. La borne de mini-jeu n’est pas à confondre avec les trois tables de duel du Root Café, qui gardent leurs propres visuels.
- Les 26 MP3 du dépôt sont conservés : huit anciens, dix-huit nouveaux (A/B). La musique change avec la pièce, cède la place au combat ou à la borne et revient à la sortie. L’Expédition reprend le thème de sa carte.
- Secrets Root Tux / Root Archmage et nouveaux portraits : ne pas remplacer ni déverrouiller un combattant sans validation de son atlas et de son rôle. Consulter DESSINS-RESTANTS-MONDE.md et la bibliothèque propre avant de demander un nouveau dessin.

## Méthode de fermeture

Une seule PR de convergence vers deploy/coolify. Ne pas fusionner séparément les PR empilées ni les PR déjà reprises sous forme de snapshot. Fermer les doublons en renvoyant à la PR de convergence **après** promotion validée et vérification de leur contenu. Conserver les branches tant que le candidat n’est pas accepté et que Coolify n’a pas été vérifié sur son SHA réel. Aucun changement de règles de combat, de volume /data ni de secret. Aucun déploiement automatique dans ce lot.
