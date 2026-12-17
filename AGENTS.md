# AGENTS.md — Démarrage des agents KERNEL KOMBAT II

Ce fichier est le point d'entrée de Vibe, Codex, Claude et des autres agents quand ils arrivent dans ce dépôt. Il donne la méthode de travail ; il ne constitue jamais une autorisation de fusionner ou de déployer.

## Avant toute modification

1. Vérifie le dépôt `propann/KERNEL-KOMBAT-II`, la branche, le SHA et l'état du dossier de travail. Fais un `git fetch origin`, puis compare les branches distantes et les PR ouvertes. Ne réinitialise pas le travail local et n'écrase pas une autre branche.
2. Lis [CLAUDE.md](CLAUDE.md), [VISION](docs/VISION.md), [ARCHITECTURE](docs/ARCHITECTURE.md), [TÂCHES](docs/TACHES.md) et [CORRECTIONS](docs/CORRECTIONS.md). Pour une tâche de livraison, lis aussi [COOLIFY.md](COOLIFY.md). Lis la fiche métier pertinente avant de coder.
3. Identifie la tâche, sa base et ses dépendances. Cherche d'abord le code, la PR ou la recette qui existe déjà. Si deux rapports se contredisent, vérifie les refs et les preuves : un titre de PR, un ancien SHA copié dans la doc ou un screenshot ne définissent pas la version active.
4. Si on te demande seulement de reprendre le contexte, rends un point court (base, tâches déjà livrées, blocage éventuel) et attends un lot explicite. Sinon, traite une tâche prête à la fois sur `tache/<ID>-<mot-cle>` et livre une PR vers la branche de recette désignée. Pas de push direct sur une branche partagée ni de force-push.

## Règles qui protègent le jeu

- Les commandes tapées sont des **actions de jeu** : jamais d'exécution de shell. Un seul moteur de combat dans `src/shared/combat/rules.ts` ; le serveur fait autorité en ligne. Ne change pas les dégâts, les collisions, la saisie ou l'IA dans un lot visuel.
- Préserve le solo invité en accès direct, le profil de compte facultatif pour le solo invité et le duel réseau v1. Conserve les deux accès : duel v1 et duel à la table v2. Rejoue chaque parcours touché avant livraison. Ne promets pas l'installation PWA réelle si seuls le manifeste et le service worker ont été testés.
- Garde un seul service HTTP/WebSocket. Aucun secret, compte réel, jeton ni socket authentifiée exposée sur `window` ou dans les logs. Profil invité local et comptes serveur ne sont pas un deuxième système d'authentification.

## Sources graphiques et import sur GAMMA

- **Référence graphique :** utiliser en priorité les planches à fond violet produites pour KERNEL KOMBAT II, pour tous les lots : arène, salon, portraits, effets, PNJ, salles, décors et interface. Remplacer les anciens visuels par personnage ou famille de visuels, après validation en jeu. Si une pose ou un équivalent manque, noter le dessin précis dans [SPRITES.md](docs/SPRITES.md) et [TACHES.md](docs/TACHES.md) et garder le visuel en place. Ne pas supprimer les anciens visuels de secours avant validation.
- **Récupération sur demande :** lorsqu'une mission d'import est donnée à Vibe sur GAMMA, celui-ci récupère lui-même les images dans le dossier du jeu déjà utilisé sur cette machine (le dossier du jeu confirmé pour la mission et ses sous-dossiers). Limiter la recherche à ce dossier, ne rien déplacer ni supprimer à la source, ne pas importer de fichiers hors projet. Comparer les empreintes des fichiers avec le stock déjà versionné, pas leurs noms.
- **Sources et exports séparés :** conserver les nouveaux originaux dédupliqués sous `assets-src/planches-violettes/AAAA-MM-JJ/`, hors de `public/` ; noter les sources, les empreintes et le lien avec les exports dans le suivi. Laisser le stock historique `public/assets/recup/` intact jusqu'à une migration dédiée avec mise à jour des scripts. Mettre dans `public/` seulement les nouveaux exports réellement utilisés par le jeu.
- **Découpage et recette :** enlever uniquement le fond violet des sprites et éléments isolés, sans effacer le violet du sujet ni rogner ses effets ; vérifier les contours sur fond clair et sombre. Ne pas détourer automatiquement les décors ou écrans pleins. Vérifier atlas, manifeste, orientation et point d'appui en jeu : marche et repos dans quatre directions au salon, assise fixe (une image par côté, chaise séparée, aucune transition animée). Valider un premier personnage avant d'étendre le gabarit. Un import seul ne remplace aucun fichier déjà utilisé en jeu.

- **Bibliothèque graphique :** fichiers de production accessibles individuellement, sans archive compressée dans le dossier. Garder les références d’art détaillées séparées ; les fonds et tuiles opaques restent des fichiers de production quand ils servent le jeu.

## Travail à deux sur GAMMA

- Vibe 1 livre les sprites et tilesets, avec source, licence ou provenance connue, point d'appui et capture. Vibe 2 intègre les cartes, l'interface et les parcours. Aucun fichier partagé ne doit être édité sur deux branches sans convenir du responsable.
- Pour raccorder un lot, échanger le SHA distant exact et tester les deux lots ensemble. La [fiche de recette du salon](docs/RECETTE-SOCLE-SALON.md) sépare le code livré, les preuves et les tâches ouvertes.

## Vérification et passation

- `npm ci`, puis `npm run check` (TypeScript, tests, build) avant chaque commit. Ajoute la preuve ciblée du bug ou du changement. Pour du gameplay, rejoue le parcours concerné en navigateur ; après un K.O., contrôle l'écran de résultat et la revanche, pas seulement la baisse des PV.
- Mets à jour `docs/TACHES.md` et, si nécessaire, `docs/CORRECTIONS.md`. Indique dans la PR : base, SHA candidat complet, périmètre, tests sur ce SHA, limites, captures utiles et reste à faire. Dis séparément **publié**, **qualifié**, **fusionné**, **déployé** et **SHA servi confirmé**. Ne présente pas le test d'un autre SHA comme une preuve du candidat.
- `docs/feuille-de-route` est la branche historique de suivi ; la branche `recette/*` désignée pour le lot assemble le candidat à partir du SHA de `deploy/coolify`, seule branche officielle de déploiement. Coolify doit viser un **SHA complet qualifié** de cette dernière. Ni `main`, ni une branche de travail, ni un HEAD mouvant comme cible de mise en ligne. [COOLIFY.md](COOLIFY.md) détaille les preuves, la promotion et le retour arrière.
- STOP avant fusion, promotion vers `deploy/coolify`, changement Coolify ou Deploy sans GO opérateur correspondant. Aucun changement sur Mother, le DNS ou le proxy IONOS global.
