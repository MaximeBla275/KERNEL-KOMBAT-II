# KERNEL KOMBAT II — Livraison Coolify

## Une seule application

| Champ | Valeur |
|---|---|
| Dépôt / branche officielle | `propann/KERNEL-KOMBAT-II` / `deploy/coolify` |
| Commit SHA | SHA **complet** du candidat qualifié, pas `HEAD` pour une mise en ligne |
| **Candidat courant (17/12)** | tête `deploy/coolify` (fix reconnexion WS + 4 avatars de salon, 457 tests) — épingler le SHA complet du dernier commit poussé |
| Build Pack / Base Directory / Dockerfile | Dockerfile / `/` / `/Dockerfile` |
| Port interne / mappage public | `3000` / aucun ; le proxy sert HTTPS |
| Domaine | `https://www.kernel-kombat-ii.duckdns.org` |
| WebSocket | `/ws` sur ce même domaine (`wss://` en HTTPS) |
| Healthcheck | HTTP GET `/api/health` sur `3000` → 200 et `status: ok` |
| Données | volume dédié au jeu monté à `/data`, conservé au redéploiement |
| Auto Deploy | désactivé pendant la recette et tant que la procédure est manuelle |

Le Dockerfile fixe `NODE_ENV=production`, `PORT=3000`, `DATA_DIR=/data` et installe avec `npm ci`. Ne pas reprendre l'ancien build de `main` ni contourner les conflits de dépendances avec `--force` ou `--legacy-peer-deps`. `SESSION_SECRET` est obligatoire **à l'exécution**, jamais au build. Générer dans un terminal avec `openssl rand -hex 32`, saisir seulement dans Coolify via un accès d'administration sécurisé, ne pas afficher ni commiter la valeur. Conserver la même valeur lors d'un redéploiement normal ; la remplacer si elle a été exposée. Ne jamais modifier les ressources Mother ou le proxy et DNS globaux pour cette procédure.

La [fiche de recette du salon](docs/RECETTE-SOCLE-SALON.md) recense les preuves disponibles et celles qui restent à produire.

## Recette sur le SHA candidat, avant tout GO

- Assembler sur la branche `recette/*` désignée à partir du SHA officiel de `deploy/coolify`. Relever la base, le SHA complet, la CI correspondante, puis construire et démarrer l'image Docker en production avec un volume et des comptes **de test**.
- Sur cette image : accueil, `/api/health`, solo invité jusqu'au résultat après K.O. puis revanche, duel v1 complet à deux via `?mode=net`. Pour le salon v2, tester via `?mode=world` le passage de porte, la visibilité et l'isolation du chat entre salles. Rejouer aussi la table double v2 : deux sièges → un duel → résultat → salon → revanche. Vérifier la borne et un dialogue PNJ, clé Mistral absente ou fonctionnalité désactivée.
- Conserver le compte de test après recréation du conteneur avec le même volume. Si la livraison annonce une PWA installable, vérifier l'installation dans un navigateur compatible et la connexion depuis l'app installée.
- Joindre les preuves à la PR, sur **le même SHA**. Un `npm start` local n'est pas un `docker build`. Un build vert n'est pas une partie complète. Noter explicitement les étapes non vérifiées et ne pas les déclarer qualifiées.

## Mise en ligne et retour arrière

