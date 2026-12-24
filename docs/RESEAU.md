# KERNEL KOMBAT II — Partie réseau

> Description de ce qui **existe** dans `server.ts` (commit `aed60b5`), du protocole échangé
> entre le navigateur et le serveur, du déploiement Coolify, puis de ce qu'il faut ajouter.

## 1. Vue d'ensemble

Un seul programme Node (`server.ts`) fait tout, sur **un seul port (3000)** :

```mermaid
flowchart LR
  subgraph Navigateur
    A[Client React<br/>App.tsx]
  end
  subgraph Coolify["Coolify (1 conteneur)"]
    T[Proxy Traefik<br/>HTTPS + WSS] --> S
    S[server.ts<br/>Express + ws]
    S --> F[(/data/users.json<br/>volume persistant)]
  end
  A -- "HTTPS : /api/auth/*, /api/profile" --> T
  A -- "WSS : /ws (salon + combat)" --> T
  A -- "HTTPS : / (fichiers du jeu, dist/)" --> T
```

| Rôle | Techno | Où |
|---|---|---|
| Fichiers du jeu (HTML/JS/images) | Express static sur `dist/` | `server.ts` fin de fichier |
| Comptes (inscription, connexion, profil) | API REST JSON | `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `PATCH /api/profile` |
| Salon + combat en direct | WebSocket (lib `ws`) | chemin `/ws` |
| Sauvegarde | fichier JSON | `DATA_DIR/users.json` |
| Santé (pour Coolify) | `GET /api/health` | renvoie `onlinePlayers`, `matchActive` |

**Principe clé : le serveur fait autorité.** Le client n'envoie que *ce que le joueur tape* ; c'est le
serveur qui analyse la commande (`parseCommand`), calcule les dégâts, gère la vie, le chrono, les
rounds et le vainqueur. Le client se contente d'afficher. Un tricheur ne peut donc pas s'inventer
des dégâts (sauf le bonus de vitesse, voir `CORRECTIONS.md`).

Le **mode SOLO** n'utilise pas du tout le réseau : tout tourne dans le navigateur
(`LocalGame.tsx` → `BattleArena.tsx`), sans compte.

## 2. Authentification

1. Le client appelle `POST /api/auth/register` ou `/api/auth/login` avec `{ username, password }`.
2. Le serveur vérifie le mot de passe (hachage **scrypt** + sel, comparaison à temps constant).
3. Il renvoie un **jeton** : `base64url({uid, exp}) + "." + signature HMAC-SHA256(SESSION_SECRET)`,
   valable **7 jours**. Il porte aussi un numéro de session : changer le mot de passe, utiliser un code
   de secours ou supprimer le compte invalide tous les anciens jetons et ferme les WebSockets ouverts (code 4001).
4. Le client garde le jeton **en mémoire** (pas dans le navigateur → perdu au F5).
5. Ce jeton sert pour l'API (`Authorization: Bearer <jeton>`) et pour ouvrir le WebSocket
   (premier message `auth`).

Limite : 25 tentatives / minute / IP sur `register` et `login`.

## 3. Protocole WebSocket

Tous les messages sont du JSON de la forme `{ "event": "<nom>", "data": { ... } }`.

### 3.1 Client → serveur

| Événement | Données | Quand | Contrôles côté serveur |
|---|---|---|---|
| `auth` | `{ token }` | tout de suite après l'ouverture | jeton valide sinon `auth:error` + fermeture ; une 2ᵉ connexion du même compte éjecte la 1ʳᵉ |
| `lobby:move` | `{ x, y, facing }` | le joueur marche | max 1 toutes les 30 ms, bornes de la salle 640×400, interdit si assis |
| `lobby:chat` | `{ text }` | message de chat | max 1 toutes les 450 ms, 140 caractères, caractères de contrôle retirés |
| `lobby:sit` | `{ seat: 1 \| 2 }` | clic sur une chaise | refusé si combat en cours ou chaise prise |
| `lobby:stand` | `{}` | se lever | refusé si combat en cours |
| `lobby:start_bot` | `{}` | combat immédiat contre l'IA | le joueur prend la chaise 1, un bot du camp opposé la 2 |
| `lobby:spectate` | `{ watching: bool }` | regarder / arrêter de regarder | — |
| `battle:typing` | `{ text }` | **à chaque frappe** du combattant | seulement si on est P1 ou P2 ; 120 caractères |
| `battle:execute` | `{ text, typingDurationMs }` | touche Entrée | seulement P1/P2 ; 160 caractères |
| `battle:leave` | `{}` | quitter l'écran de combat | combattant → combat annulé ; spectateur → arrête de regarder |

### 3.2 Serveur → client(s)

| Événement | Données | Envoyé à |
|---|---|---|
| `auth:ok` | `{ user: UserProfile }` | le joueur |
| `auth:error` | `{ error }` | le joueur (puis fermeture) |
| `lobby:snapshot` | `LobbySnapshot` (joueurs, 45 derniers messages, chaises, compte à rebours, combat en cours) | tous |
| `lobby:player_moved` | `{ id, x, y, facing }` | tous |
| `lobby:chat` | `ChatMessage` | tous |
| `lobby:bubble` | `{ id, text, until }` | tous |
| `battle:start` | `NetBattleState` | tous |
| `battle:state` | `NetBattleState` (vie, super, surchauffe, bouclier, rounds, chrono, phase, prompt en direct) | tous |
| `battle:attack` | `NetBattleAttackEvent` (commande, nom du coup, domaine, OS, étoiles, dégâts, soin…) | tous |
| `battle:ended` | `{}` | tous |

Les types exacts sont dans `src/types/multiplayer.ts` (partagé client/serveur).

### 3.3 Cycle de vie d'une partie en ligne

```mermaid
sequenceDiagram
  participant A as Joueur A
  participant S as Serveur
  participant B as Joueur B
  A->>S: POST /api/auth/login
  S-->>A: { token, user }
  A->>S: WS /ws  puis  auth{token}
  S-->>A: auth:ok
  S-->>A: lobby:snapshot (à tous)
  A->>S: lobby:sit{seat:1}
  B->>S: lobby:sit{seat:2}
  S-->>A: lobby:snapshot countdown 3..2..1 (à tous)
  S-->>B: battle:start (à tous)
  loop chaque frappe
    A->>S: battle:typing{text}
    S-->>B: battle:state (+ battle:attack "LIVE TOKEN" si nouveau mot valide)
  end
  A->>S: battle:execute{text}
  S-->>B: battle:attack + battle:state
  Note over S: vie à 0 → ROUND_END (2,2 s) → round suivant ou MATCH_OVER
  S-->>A: battle:state MATCH_OVER, puis battle:ended + lobby:snapshot
