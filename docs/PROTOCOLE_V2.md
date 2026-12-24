# KERNEL KOMBAT II — Protocole réseau v2 (monde à plusieurs salles et tables)

> Spécification à implémenter. Le protocole v1 actuel (un seul salon, une seule table) est décrit
> dans `RESEAU.md` § 3. La v2 le **remplace** entièrement.
> Source de vérité dans le code : `src/shared/protocol/messages.ts` (schémas zod).

## 1. Enveloppe

Chaque message WebSocket est un JSON :

```json
{ "t": "room:move", "d": { ... }, "s": 42 }
```

| Champ | Sens |
|---|---|
| `t` | type du message (texte, `domaine:action`) |
| `d` | données (objet, peut être `{}`) |
| `s` | numéro de séquence **envoyé par le client** (entier croissant), facultatif ; le serveur le renvoie dans `ack`/`error` quand c'est utile |

Limites : 4 Ko par message, 30 messages/s par connexion (au-delà : ignorés ; 3 dépassements en 10 s : déconnexion).

## 2. Identifiants

| Type | Format | Exemple |
|---|---|---|
| `UserId` | `usr_` + 16 hexa | `usr_3fa9c0d1e2b45a67` |
| `RoomId` | nom fixe | `hall`, `linux_lab`, `redmond_office`, `noc`, `arcade`, `cafeteria`, `trophies` |
| `TableId` | `<roomId>:<n>` | `linux_lab:1` |
| `BattleId` | `b_` + horodatage + 4 hexa | `b_1765800000000_a1f3` |
| `Side` | `1` ou `2` | |
| `Dir` | `up` `down` `left` `right` | |

## 3. Connexion

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Serveur
  C->>S: (HTTP) POST /api/auth/login → { token, user }
  C->>S: ouvre wss://www.kernel-kombat-ii.duckdns.org/ws
  C->>S: hello { token, protocol: 2, resume: true }
  alt jeton valide et bon protocole
    S-->>C: welcome { user, serverTime, roomId, battle? }
    S-->>C: room:snapshot { ... }
  else
    S-->>C: error { code: "AUTH" | "PROTOCOL" } puis fermeture
  end
  loop toutes les 15 s
    S-->>C: ping (WebSocket natif)
    C-->>S: pong
  end
