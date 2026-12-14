# Déploiement sur Coolify

KERNEL KOMBAT II tient en **un seul service** : `server.ts` sert le client buildé
(`dist/`) en HTTP statique et le WebSocket multijoueur sur `/ws`, sur le même port.

## Créer le service

1. Coolify → **New Resource → Application**
2. Source : dépôt GitHub `propann/KERNEL-KOMBAT-II`, branche `main`
3. **Build Pack** : `Dockerfile` (détection auto à la racine du dépôt)
4. **Ports** : exposé `3000` → mappe le port public souhaité dessus

## Variables d'environnement

| Variable | Valeur | Rôle |
|---|---|---|
| `NODE_ENV` | `production` | sert `dist/` au lieu du dev Vite |
| `PORT` | `3000` | port d'écoute (HTTP + WS) |
| `DATA_DIR` | `/data` | comptes utilisateurs (`users.json`) |
| `SESSION_SECRET` | chaîne aléatoire longue | signature des tokens de session |
| `APP_URL` | URL publique du service |Liens/invitations |
| `GEMINI_API_KEY` | (optionnel) | fonctionnalités IA |

## Volume persistant

Monte un volume Coolify sur **`/data`** (DATA_DIR) pour conserver les comptes
entre les redéploiements.

## Vérification

- `GET /` → 200, HTML du jeu
- `GET /ws` → réponse WebSocket (400/426 hors handshake WS attendu)
- Le jeu se connecte automatiquement à `ws(s)://<host>/ws`
