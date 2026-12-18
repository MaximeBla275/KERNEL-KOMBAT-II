# Historique de recette du 17 décembre 2026

Archive : ces anciens SHA ne sont pas des cibles de déploiement.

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