```

- Pas de `hello` sous 5 s → fermeture.
- Même compte ouvert ailleurs → l'ancienne connexion reçoit `error {code:"REPLACED"}` puis est fermée.
  Pendant un duel, le nouvel onglet reprend le combat sans pause ni défaite ; hors combat, l'ancien
  onglet quitte sa table et sa salle comme à une déconnexion.
- `resume: true` : si le joueur était en combat il y a moins de 10 s, `welcome.battle` contient
  l'état et il reprend sa salle, sa place et son siège. Le serveur fait de même avec `resume: false`,
  pour qu'un ancien client ne perde pas son duel. Si `welcome.battle` est en `PAUSED` (adversaire
  coupé), `battle:event disconnect` suit avec le délai restant.

## 4. Client → serveur

| `t` | `d` | Conditions vérifiées par le serveur | Réponse |
|---|---|---|---|
| `hello` | `{ token: string, protocol: 2, resume: boolean }` | jeton, protocole | `welcome` ou `error` |
| `room:move` | `{ x: number, y: number, dir: Dir, run: boolean }` | ≤ 15/s, vitesse ≤ max (marche 90 px/s, course 150 px/s, +20 % de tolérance), case libre dans la grille de collision, pas assis | rien, ou `room:correct` |
| `room:door` | `{ doorId: string }` | joueur sur la zone de la porte | `room:leave` puis `room:snapshot` de la nouvelle salle |
| `room:chat` | `{ text: string }` | 1–140 caractères, ≤ 2/s | diffusé `room:chat` |
| `room:emote` | `{ emote: "wave" \| "rage" \| "laugh" \| "gg" }` | ≤ 1/s | diffusé `room:emote` |
| `table:sit` | `{ tableId, side: Side }` | joueur dans la salle de la table, à ≤ 48 px du siège **ou** ≤ 110 px du centre de la table (rayon de détection du client E), siège libre, table pas en combat, pas déjà assis ailleurs | `table:update` |
| `table:stand` | `{}` | joueur assis, pas en combat | `table:update` |
| `table:queue` | `{ tableId, join: boolean }` | joueur à ≤ 64 px de la table | `table:update` |
| `table:watch` | `{ tableId, watch: boolean }` | joueur dans la salle | `battle:state` (si combat) |
| `table:bot` | `{ tableId }` | table de type `bot`, joueur assis côté 1 | démarre le combat contre l'IA |
| `battle:type` | `{ text: string }` (≤ 120) | combattant de ce combat, ≤ 25/s | `battle:state` (+ `battle:event`) |
| `battle:exec` | `{ text: string }` (≤ 160) | combattant, phase FIGHT | `battle:event` + `battle:state` |
| `battle:forfeit` | `{}` | combattant | fin du combat, victoire de l'autre |
| `battle:rematch` | `{ want: boolean }` | combattant, phase RESULT | si les 2 veulent : nouveau compte à rebours |
| `mod:ignore` | `{ userId, ignore: boolean }` | compte existant, pas soi-même, 1 action `mod:*` / 500 ms | `mod:state` + `mod:notice` |
| `mod:report` | `{ userId, reason: "insultes" \| "triche" \| "pseudo" \| "spam" \| "autre", details: string }` (≤ 100) | idem ; un seul ouvert par cible, 5 / 10 min et 20 / jour | `mod:notice` à l'auteur et aux modérateurs connectés |

Un `room:chat` qui commence par `/mot` est une **commande** (`MODERATION.md` § 4) : elle n'est jamais
diffusée et la réponse arrive par `mod:notice`. Un message refusé (muet, lien, spam) suit le même chemin.

⚠ Plus de `typingDurationMs` envoyé par le client : le serveur mesure lui-même entre le premier
`battle:type` non vide et `battle:exec`.

## 5. Serveur → client

| `t` | `d` | Envoyé à |
|---|---|---|
| `welcome` | `{ user: UserProfile, serverTime: number, roomId, battle: BattleState \| null }` | le joueur |
| `error` | `{ code: "AUTH" \| "PROTOCOL" \| "REPLACED" \| "RATE" \| "INVALID" \| "DENIED", msg: string, s?: number }` | le joueur |
| `room:snapshot` | `{ roomId, players: WorldPlayer[], tables: TableView[], chat: ChatMessage[] (30 derniers) }` | le joueur (à l'arrivée dans la salle) |
| `room:enter` | `WorldPlayer` | la salle |
| `room:leave` | `{ id: UserId }` | la salle |
| `room:delta` | `{ p: [id, x, y, dir, anim][] }` (seulement ceux qui ont bougé) — **10 Hz** | la salle |
| `room:correct` | `{ x, y }` | le joueur |
| `room:chat` | `ChatMessage` | la salle |
| `room:emote` | `{ id, emote }` | la salle |
| `table:update` | `TableView` | la salle |
| `world:notice` | `{ text }` (ex. « Arch a gagné à la table Linux 1 ») | tout le monde |
| `mod:state` | `{ role, muted: { until: number \| null, reason } \| null, ignored: { id, name }[], renameRequired: boolean }` ; `until: null` = définitif | le joueur, après `welcome` puis à chaque changement |
| `mod:notice` | `{ kind: "info" \| "error" \| "warning" \| "announce" \| "report" \| "kick" \| "ban", text }` | le joueur ; `report` aux modérateurs, `announce` à tout le monde |
| `battle:start` | `BattleState` | combattants + spectateurs de la table |
| `battle:state` | `BattleState` | combattants + spectateurs |
| `battle:event` | `BattleEvent` | combattants + spectateurs |
| `battle:end` | `{ battleId, winner: Side \| 0, reason: "KO" \| "TIME" \| "FORFEIT" \| "DISCONNECT", stats }` | combattants + spectateurs |

Les `room:chat` d'un joueur ignoré ne sont pas envoyés, et ses messages sont retirés de `room:snapshot`.

Fermetures sans reconnexion automatique : `4004` compte banni (précédé de `mod:notice`, et de `error AUTH`
si le refus a lieu au `hello`), `4005` expulsé par la modération (retour possible en rechargeant).

## 6. Types de données

```ts
type WorldPlayer = {
  id: UserId; name: string; avatar: FighterId; color: string; title: string;
  x: number; y: number; dir: Dir; anim: "idle" | "walk" | "run" | "sit" | "type" | "cheer";
  seat: { tableId: TableId; side: Side } | null;
};