```

### 3.4 États côté serveur

```mermaid
stateDiagram-v2
  [*] --> SalonLibre
  SalonLibre --> CompteARebours: 2 chaises occupées
  CompteARebours --> SalonLibre: quelqu'un se lève / part
  CompteARebours --> FIGHT: 3 s écoulées
  SalonLibre --> FIGHT: lobby:start_bot
  FIGHT --> ROUND_END: K.O. ou chrono à 0
  ROUND_END --> FIGHT: personne n'a 2 rounds (2,2 s)
  ROUND_END --> MATCH_OVER: 2 rounds gagnés
  MATCH_OVER --> SalonLibre: 3,2 s (stats sauvegardées)
  FIGHT --> SalonLibre: un combattant part / se déconnecte
```

### 3.5 Règles de combat appliquées par le serveur

| Règle | Valeur actuelle |
|---|---|
| Vie de départ | 140 |
| Chrono | 99 s, décompté par le serveur (1 tick/s) |
| Rounds | 2 gagnants |
| Jab en direct | chaque nouveau mot valide tapé = 2 dégâts (3 pour Ballmer), ne peut pas mettre K.O. |
| Super | +14 + 5×étoiles par commande ; à 100 avec une commande ≥ 3★ = super combo |
| Surchauffe | 2 commandes d'affilée → bloqué 2,7 s (2,1 s pour Arch) |
| Contre | être touché remet à zéro sa propre surchauffe |
| Bouclier | commande « bouclier » = +2 charges (max 3) ; chaque charge réduit un coup de 30 % |
| Bot | tape 1 caractère / 140 ms, pause 1,7 s entre deux commandes |

> Ces règles existent **aussi** dans `BattleArena.tsx` pour le solo, avec des différences.
> À fusionner dans un module commun (voir `CORRECTIONS.md` § 3).

## 4. Déploiement sur Coolify (petit service unique)

Le jeu tourne comme **une seule application Coolify** construite avec le `Dockerfile` du dépôt.
Un seul conteneur suffit largement (un salon, quelques dizaines de joueurs).

### 4.1 Réglages de l'application

| Réglage Coolify | Valeur |
|---|---|
| Source | GitHub `propann/KERNEL-KOMBAT-II`, branche `deploy/coolify`, SHA complet épinglé (voir `../COOLIFY.md`) |
| Build Pack | `Dockerfile` |
| Port exposé | `3000` |
| Domaine | `https://www.kernel-kombat-ii.duckdns.org` (HTTPS → le jeu passe tout seul en `wss://`) |
| Healthcheck | chemin `/api/health`, port 3000 |
| Volume persistant | monté sur **`/data`** (sinon les comptes disparaissent à chaque déploiement) |
| Instances | **1 seule** (l'état du salon est en mémoire : 2 conteneurs = 2 salons séparés) |
| Ressources | 256 Mo de RAM suffisent ; 0,5 CPU |

### 4.2 Variables d'environnement

| Variable | Valeur | Obligatoire |
|---|---|---|
| `NODE_ENV` | `production` | oui (déjà dans le Dockerfile) |
| `PORT` | `3000` | oui (déjà dans le Dockerfile) |
| `DATA_DIR` | `/data` | oui (déjà dans le Dockerfile) |
| `SESSION_SECRET` | longue chaîne aléatoire (`openssl rand -hex 32`) | **oui** — sans elle, chaque redéploiement déconnecte tout le monde |
| `APP_URL` | l'URL publique | non (pas encore utilisée) |

### 4.3 Nom de domaine : `www.kernel-kombat-ii.duckdns.org`

Le chemin d'un joueur : `www.kernel-kombat-ii.duckdns.org` → DuckDNS donne l'IP publique de la box
→ la box redirige 80/443 vers la machine Coolify → Traefik → conteneur du jeu (port 3000).

| Vérification | Comment | Attendu |
|---|---|---|
| Le nom pointe vers la bonne IP | `nslookup www.kernel-kombat-ii.duckdns.org` | l'IP publique actuelle de la box (comparer avec ifconfig.me) |
| L'IP se met à jour toute seule | le petit programme de mise à jour DuckDNS (cron ou conteneur) tourne sur une machine du réseau | IP DuckDNS = IP publique, même après un redémarrage de la box |
| Ports ouverts sur la box | redirection **80** et **443** TCP → IP locale de la machine Coolify | le certificat HTTPS peut être obtenu |
| Certificat HTTPS | dans Coolify, champ Domaine = `https://www.kernel-kombat-ii.duckdns.org` ; Coolify demande le certificat Let's Encrypt tout seul (il faut le port 80 ouvert) | cadenas dans le navigateur |
| Test depuis l'extérieur | téléphone en 4G/5G (pas en Wi-Fi maison) | le jeu s'ouvre |

À savoir :
- **Avec `www`** : le 24/12/2026, seule l'adresse en `www.` a un certificat valide. Sans `www`, le navigateur
  affiche une alerte de sécurité. Pour l'accepter aussi, ajouter les deux domaines dans Coolify.
- **Depuis la maison**, certaines box ne savent pas « revenir » sur leur propre IP publique
  (NAT loopback) : le site marche en 4G mais pas en Wi-Fi. Solution : le DNS local de la maison
  répond l'IP locale de la machine Coolify pour `www.kernel-kombat-ii.duckdns.org`
  (entrée DNS locale / « réécriture DNS »).
- Le port 3000 n'a **pas** besoin d'être ouvert sur la box : seul Traefik (80/443) est exposé.

### 4.4 Points d'attention propres à Coolify

- **WebSocket** : le proxy Traefik de Coolify laisse passer les WebSockets sans réglage spécial.
  Si le salon reste vide, vérifier dans la console du navigateur que `wss://…/ws` répond `101`.
- **Vraie IP des joueurs** : le serveur voit l'IP du proxy, pas celle du joueur. Il **faut** ajouter
  `app.set('trust proxy', 1)` dans `server.ts`, sinon la limite de connexions est commune à tous.
- **Redéploiement = salon vidé** : les joueurs connectés sont déconnectés, le client se reconnecte
  seul au bout de 2 s ; un combat en cours est perdu. Déployer hors des heures de jeu.
- **Sauvegarde** : seul `/data/users.json` est à sauvegarder (sauvegarde des volumes Coolify,
  ou une copie programmée).
- **Coupure des connexions inactives** : certains proxys coupent un WebSocket silencieux après
  ~60-100 s. Le ping/pong prévu (§ 5) évite ça.

### 4.5 Vérifier après déploiement

| Test | Résultat attendu |
|---|---|
| Ouvrir `https://www.kernel-kombat-ii.duckdns.org/` | écran titre du jeu |
| Ouvrir `https://www.kernel-kombat-ii.duckdns.org/api/health` | `{"status":"ok","onlinePlayers":0,"matchActive":false}` |
| Créer un compte, entrer dans le salon | son personnage apparaît |
| 2ᵉ navigateur (ou navigation privée), 2ᵉ compte | les deux se voient bouger, le chat marche |
| Les deux s'assoient | compte à rebours 3-2-1 puis combat |
| Redéployer, se reconnecter | le compte et les victoires sont toujours là (volume OK) |

## 5. Évolutions réseau à faire (dans l'ordre)

> La cible complète (monde à plusieurs salles, plusieurs tables, reconnexion) est spécifiée dans
> **`PROTOCOLE_V2.md`** et découpée en tâches dans `TACHES.md` (bloc D). Le tableau ci-dessous
> reste valable pour durcir la v1 en attendant.

| # | Évolution | Pourquoi | Comment (résumé) |
|---|---|---|---|
| 1 | `trust proxy`, `maxPayload`, délai d'`auth` 5 s, `SESSION_SECRET` obligatoire | sécurité de base derrière Coolify | quelques lignes dans `server.ts` |
| 2 | **Heartbeat** ping/pong 15 s | plus de joueurs fantômes, pas de coupure proxy | `ws.ping()` + drapeau `isAlive` |
| 3 | **Durée de frappe mesurée par le serveur** | supprimer la triche sur le bonus vitesse | horodater le 1ᵉʳ `battle:typing` |
| 4 | **Limite de débit sur `battle:typing`** + envoi des `battle:*` aux seuls combattants et spectateurs | moins de trafic, moins d'abus | compteur par client, filtre `watchingBattle` |
| 5 | **Reconnexion en combat** (grâce 10 s) puis forfait | une micro-coupure ne doit pas tuer le match | garder la place, `battle:state` à la reconnexion |
| 6 | **Version de protocole** dans `auth` | éviter un vieux client contre un nouveau serveur | `protocol: 1`, refus sinon + message « rechargez » |
| 7 | **Règles de combat partagées** (`combatRules.ts`) | solo et réseau identiques | module pur + tests |
| 8 | **Plusieurs tables** (salles) | plusieurs combats en même temps | `Map<tableId, Battle>` au lieu d'une variable globale ; `lobby:sit {table, seat}` |
| 9 | **File d'attente / « Prochain ! »** | rotation à la table quand il y a du monde | liste FIFO par table |
| 10 | **Classement** (ELO simple) + historique des matchs | motivation | passer de `users.json` à SQLite (`better-sqlite3`) |
| 11 | Spectateurs : réactions emoji, compteur | ambiance | `lobby:react` limité |

Hors sujet pour un petit service : plusieurs conteneurs, Redis, matchmaking mondial. Inutile tant
qu'un seul salon suffit.

## 6. Tester le réseau à la main

En local : `npm install` puis `npm run dev` → `http://localhost:3000`.

| Test | Comment |
|---|---|
| 2 joueurs | une fenêtre normale + une fenêtre de navigation privée, 2 comptes |
| Joueur sur un autre PC du réseau | `http://<IP-du-PC>:3000` (le serveur écoute sur `0.0.0.0`) |
| Voir les messages | outils de développement du navigateur → Réseau → `ws` → onglet Messages |
| Couper un joueur | fermer l'onglet en plein combat → l'autre doit voir « s'est déconnecté » |
