# KERNEL KOMBAT II — Architecture cible

> Comment le code doit être organisé pour réaliser `VISION.md`. Les IA de code suivent ce plan ;
> toute entorse se discute d'abord et se note dans § 9 (journal des décisions).

## 1. Principes non négociables

1. **Le serveur fait autorité** sur tout ce qui compte : position valide, sièges, combat, dégâts,
   chrono, résultats, stats. Le client envoie des **intentions** (« je veux aller là », « j'ai tapé ça »).
2. **Un seul moteur de règles** (`src/shared/combat/`) utilisé par le solo ET le serveur. Code pur :
   ni React, ni DOM, ni WebSocket, ni `Date.now()` direct (le temps est passé en paramètre).
3. **Types et protocole partagés** (`src/shared/protocol/`) : un message = un type TypeScript + une
   fonction de validation. Le serveur valide **tout** ce qui arrive.
4. **Les cartes du monde sont des données** (fichiers Tiled `.tmj`), lues par le client (affichage)
   et par le serveur (collisions, portes, sièges). Aucune coordonnée de meuble en dur dans le code.
5. **Les animations sont des données** (JSON Aseprite). Aucun découpage de sprite en dur.
6. **Un seul processus, un seul port** (déploiement Coolify simple).

## 2. Pile technique

| Partie | Choix | Pourquoi |
|---|---|---|
| Langage | TypeScript partout | déjà en place |
| Interface (menus, chat, formulaires, HUD texte) | React 19 + Tailwind | déjà en place |
| **Monde vu de dessus** | **Phaser 3** dans un composant React | cartes Tiled, caméra, collisions, animations Aseprite : tout est fourni |
| Arène de combat | renderer canvas actuel (`pixelArtRenderer.ts`), à faire évoluer | fonctionne déjà ; migration Phaser possible plus tard |
| Serveur | Node + Express + `ws` | déjà en place |
| Cartes | **Tiled** (éditeur gratuit) → JSON `.tmj` | standard, lisible par Phaser et par le serveur |
| Sprites | **Aseprite** → PNG + JSON | tags d'animation |
| Stockage | `users.json` puis **SQLite** (`better-sqlite3`) dès le classement | un fichier, pas de serveur de base de données |
| Tests | **Vitest** | rapide, TypeScript natif |
| Validation des messages | **zod** | schéma = type |

## 3. Arborescence cible

```
KERNEL-KOMBAT-II/
├─ CLAUDE.md / AGENTS.md        règles pour les IA de code
├─ docs/                        vision, architecture, protocole, tâches, sprites, corrections
├─ server/                      (remplace server.ts monolithique)
│  ├─ index.ts                  démarrage HTTP + WS + statique
│  ├─ config.ts                 variables d'environnement validées
│  ├─ http/auth.ts              /api/auth/*, /api/profile, /api/health
│  ├─ store/                    users (JSON puis SQLite), matchs, classement
│  ├─ net/connection.ts         auth WS, heartbeat, limites de débit, envoi
│  ├─ world/world.ts            liste des salles, entrée/sortie, déplacement entre salles
│  ├─ world/room.ts             joueurs d'une salle, chat, diffusion ciblée, tick 10 Hz
│  ├─ world/mapData.ts          lecture des .tmj : collisions, portes, tables, sièges, spawns
│  ├─ tables/table.ts           sièges, compte à rebours, file d'attente, spectateurs
│  ├─ tables/battleRuntime.ts   un combat en cours (utilise src/shared/combat)
│  └─ bots/cpuTyper.ts          IA qui tape (partagée avec le solo si possible)
├─ src/
│  ├─ shared/                   ⚠ importé par le client ET le serveur, code pur uniquement
│  │  ├─ combat/                rules.ts, commandParser.ts, commands/*.ts, constants.ts
│  │  ├─ protocol/              messages.ts (zod), version.ts
│  │  ├─ world/                 types des salles/tables, ids
│  │  └─ fighters.ts            roster, stats, camps
│  ├─ client/
│  │  ├─ net/socket.ts          connexion, reconnexion, file d'envoi
│  │  ├─ world/                 scène Phaser : WorldScene.ts, PlayerSprite.ts, interpolation
│  │  ├─ battle/                arène (renderer actuel), terminal, HUD
│  │  ├─ solo/                  mode solo (réutilise battle/ + shared/combat)
│  │  ├─ intro/                 IntroSequence.tsx
│  │  └─ ui/                    menus RPG, chat, profil, options
│  └─ App.tsx
├─ public/assets/
│  ├─ maps/                     hall.tmj, linux_lab.tmj, … + tilesets .png/.tsj
│  ├─ sprites/fighters/         <perso>.png + .json (combat, case 128)
│  ├─ sprites/world/            <perso>_world.png + .json (monde, case 48×64)
│  ├─ portraits/  stages/  ui/  intro/  audio/
└─ tests/                       tests Vitest (règles, parser, protocole, cartes)
```

La migration se fait **par petites étapes** (voir `TACHES.md`) : on déplace un module, on garde
le jeu fonctionnel à chaque commit.

## 4. Le monde côté serveur

```mermaid
classDiagram
  class World { rooms: Map~RoomId, Room~ ; playerRoom: Map~UserId, RoomId~ ; changeRoom() }
  class Room { id ; map: MapData ; players: Map~UserId, WorldPlayer~ ; tables: Map~TableId, Table~ ; chat ; tick() }
  class Table { id ; kind: free|ranked|bot ; seats: [UserId?, UserId?] ; queue ; spectators ; countdown ; battle? }
  class BattleRuntime { state: BattleState ; apply(intent) ; tick(now) }
  class MapData { collision grid ; doors ; seats ; spawns ; interactables }
  World "1" --> "*" Room
  Room "1" --> "*" Table
  Room --> MapData
  Table "1" --> "0..1" BattleRuntime
```

### 4.1 Déplacements (style RPG, sans triche)
- Le client se déplace **tout de suite** à l'écran (réactivité) et envoie sa position à **15 Hz max**.
- Le serveur vérifie : vitesse plausible (marche / course), pas dans un mur (grille de collision de la
  carte), dans les limites de la salle. Sinon il **corrige** (`world:correct`) et le client se recale.
- Le serveur diffuse **à la salle uniquement**, **10 fois par seconde**, les positions qui ont changé.
- Le client **interpole** les autres joueurs (affichage ~100 ms en retard) pour un mouvement fluide.

### 4.2 Changer de salle
Le joueur marche sur une **zone de porte** (objet Tiled `door` avec `targetRoom` et `targetSpawn`).
Le serveur vérifie qu'il est bien dessus, le retire de la salle A, l'ajoute à B, lui envoie
`room:snapshot` de B. Le client fait un fondu au noir pendant ce temps.

### 4.3 Tables
- Un objet Tiled `table` (id, kind) + 2 objets `seat` (tableId, side 1|2) + 1 objet `table_screen`.
- S'asseoir : le joueur doit être à moins de 24 px du siège. Le serveur le « colle » au siège.
- Machine à états d'une table :

```mermaid
stateDiagram-v2
  [*] --> Libre
  Libre --> UnAssis: 1 joueur s'assoit
  UnAssis --> Libre: il se lève
  UnAssis --> CompteARebours: 2ᵉ joueur s'assoit
  CompteARebours --> UnAssis: l'un se lève / part
  CompteARebours --> Combat: 3 s
  Combat --> Resultat: MATCH_OVER
  Combat --> Pause: un joueur coupé (grâce 10 s)
  Pause --> Combat: il revient
  Pause --> Resultat: forfait
  Resultat --> UnAssis: le perdant cède (file d'attente)
  Resultat --> CompteARebours: revanche / joueur suivant
  Resultat --> Libre: les deux partent
```

## 5. Le combat

- `src/shared/combat/rules.ts` expose des **fonctions pures** :
  `createBattle(p1, p2, options)`, `applyTyping(state, side, text, now)`,
  `applyExecute(state, side, text, now)`, `tick(state, now)` → renvoient le nouvel état + la liste
  des **événements** (attaque, K.O., fin de round…).
- Le serveur appelle ces fonctions et diffuse état + événements aux 2 combattants et aux spectateurs.
- Le solo appelle **les mêmes** fonctions en local.
- Durée de frappe : mesurée par celui qui fait autorité (serveur en ligne, navigateur en solo).
- Fréquence : état complet du combat envoyé à chaque changement + au moins 1 fois/s (chrono).

## 6. Le client

| Écran | Techno | Rôle |
|---|---|---|
| Intro, titre, menus | React | séquence d'intro, choix SOLO / EN LIGNE |
| Connexion, création du perso | React | formulaires |
| **Monde** | Phaser dans `<WorldView/>` + surcouches React (chat, menu RPG, bulles) | promenade, salles, tables |
| Combat | composant arène actuel | en plein écran par-dessus le monde (le monde reste chargé derrière) |
| Solo | mêmes composants combat, moteur local | |

Le client garde **un seul** objet de connexion (`client/net/socket.ts`) : reconnexion automatique
avec attente croissante (1 s, 2 s, 4 s… max 15 s), renvoi de `hello` avec le jeton, et retour au
combat en cours si le serveur l'a gardé.

## 7. Sécurité (petit service public)

- Jeton HMAC signé avec `SESSION_SECRET` (obligatoire en production), 7 jours.
- `trust proxy` (Traefik de Coolify), limites de débit par compte ET par IP.
- `maxPayload` 4 Ko, fermeture si pas de `hello` sous 5 s, ping/pong 15 s.
- Chat : longueur 140, débit 2 msg/s, caractères de contrôle retirés, affichage en texte seul (jamais de HTML).
- Validation zod de chaque message entrant ; message invalide = ignoré + compteur ; trop d'erreurs = déconnexion.

## 8. Performances visées

| Mesure | Cible |
|---|---|
| Joueurs connectés | 50 |
| Joueurs par salle | 20 |
| Combats simultanés | 7 (une par table) |
| Trafic par joueur dans le monde | < 5 Ko/s |
| Délai perçu en combat | < 150 ms aller-retour |
| Mémoire du conteneur | < 300 Mo |

## 9. Journal des décisions

| Date | Décision | Raison |
|---|---|---|
| 15/12/2026 | Monde vu de dessus avec plusieurs salles et plusieurs tables | vision de l'utilisateur |
| 15/12/2026 | Phaser 3 pour le monde (proposé, à confirmer) | cartes Tiled + caméra + animations sans tout réécrire |
| 15/12/2026 | Combat : on garde le renderer canvas actuel au départ | il fonctionne, on évite une réécriture |
| 15/12/2026 | Un seul conteneur sur Coolify, état en mémoire | petit service, simple à opérer |
| 15/12/2026 | Moteur de combat pur dans `src/shared/combat/rules.ts` (createBattle/applyTyping/applyExecute/tick, temps injecté) | un seul moteur pour le solo et le serveur, testable sans réseau |
| 15/12/2026 | `server.ts` monolithique découpé en `server/` (config, store/users, http/auth, net/state+battle+ws, index.ts), comportement v1 inchangé | maintenable, prêt pour world/ et tables/ |
