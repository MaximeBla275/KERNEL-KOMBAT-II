# Recette commune — salon KERNEL KOMBAT II

## Base de travail

- Démo de référence sur `deploy/coolify` au moment de la préparation : `767fdab2ae912558b6ada8af940602164d7b1c70`. [Récapitulatif de l'intégration](https://github.com/propann/KERNEL-KOMBAT-II/pull/18).
- Socle de recette : `recette/socle-salon`, qui inclut déjà [le correctif PWA #19](https://github.com/propann/KERNEL-KOMBAT-II/pull/19) (`7b876594d58b390398b4fd3dbd3e496b28b002b5`). Ne pas le cherry-picker de nouveau. La CI de #19 est verte sur son SHA. La preuve du nouveau candidat se fait sur son propre SHA.
- Règles des agents et procédure Coolify : reprise de la [PR #8](https://github.com/propann/KERNEL-KOMBAT-II/pull/8), actualisée dans [AGENTS.md](../AGENTS.md) et [COOLIFY.md](../COOLIFY.md).
- [CANDIDAT-2026-12-16.md](CANDIDAT-2026-12-16.md) est une archive intermédiaire : son exclusion du HUD n'est plus valable pour la démo de référence. Voir la [recette combinée Vibe 2](https://github.com/propann/KERNEL-KOMBAT-II/pull/13#issuecomment-7766752548). Ne pas réintégrer une ancienne branche complète pour récupérer une seule amélioration.

## Ce qui est déjà livré

La démo de référence inclut le hall avec avatars chibi, mobilier et borne Command Arcade, des PNJ à répliques locales, les tables v2, le duel v1, le solo, le versus local, le HUD images, le VS, les effets de combat et la sauvegarde confirmée des comptes. Sur le site public, l'accueil, la santé HTTP, les mentions légales, l'inscription, le refus d'un mauvais mot de passe, la reconnexion, l'avatar conservé et l'entrée du compte test dans le hall via WSS ont été vérifiés. Cela ne vaut pas une partie complète en production. La table v2 a été éprouvée en recette combinée, pas de nouveau annoncée comme testée en ligne.

## Derniers lots vérifiés sur Git

| Lot | Référence et preuve | Statut |
| --- | --- | --- |
| Hall, borne, tables, HUD, VS et effets | [Démo `767fdab`](https://github.com/propann/KERNEL-KOMBAT-II/commit/767fdab2ae912558b6ada8af940602164d7b1c70) ; [recette combinée Vibe 2](https://github.com/propann/KERNEL-KOMBAT-II/pull/13#issuecomment-7766752548) | Déjà dans la démo ; ne pas rejouer les fusions du HUD, du VS ou des VFX. |
| Cache PWA | [PR #19](https://github.com/propann/KERNEL-KOMBAT-II/pull/19), `7b87659` | Déjà ancêtre du socle de recette ; ni second cherry-pick, ni preuve d'installation PWA réelle. |
| Nouveau décor du hall | [Vibe 1, `da5c913`](https://github.com/propann/KERNEL-KOMBAT-II/commit/da5c91348b0ecd89e3960b311bdef28bce11a4eb), [CI verte](https://github.com/propann/KERNEL-KOMBAT-II/actions/runs/49777415747) | PNG et TSJ publiés. Le rapport comporte un aperçu, pas une recette du hall avec le tileset branché. |
| SHA du service en ligne | [PR #20](https://github.com/propann/KERNEL-KOMBAT-II/pull/20), `2d636f7` ; [CI : 362 tests et build](https://github.com/propann/KERNEL-KOMBAT-II/actions/runs/49777046013) | PR de recette, non fusionnée. L'injection runtime de `SOURCE_COMMIT` sur Coolify reste à vérifier après un futur déploiement. |
| Chat et fiche joueur | Branche ou SHA à renseigner par Vibe 2 | Dernière vérification Git : pas de nouvelle livraison identifiée pour ce lot. Le chat existant n'est pas à refaire de zéro. |

### Premier raccordement du tileset

- Le hall du socle utilise `tilesets/prov.tsj` et `firstgid=1`. Les couches sol, murs et collision utilisent respectivement les GID 1, 2 et 4 (0 étant vide). Le nouveau TSJ conserve l'échelle de 32 px et `collides=true` pour l'ID local 3 (GID 4).
- Modifier seulement la référence de tileset dans `hall.tmj` lors du premier passage : `tilesets/hall.tsj`. Garder les cellules et les 24 objets à l'identique, ainsi que `linux_lab.tmj` et l'ancien tileset. Le GID 8 est un mur de marbre, pas un sol : suivre la [table détaillée de Vibe 1 au SHA livré](https://github.com/propann/KERNEL-KOMBAT-II/blob/da5c91348b0ecd89e3960b311bdef28bce11a4eb/docs/TILESET-HALL-2026-12-16.md).
- Contrôler les réponses des fichiers TMJ, TSJ et PNG, puis rejouer les interactions à deux navigateurs sur le SHA assemblé. La CI séparée de deux lots ne vaut pas une recette commune.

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
