# Documentation de KERNEL KOMBAT II

Tout ce qu'il faut pour comprendre le jeu, le faire tourner et le construire, rangé par usage.
Commencer par la **Vision**, puis aller directement à la partie qui te concerne.

## Comprendre le jeu

| Document | En une phrase |
|---|---|
| [VISION.md](VISION.md) | Ce qu'on construit : le parcours du joueur, le monde à 7 salles, les tables, le solo. **Fait foi.** |
| [GAMEPLAY.md](GAMEPLAY.md) | Les règles exactes du combat : points des commandes, étoiles, dégâts, personnages, IA. |
| [FEUILLE_DE_ROUTE.md](FEUILLE_DE_ROUTE.md) | Les grandes étapes, l'état actuel, les décisions à prendre. |
| [ARCADE.md](ARCADE.md) | Le mode Arcade : adversaires, rivaux, difficulté, score, les 12 fins. |
| [TEXTES.md](TEXTES.md) | Tous les textes : tutoriel, personnages du monde, astuces, répliques, messages. |
| [CONTROLES.md](CONTROLES.md) | Les touches, les claviers AZERTY/QWERTY, les téléphones, l'accessibilité. |

## Construire (code)

| Document | En une phrase |
|---|---|
| [../CLAUDE.md](../CLAUDE.md) | Les règles de travail dans le dépôt, pour les humains comme pour les IA de code. |
| [TACHES.md](TACHES.md) | Le travail découpé en tâches avec dépendances et critères « fini quand ». |
| [ARCHITECTURE.md](ARCHITECTURE.md) | L'organisation du code visée et les principes à ne jamais enfreindre. |
| [PROTOCOLE_V2.md](PROTOCOLE_V2.md) | Les messages réseau du monde à plusieurs salles et tables, champ par champ. |
| [CARTES.md](CARTES.md) | Comment dessiner les salles dans Tiled pour que le jeu les comprenne. |
| [CORRECTIONS.md](CORRECTIONS.md) | Tout ce qui est à corriger, classé par priorité, à cocher. |

## Mettre en ligne et ouvrir au public

| Document | En une phrase |
|---|---|
| [MODERATION.md](MODERATION.md) | Rôles, sanctions, commandes de modération, filtres, anti-triche, règles de conduite. |
| [DONNEES_PERSONNELLES.md](DONNEES_PERSONNELLES.md) | Ce qu'on garde sur les joueurs, mot de passe oublié, suppression de compte. |
| [LICENCE.md](LICENCE.md) | Choisir la licence du code et des images (décision à prendre). |
| [RESEAU.md](RESEAU.md) | Le multijoueur actuel, le déploiement Coolify et le domaine `www.kernel-kombat-ii.duckdns.org`. |
| [../COOLIFY.md](../COOLIFY.md) | La fiche courte de création du service sur Coolify. |

## Fabriquer les graphismes et les sons

| Document | En une phrase |
|---|---|
| [CHARTE_GRAPHIQUE.md](CHARTE_GRAPHIQUE.md) | Les couleurs, polices, règles du pixel art et des boutons : « la trame ». |
| [SPRITES.md](SPRITES.md) | La liste complète des images à faire (intro, combat, monde, site), dans l'ordre. |
| [PROMPTS.md](PROMPTS.md) | Les prompts prêts à copier pour générer chaque image dans le bon style. |
| [SONS.md](SONS.md) | Les musiques, bruitages et voix à produire. |

## Les images de cette doc

Le dossier [`images/`](images/) contient les visuels du README principal : captures réelles
du jeu (combat, sélection), galerie des sprites tels qu'ils sont en jeu, aperçu des arènes.
Pour les refaire, prendre de nouvelles captures du jeu en 1600 × 900.

## Tenir la doc à jour

- Une règle de jeu change dans le code → mettre à jour `GAMEPLAY.md` dans le même commit.
- Une tâche est finie → la cocher dans `TACHES.md` avec le numéro de commit.
- Un bug est trouvé ou corrigé → `CORRECTIONS.md`.
- Une décision d'architecture → une ligne dans `ARCHITECTURE.md` § 9.
- Un nouvel élément graphique ou sonore → `SPRITES.md` ou `SONS.md`, et son prompt dans `PROMPTS.md`.
