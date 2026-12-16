# Recette démo — Vibe 2 — 2026-12-16

## SHA testés

| Rôle | SHA / branche |
|---|---|
| Base commune | `integration/demo-en-ligne` @ `b0a92a2` (inchangé) |
| Table double v2 (Vibe 2, PR #13) | `502b3664360b96aa803a113a047d255160060389` (`tache/D5E5-table-double-v2`) |
| Casting complet (Vibe 1) | `a2a62b682022ff691eebe9d84a1dc0ae38db94f6` (`tache/H2H3-casting`) |
| **Candidat recette publié** | **`c076440d28dd529c647456f77facff5295136d1e`** = merge des deux, branche `recette/candidat-502b366-a2a62b6` |
| `deploy/coolify` | `fcbe4f4` intact, non touché |

Conflit de merge : uniquement `server/net/worldWs.ts` ; résolu en gardant la validation serveur
des sièges + le cycle du duel (Vibe 2) ET la rediffusion des snapshots de sièges (PR #11) — le bloc
PR #11 était déjà présent verbatim côté Vibe 2. `world.ts` / `WorldView.tsx` : merge auto, rendu et
poses du casting conservés.

## 1. `npm run check` sur `c076440`

- **18/18 fichiers de tests, 256/256 tests OK** (46 s), incluant les tests d'horloge ±60 s
  (surchauffe), fin au chrono TIME, K.O. KO, motif de manche décisive.
- `vite build` OK (dist ~580 kO JS + assets).

## 2. Recette 2 navigateurs (Brave headless, comptes de test) sur `c076440`

Toutes les étapes jouées, captures dans `captures/` (hors dépôt) :

| Parcours | Résultat |
|---|---|
| Accueil → auth → monde | OK (la ligne « accueil chargé » du harness était un faux négatif : le titre est un `img alt`, l'auth fonctionne) |
| Hall → labo (porte) | OK |
| Chat isolé par salle (labo non reçu dans le hall et inversement) | OK |
| v2 : 2 sièges (avatars casting redhat/arch), assises FIXES pendant le compte à rebours (pixels identiques à 800 ms) | OK |
| Un seul duel lancé (1 battleId), table FIGHT | OK |
| Match 1 : victoire affichée avec les 2 noms + table (`FinalA104 vs FinalB170`, KO) | OK |
| Retour au salon, table RESULT, REVANCHE → nouveau countdown → nouveau duel | OK |
| Forfait en revanche → `battle:end` FORFEIT, noms conservés | OK |
| Match 3 : **vrai nul au chrono** (`winner:0, reason:"TIME"`), overlay « Match nul » avec les 2 noms | OK |
| Se lever avant le départ → annulation (WAITING), siège libéré, aucun duel, table FREE | OK |
| **Déconnexion pendant le countdown** (lab:2) → annulation, siège de C libéré (`[null, D]`), siège de D conservé, aucun duel, table reste WAITING | OK |
| Solo invité (`?mode=solo`, sans compte) → MATCH TERMINÉ → REVANCHE → match relancé | OK |
| Duel v1 complet (`?mode=net`) avec **deux vrais comptes** → sièges PC1/PC2 → fin de match → retour lobby | OK |

## 3. Les 12 combattants (`captures/fighters/`)

12 sélectionnables, un par un : portrait, **atlas servi et affiché** (`/assets/sprites/<id>.png` HTTP 200, 64–158 kO, aucun sprite de secours), manche complète jouée jusqu'au résultat (victoire ou défaite selon l'IA), **REVANCHE relance le match** : **12/12 OK**.
Captures par combattant : `figNN-<id>-0-select … -7-revanche` (sélection, portrait, idle, attaque, bouclier, impact, fin, revanche).

Root Tux et Root Archmage : **non câblés, hors sélection** (assets présents mais sans `fighterId`) — non déclarés jouables.

Salon : pour chaque combattant, avatar = fighter choisi (vérifié au register ET dans le monde), marche dans les **4 directions**, **assise fixe** au labo (hash pixels identique à 800 ms), chaise séparée visible : **12/12 OK**
(5 cas initially en échec étaient un artefact du harness — clic portrait wyścigé — rejoués verts : `sal00/02/04/07/08` OK au retest).

## 4. Matrice visuels réellement visibles dans le build

| Élément | Source | Export | Endroit en jeu | Statut |
|---|---|---|---|---|
| Accueil / titre | `public/assets/recup` + `tools/prepare_screen_assets.py` | `assets/screens/title.jpg` | Home / AuthScreen | intégré, vérifié (`v-01/02`) |
| Écran VS pré-match | idem | `assets/screens/vs.jpg` (+ `vs_banner.png`) | CharacterSelect → match | intégré, vérifié (`fig*-2/3`) |
| Sélection combattants | idem + atlas fighters | `assets/screens/select.jpg`, `assets/sprites/<id>.png` | CharacterSelect / AuthScreen | intégré, vérifié 12/12 |
| HUD combat | code + portraits | — | BattleHud | intégré, vérifié |
| Arènes | planches validées | `assets/stages/{redmond_cathedral,openspace,datacenter,windows_rack}.jpg` | BattleArena | intégré, vérifié |
| Victoire / défaite | idem | `victory.jpg`, `defeat.jpg`, bannières win/lose/draw | fin de match | intégré, vérifié (`fig00-6`) |
| Salon (monde) | `hall.tmj`, `linux_lab.tmj` + avatars `_world` | `assets/maps/*`, `assets/sprites/*_world` | WorldView | intégré, vérifié (hall, labo, tables, chat) |
| Avatars monde 4 directions + assise | `*_world` (casting) | spritesManifest | WorldView | intégré, vérifié 12/12 |
| **Borne Command Arcade** | mini-jeu MU-TH-UR-6001 | — | hall | **manquant — lot B** |
| **PNJ (Tux, Linus, Clippy)** | fiches personnalité + LLM | — | salon | **manquant — lot C** |

## 5. Multijoueur — qualification recette uniquement

Deux vrais clients (comptes de test) : hall→labo, visibilité/chat, duel v1, table double v2
(assise, countdown, victoire, égalité au timer, retour, revanche, annulation, déconnexion) : **tout vert**.
**Le multijoueur internet n'est PAS annoncé comme public** sur la seule foi de cette recette.

## 6. PWA

- `manifest.webmanifest` servi 200 (name, 3 icônes 192/512/maskable, `display: standalone`, `start_url: /`).
- `sw.js` servi 200, **service worker enregistré** (1 registration, scope `/`).
- **Installation réelle non vérifiée** : `beforeinstallprompt` ne se déclenche pas en headless — à rejouer sur un navigateur interactif (menu ⋮ → Installer).

## 7. Docker — **BLOQUANT sur GAMMA**

`docker: command not found` sur GAMMA. `npm start` ne compte pas comme preuve Docker.
Commandes exactes pour la machine qui fera le build (ex. IONOS), depuis `c076440` :

```bash
docker build -t kk2:c076440 .
docker image inspect kk2:c076440 --format '{{.Size}}'
docker run -d --name kk2-test -p 3000:3000 -v kk2-data-test:/data -e SESSION_SECRET="$(openssl rand -hex 32)" kk2:c076440
curl -sS http://localhost:3000/api/health        # attendu 200 {"status":"ok"}
# WSS auth + persistance : recréer le conteneur avec le MÊME volume, re-login 200, re-register 409
```

Taille mesurée sur le worktree : `public/assets/recup` 557 Mo + `assets-src` 95 Mo embarqués dans le
contexte (`COPY . .`), `dist` 637 Mo (copie de public incluse), node_modules 195 Mo → image estimée ~1,5 Go.
**Lot séparé proposé (non appliqué, aucune source supprimée)** : ajouter `assets-src/` et
`public/assets/recup/` au `.dockerignore`, build multi-stage avec `npm ci --omit=dev` dans l'image finale.

## 8. Coolify — préparation sans bascule

App confirmée selon `COOLIFY.md` : Dockerfile racine, port interne 3000, healthcheck `GET /api/health`,
domaine `https://www.kernel-kombat-ii.duckdns.org` (HTTPS/WSS même domaine), volume `/data` persistant,
`SESSION_SECRET` en variable runtime uniquement (jamais affichée), **auto-déploiement OFF**.
Aucun accès Coolify depuis GAMMA : le **SHA réellement servi et le dernier SHA sain sont à relever
dans l'UI Coolify par l'opérateur** (non déduits de Git). Retour arrière préparé : redeploy du SHA sain
épinglé avec le **même volume /data**, puis re-vérifier `/api/health` 200, `/` 200, connexion `/ws`.

## 9. Blocages restants

1. Build/run Docker + persistance `/data` : à exécuter sur IONOS (commandes §7).
2. Installation PWA réelle : à vérifier sur navigateur interactif.
3. Lot A : « deux claviers non qualifiés » sans essai physique à deux claviers USB sur GAMMA.
4. Lots B (borne) et C (PNJ) : non démarrés dans ce SHA.

Aucun push vers `main` / `deploy/coolify`, aucune fusion, aucun déploiement — en attente du GO opérateur.