type TableView = {
  id: TableId; kind: "free" | "ranked" | "bot";
  seats: [SeatView | null, SeatView | null];        // SeatView = { id, name, avatar }
  phase: "FREE" | "WAITING" | "COUNTDOWN" | "FIGHT" | "PAUSED" | "RESULT";
  countdown: number | null; queue: UserId[]; spectators: number;
  score?: { p1Rounds: number; p2Rounds: number };   // pour l'écran au-dessus de la table
};

type BattleState = {
  battleId: BattleId; tableId: TableId; stageId: StageId;
  round: number; timer: number;                     // secondes restantes
  phase: "COUNTDOWN" | "FIGHT" | "ROUND_END" | "PAUSED" | "MATCH_OVER";
  banner: string | null;                            // début de manche : null après 1,5 s de combat
  p1: FighterState; p2: FighterState;
};

type FighterState = {
  userId: UserId; name: string; avatar: FighterId; shell: ShellPack;
  hp: number; maxHp: number; super: number; chain: number;
  overheatUntil: number;                            // heure serveur
  shield: number; rounds: number; prompt: string; isBot: boolean; connected: boolean;
};

type BattleEvent =
  | { k: "jab"; side: Side; dmg: number; tokens: number; domain?: CommandDomain; os?: CommandOS } // D5 : domain/os optionnels (couleurs client)
  | { k: "hit"; side: Side; cmd: string; move: string; domain: CommandDomain; os: CommandOS;
      stars: 1|2|3|4; dmg: number; heal: number; shield: boolean; superCombo: boolean; tokens?: number } // D5 : tokens optionnel
  | { k: "syntax"; side: Side; cmd: string; reason: string }
  | { k: "overheat"; side: Side; until: number }
  | { k: "ko"; side: Side }
  | { k: "round"; winner: Side | 0; reason: "KO" | "TIME" } // D5 : 0 = round nul
  | { k: "disconnect"; side: Side; graceUntil: number }
  | { k: "reconnect"; side: Side };
```

## 7. Horloge

Le serveur envoie `serverTime` dans `welcome`. Le client calcule `décalage = serverTime − Date.now()`
et l'utilise pour afficher `overheatUntil`, `graceUntil` et le chrono sans dériver.

## 8. Cas limites (comportement attendu)

| Situation | Comportement |
|---|---|
| Coupure en plein combat | `battle:event disconnect`, phase PAUSED, chrono et surchauffes gelés, `battle:type` et `battle:exec` ignorés, 10 s pour revenir ; sinon `battle:end reason DISCONNECT`, victoire à l'autre |
| Coupures répétées | au plus 10 s par coupure et 30 s de pause cumulées par combattant et par match ; `graceUntil` annonce le plus petit des deux restes. Seul le temps réellement passé en pause compte, au seul joueur coupé. Budget épuisé : une nouvelle coupure donne aussitôt `battle:end reason DISCONNECT`, sans pause. La revanche remet le budget à neuf |
| Retour à temps | `battle:event reconnect` puis `battle:state` : `overheatUntil` est décalé de la durée de la pause |
| Coupure après la manche décisive (`ROUND_END`) | pas de pause : le résultat est acquis, `battle:end` garde son motif `KO` ou `TIME` |
| Forfait pendant une pause | victoire du joueur coupé, `reason FORFEIT` |
| Coupure pendant le compte à rebours ou le résultat | le siège est libéré tout de suite |
| Coupure dans le monde | cible : le joueur disparaît de la salle après 10 s (pas tout de suite, pour les micro-coupures) ; **aujourd'hui il disparaît tout de suite** |
| Les 2 joueurs coupés | combat annulé dès que la deuxième connexion tombe, aucune stat ni historique ; les spectateurs reçoivent `battle:end` avec `winner: 0` et `reason DISCONNECT` |
| Égalité au chrono | round nul ; si match nul : `winner: 0` |
| Message inconnu ou invalide | ignoré + `error INVALID` ; 20 en 1 min → déconnexion |
| Joueur qui change de salle pendant qu'il est dans une file d'attente | retiré de la file |
| Redémarrage du serveur | tout le monde reconnecte, retour au hall, combats perdus (prévenir par `world:notice` avant un déploiement) |

## 9. Version

Les messages `mod:*` sont des ajouts compatibles : un client antérieur les ignore, la version reste 2.

`protocol: 2` dans `hello`. Toute modification **incompatible** du protocole = +1, et le serveur
refuse les clients d'une autre version avec `error PROTOCOL` (le client affiche « Nouvelle version :
rechargez la page »).
