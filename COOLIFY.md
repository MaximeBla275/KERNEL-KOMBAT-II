# Déploiement sur Coolify

KERNEL KOMBAT II tient en **un seul service** : `server/index.ts` sert le client buildé
(`dist/`) en HTTP statique, l'API REST (`/api/*`) et le WebSocket multijoueur sur `/ws`,
sur **un seul port**. Aucun second backend, aucun port public supplémentaire.

## Application déjà reliée au dépôt

| Paramètre | Valeur |
|---|---|
| Dépôt | `propann/KERNEL-KOMBAT-II` |
| Branche / SHA candidat | **`integration/demo-en-ligne`** (SHA `6c6b908` au 2026-12-15) ou SHA épinglé — **pas `main` en recette** |
| Build Pack | `Dockerfile` (détection auto à la racine, ou champ « Dockerfile » = `/Dockerfile`) |
| Port exposé | `3000` (conteneur) — **aucun mapping public direct** : le trafic passe uniquement par le domaine HTTPS géré par le proxy (Traefik) |
| Domaine | `https://www.kernel-kombat-ii.duckdns.org` (HTTPS via le proxy Coolify) — le client ouvre `wss://www.kernel-kombat-ii.duckdns.org/ws` |
| Healthcheck | `GET /api/health` → 200 `{status:"ok",...}` (aussi câblé en `HEALTHCHECK` dans le Dockerfile) |
| Volume | volume dédié monté sur **`/data`** (`DATA_DIR=/data`) — comptes `users.json` persistés entre redéploiements |

## Variables d'environnement

| Variable | Valeur | Rôle |
|---|---|---|
| `NODE_ENV` | `production` | sert `dist/` + exige `SESSION_SECRET` (arrêt clair sinon, voir `server/config.ts`) |
| `PORT` | `3000` | port d'écoute unique (HTTP + WS) |
| `DATA_DIR` | `/data` | persistance des comptes (volume Coolify) |
| `SESSION_SECRET` | chaîne aléatoire longue | **fournie uniquement à l'exécution** (variable d'environnement Coolify), jamais commitée dans Git, jamais affichée dans les logs |
| `APP_URL` | URL publique HTTPS du service | liens/invitations |

## Recette — pas d'auto-déploiement

Pendant la recette : **désactiver l'auto-déploiement** sur push (Coolify → service → Auto Deploy OFF).
Chaque candidat est déployé manuellement depuis la branche/le SHA choisi, testé, puis validé. **Candidat courant : `integration/demo-en-ligne` — STOP avant merge ou Deploy sans GO opérateur.**

### Vérifications de recette (à faire sur le candidat)

- `GET /` → 200 (HTML du jeu, `dist/index.html`)
- `GET /api/health` → 200 JSON
- Connexion WebSocket réelle sur `wss://<domaine>/ws` (handshake + `hello`/`auth`)
- Persistance : créer un compte de test, redéployer/recréer le conteneur (même volume `/data`), se reconnecter → le compte est toujours là
- Hors handshake WS, `GET /ws` répond 400/426 (attendu)

### Revenir au dernier SHA sain sans effacer `/data`

1. Noter le SHA sain actuel (dernier déploiement validé) — ex. dans `docs/TACHES.md` ou le changelog de recette.
2. Coolify → service → **Redeploy** avec le SHA sain épinglé (champ « Build → Commit SHA »), ou `git revert` du commit fautif sur la branche de recette puis redeploy de la branche. **Ne pas supprimer le service ni le volume.**
3. Le volume `/data` reste monté tel quel : comptes et données inchangés.
4. Re-vérifier `GET /api/health` → 200 puis `GET /` → 200, et une connexion `/ws`.

## Développement local (hors Coolify)

```bash
npm ci
npm run dev        # Vite en middleware + serveur sur http://localhost:3000
```

Build + démarrage façon production (équivalent du conteneur, sans Docker) :

```bash
npm ci && npm run build
NODE_ENV=production PORT=3000 DATA_DIR=./data SESSION_SECRET=<secret-long> npm start
```

> Note recette 2026-12-15 : Docker n'étant pas disponible sur le poste de build (GAMMA),
> la **construction d'image** (`docker build`) n'a pas été exécutée ici ; le runtime de
> production ci-dessus a été validé à la place sur la branche `integration/demo-en-ligne`
> (SHA `6c6b908`) : `GET /` 200, `GET /api/health` 200, WS `/ws` auth OK, `manifest.webmanifest`
> et `sw.js` servis, compte de test persisté après recréation du process (même `DATA_DIR`,
> `SESSION_SECRET` stable, re-login 200, re-register 409, ancien jeton WS toujours accepté).
> **Restera à valider sur IONOS** : le build Docker réel et le déploiement Coolify.
