# AGENTS.md — Démarrage des agents KERNEL KOMBAT II

Ce fichier est le point d'entrée de Vibe, Codex, Claude et des autres agents quand ils arrivent dans ce dépôt. Il donne la méthode de travail ; il ne constitue jamais une autorisation de fusionner ou de déployer.

## Avant toute modification

1. Vérifie le dépôt `propann/KERNEL-KOMBAT-II`, la branche, le SHA et l'état du dossier de travail. Fais un `git fetch origin`, puis compare les branches distantes et les PR ouvertes. Ne réinitialise pas le travail local et n'écrase pas une autre branche.
2. Lis [CLAUDE.md](CLAUDE.md), [VISION](docs/VISION.md), [ARCHITECTURE](docs/ARCHITECTURE.md), [TÂCHES](docs/TACHES.md) et [CORRECTIONS](docs/CORRECTIONS.md). Pour une tâche de livraison, lis aussi [COOLIFY.md](COOLIFY.md). Lis la fiche métier pertinente avant de coder.
3. Identifie la tâche, sa base et ses dépendances. Cherche d'abord le code, la PR ou la recette qui existe déjà. Si deux rapports se contredisent, vérifie les refs et les preuves : un titre de PR, un ancien SHA copié dans la doc ou un screenshot ne définissent pas la version active.
4. Si on te demande seulement de reprendre le contexte, rends un point court (base, tâches déjà livrées, blocage éventuel) et attends un lot explicite. Sinon, traite une tâche prête à la fois sur `tache/<ID>-<mot-cle>` et livre une PR vers sa branche d'intégration. Pas de push direct sur une branche partagée ni de force-push.

## Règles qui protègent le jeu

- Les commandes tapées sont des **actions de jeu** : jamais d'exécution de shell. Un seul moteur de combat dans `src/shared/combat/rules.ts` ; le serveur fait autorité en ligne. Ne change pas les dégâts, les collisions, la saisie ou l'IA dans un lot visuel.
- Préserve le solo invité en accès direct, le profil local facultatif et le duel réseau v1. Le salon v2 ne remplace le duel v1 qu'après recette d'un duel complet à deux depuis la table. Ne promets pas l'installation PWA réelle si seuls le manifeste et le service worker ont été testés.
- Les planches sources sont un stock de dessin, pas un atlas ni un contenu à embarquer. Les sources historiques sous `public/assets/recup/` restent conservées jusqu'à un lot de migration dédié, hors `public/` et avec les scripts mis à jour. Pour intégrer un personnage, produire les fichiers réellement joués : atlas + manifeste, animations et point d'appui vérifiés dans l'arène ; pour le salon, quatre directions et assise si la tâche la couvre. Un premier personnage validé avant d'étendre le gabarit. Pas de suppression des originaux.
- Garde un seul service HTTP/WebSocket. Aucun secret, compte réel, jeton ni socket authentifiée exposée sur `window` ou dans les logs. Profil invité local et comptes serveur ne sont pas un deuxième système d'authentification.

## Vérification et passation

- `npm ci`, puis `npm run check` (TypeScript, tests, build) avant chaque commit. Ajoute la preuve ciblée du bug ou du changement. Pour du gameplay, rejoue le parcours concerné en navigateur ; après un K.O., contrôle l'écran de résultat et la revanche, pas seulement la baisse des PV.
- Mets à jour `docs/TACHES.md` et, si nécessaire, `docs/CORRECTIONS.md`. Indique dans la PR : base, SHA candidat complet, périmètre, tests sur ce SHA, limites, captures utiles et reste à faire. Dis séparément **publié**, **qualifié**, **fusionné**, **déployé** et **SHA servi confirmé**. Ne présente pas le test d'un autre SHA comme une preuve du candidat.
- `docs/feuille-de-route` est la branche de suivi ; `integration/demo-en-ligne` assemble le candidat ; `deploy/coolify` est la branche officielle de déploiement. Coolify doit viser un **SHA complet qualifié** de cette dernière. Ni `main`, ni une branche de travail, ni un HEAD mouvant comme cible de mise en ligne. [COOLIFY.md](COOLIFY.md) détaille les preuves, la promotion et le retour arrière.
- STOP avant fusion, promotion vers `deploy/coolify`, changement Coolify ou Deploy sans GO opérateur correspondant. Aucun changement sur Mother, le DNS ou le proxy IONOS global.
