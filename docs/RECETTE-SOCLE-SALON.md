# Recette commune — salon KERNEL KOMBAT II

## Base de travail

- Démo de référence sur `deploy/coolify` au moment de la préparation : `767fdab2ae912558b6ada8af940602164d7b1c70`. [Récapitulatif de l'intégration](https://github.com/propann/KERNEL-KOMBAT-II/pull/18).
- Socle de recette : `recette/socle-salon`, qui inclut déjà [le correctif PWA #19](https://github.com/propann/KERNEL-KOMBAT-II/pull/19) (`7b876594d58b390398b4fd3dbd3e496b28b002b5`). Ne pas le cherry-picker de nouveau. La CI de #19 est verte sur son SHA. La preuve du nouveau candidat se fait sur son propre SHA.
- Règles des agents et procédure Coolify : reprise de la [PR #8](https://github.com/propann/KERNEL-KOMBAT-II/pull/8), actualisée dans [AGENTS.md](../AGENTS.md) et [COOLIFY.md](../COOLIFY.md).
- [CANDIDAT-2026-12-16.md](CANDIDAT-2026-12-16.md) est une archive intermédiaire : son exclusion du HUD n'est plus valable pour la démo de référence. Voir la [recette combinée Vibe 2](https://github.com/propann/KERNEL-KOMBAT-II/pull/13#issuecomment-7766752548). Ne pas réintégrer une ancienne branche complète pour récupérer une seule amélioration.

## Ce qui est déjà livré

La démo de référence inclut le hall avec avatars chibi, mobilier et borne Command Arcade, des PNJ à répliques locales, les tables v2, le duel v1, le solo, le versus local, le HUD images, le VS, les effets de combat et la sauvegarde confirmée des comptes. Sur le site public, l'accueil, la santé HTTP, les mentions légales, l'inscription, le refus d'un mauvais mot de passe, la reconnexion, l'avatar conservé et l'entrée du compte test dans le hall via WSS ont été vérifiés. Cela ne vaut pas une partie complète en production. La table v2 a été éprouvée en recette combinée, pas de nouveau annoncée comme testée en ligne.

## Deux lots à intégrer sans se marcher dessus

| Lot | Responsable | Livrable et limite |
| --- | --- | --- |
| Décor du hall | Vibe 1 / GAMMA | Tileset découpé depuis les planches violettes et référence des tuiles. Sources sous `assets-src/`, exports réellement utilisés sous `public/`. Aucun changement de carte active, de renderer ou de collision dans ce lot. |
| Chat, profil, intégration de la carte | Vibe 2 / GAMMA | Chat de salle qui ne vole pas le clavier, fiche/avatars lisibles et raccordement du tileset. Les deux modes de duel, les portes, la borne, les PNJ, le spawn et les sièges restent accessibles. |

Le hall a encore des tuiles provisoires. Ne pas embarquer tout le stock de réserve ni considérer des fichiers d'image comme raccordés. Les cathédrales restent en feuille de route. Les secrets non câblés restent hors sélection ; les dessins manquants ne bloquent pas le salon. Les PNJ animés ne sont pas prouvés par les PNJ déjà placés.

## Contrôles sur le SHA final de recette

- [ ] `npm ci` et `npm run check`, aucun deuxième service.
- [ ] Deux navigateurs : accueil → connexion → hall, chat hall/labo isolé, aucun déplacement pendant la saisie, borne puis retour au hall, dialogue PNJ local, sièges → duel v2 → résultat → revanche. Contrôler aussi le duel v1 et le solo jusqu'au résultat.
- [ ] Captures avant/après du même endroit, avec passage de porte, collision et sièges inchangés. Une pose assise par côté, fixe, chaise séparée.
- [ ] Cache : ouvrir l'ancienne version, passer au candidat puis recharger et vérifier que l'accueil et la carte arrivent à jour ; vérifier ensuite le fonctionnement hors ligne. Installation PWA réelle et deux claviers USB physiques : indiquer « non vérifié » si aucun essai réel.
- [ ] Si déploiement envisagé : build Docker, healthcheck, WSS et reconnexion après recréation avec le même volume **de test**.
- [ ] Mistral reste désactivé sauf essai séparé autorisé ; aucun secret dans le dépôt, le bundle client ou les preuves.

Un SHA de recette publié n'autorise ni fusion vers `deploy/coolify` ni action dans Coolify. Aucune opération sur le volume `/data` ni sur la clé de session en production.
