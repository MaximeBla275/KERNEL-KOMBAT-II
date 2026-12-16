# KERNEL KOMBAT II — Référence technique pour les agents

Commencer par [AGENTS.md](AGENTS.md) : démarrage, branches et règles de livraison.
La procédure de déploiement est dans [COOLIFY.md](COOLIFY.md).

Jeu de combat 16 bits où chaque commande de jeu tapée est une attaque (aucun shell exécuté), avec un monde en ligne vu de
dessus (salles, tables de combat) et un mode solo. Déployé en un seul service Coolify sur
`https://www.kernel-kombat-ii.duckdns.org`.

## À lire avant de coder
1. `docs/VISION.md` — ce qu'on construit (fait foi en cas de doute).
2. `docs/ARCHITECTURE.md` — principes non négociables et arborescence cible.
3. `docs/TACHES.md` — prendre **une** tâche dont toutes les dépendances sont `[x]`.
4. Selon la tâche : `docs/GAMEPLAY.md` (règles de combat exactes), `docs/PROTOCOLE_V2.md` (réseau), `docs/CARTES.md` (cartes Tiled),
   `docs/SPRITES.md` + `docs/CHARTE_GRAPHIQUE.md` (affichage), `docs/CORRECTIONS.md` (bugs connus),
   `docs/TEXTES.md` (tous les textes : ne pas en inventer d'autres), `docs/ARCADE.md`, `docs/CONTROLES.md`,
   `docs/MODERATION.md`, `docs/DONNEES_PERSONNELLES.md`.

## Commandes
| Commande | Rôle |
|---|---|
| `npm ci` | dépendances depuis le lockfile |
| `npm run dev` | serveur + client (Vite en middleware) sur http://localhost:3000 |
| `npm run lint` | vérification TypeScript (`tsc --noEmit`) |
| `npm test` | tests Vitest (à partir de la tâche A3) |
| `npm run check` | lint + tests + build — **doit passer avant tout commit** |
| `npm run build` | build client dans `dist/` |
| `python tools/bake_fighter_sprites.py` | (ancien pipeline) régénère les atlas de sprites |

## Principes (ne jamais les enfreindre)
- **Le serveur fait autorité** : dégâts, PV, chrono, sièges, positions validées. Le client envoie des intentions.
- **`src/shared/` = code pur** importé par client ET serveur : pas de React, DOM, `window`, WebSocket,
  `fs`, ni `Date.now()` direct (le temps est passé en paramètre).
- **Une seule implémentation des règles de combat** (`src/shared/combat/rules.ts`), utilisée par le solo et le serveur.
- **Tout message réseau entrant est validé** (schémas zod de `src/shared/protocol/`). Toute modification
  incompatible du protocole = incrémenter la version et mettre à jour `docs/PROTOCOLE_V2.md`.
- **Pas de coordonnées de décor en dur** : elles viennent des cartes Tiled. **Pas de découpage de sprite
  en dur** : il vient des JSON Aseprite.
- Un seul processus, un seul port (3000), état en mémoire + `DATA_DIR`.

## Façon de travailler
- Une tâche = une branche `tache/<ID>-<mot-clé>` (ex. `tache/C3-rules`) = une PR.
- Petits commits ; le jeu reste jouable à chaque commit.
- Tests obligatoires pour : règles de combat, parser, protocole, lecture des cartes, logique des tables.
- En fin de tâche : cocher la tâche dans `docs/TACHES.md` (avec le commit), cocher ce qui est corrigé
  dans `docs/CORRECTIONS.md`, ajouter toute nouvelle anomalie trouvée dans `CORRECTIONS.md`.
- Une décision d'architecture nouvelle → ligne dans `docs/ARCHITECTURE.md` § 9.
- Ne pas modifier les fichiers générés à la main (`src/data/fighterSprites.ts`, futur `*.generated.ts`).
- Ne jamais commiter `data/`, `.env*` (sauf `.env.example`), `dist/`, `node_modules/`.
- Textes visibles par le joueur, commentaires et docs : **en français**. Noms de code : anglais.
- Les textes du jeu viennent de `src/shared/content/fr.json` (repris de `docs/TEXTES.md`), jamais en dur.
- Clavier : déplacements et raccourcis avec `event.code`, saisie de texte avec l'événement `input` (AZERTY).
- Ne jamais journaliser un mot de passe, un jeton ou un code de secours.

## Pièges connus
- `.gitignore` : écrire `/data/` (racine), pas `data/` qui masque aussi `src/data/`.
- Derrière Coolify (Traefik), `req.ip` exige `app.set('trust proxy', 1)`.
- `SESSION_SECRET` est obligatoire en production : le serveur s'arrête s'il manque. Une rotation invalide les sessions signées avec l'ancienne valeur.
- Les personnages parodient des personnes réelles : rester dans la caricature affectueuse, pas de logos officiels.