1. Attendre le **GO opérateur** pour promouvoir le candidat qualifié sur `deploy/coolify` et lancer le déploiement. Relever dans Coolify le **SHA réellement servi** et le dernier SHA sain avant changement ; ne pas déduire le SHA en ligne de la tête Git. L'endpoint `/api/health` ne renvoie pas le SHA.
2. Épingler le SHA complet validé dans Coolify, vérifier l'absence de déploiement concurrent et lancer une seule fois si ce SHA n'est pas déjà en service. Confirmer le commit dans les logs de déploiement ; vérifier le statut Healthy, l'accueil public, `/api/health`, le solo et une connexion WSS authentifiée de test.
3. Si l'image se construit mais que le service redémarre, lire la **première erreur** des logs du conteneur et vérifier la présence du secret en Runtime, sans afficher sa valeur. Ne pas changer le port ni désactiver le healthcheck pour masquer le symptôme. Si une régression se confirme après la bascule, sélectionner le dernier SHA sain et redéployer avec **le même volume `/data`**. S'il n'existe pas de version saine, arrêter uniquement l'application jeu sans supprimer le volume. Refaire les contrôles publics.
4. Noter dans la passation : SHA candidat, SHA servi confirmé, preuves et résultat du retour arrière si utilisé. Ne pas garder un « candidat courant » figé dans cette procédure ; consulter la PR et les refs vivantes.

## Développement local

```bash
npm ci
npm run dev
npm run check
```

---

## État vérifié — candidat `66f19cbd2f1c10840b92e84c5af3b47ce5177921` (17/12, GAMMA)

Vérifié localement sur ce SHA exact (worktree `deploy/coolify`) :

- `npm ci` + `npm run check` : **441 tests verts** (34 fichiers) + build Vite OK (inclut le test sweepIdle anti marche-dans-le-vide)
- `python3 tools/validate_world.py` : **12 salles valides**
- Recette navigateur (build prod local, port 3400, Brave headless) :
  - session : **7/7 PASS** — création compte → rechargement = reconnu auto (entrée directe au salon, WS connecté) → QUITTER supprime la session → session invalide nettoyée (`captures/recette-session17/`)
  - multi : **PASS** — 2 comptes → hall→park→salon → 2 sièges (side 1+2) → duel à 2 auto → rounds joués (`captures/recette-home17/`)
  - sélection/fiche : grande photo + flèches ◀ ▶, pas de portrait en double (`captures/recette-select17/`)
- Recette stop 4/4 PASS (`captures/recette-stop17/`) : arrêt au relâchement des touches, anim `idle` serveur, perte de focus = arrêt.
- Prod actuelle : `GET https://www.kernel-kombat-ii.duckdns.org/api/health` → 200 `{"status":"ok"}` (17/12). **SHA réellement servi non vérifié** (`/api/health` ne renvoie pas le SHA).
- **Ne pas saisir `HEAD` dans Coolify** : le HEAD du dépôt pointe sur `main` (`7f0c502`), pas sur `deploy/coolify`. Utiliser la branche `deploy/coolify` ou épingler le SHA complet ci-dessus.

Contenu du candidat : accueil 2 modes (SOLO RAPIDE / JOUER EN LIGNE) + PWA + réglages volume ; monde 12 salles (hall, labo, parc, salon, arène, temples, cathédrales, aventure×3) ; salon décoré + façade ; duels à 2 auto aux tables (fix sièges side 2) ; session persistée ; 22 images 17/12 importées en `assets-src/` (Root Archmage complet, Root Tux KO, props monde) ; sources hors de `public/` (727→125 Mo).

**Non fait / non vérifié** : installation PWA réelle non retestée sur ce SHA ; Docker build non re-joué depuis GAMMA (inchangé depuis PR #2) ; SHA servi en prod non lu ; secrets (Root Tux/Archmage) non sélectionnables volontairement.

## Déploiement (manuel, opérateur)

1. Coolify → application reliée à `propann/KERNEL-KOMBAT-II`, branche **`deploy/coolify`** (jamais `HEAD` = main), épingler le SHA complet `66f19cbd2f1c10840b92e84c5af3b47ce5177921`, **Deploy** (auto-deploy OFF).
2. Vérifier : statut Healthy, `GET /api/health` = 200, accueil public, connexion WSS de test, solo rapide, duel à 2 dans le salon.
3. **Retour arrière** : re-épingler le dernier SHA sain et redéployer **avec le même volume `/data`** (ne jamais supprimer le volume). Dernier SHA sain connu côté Git avant ce candidat : `c6f6c78`.
