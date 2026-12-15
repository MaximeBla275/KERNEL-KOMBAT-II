# KERNEL KOMBAT II — Tâches pour les IA de code

> Chaque tâche est faite pour **une session d'IA de code** (une branche, une PR).
> Règles de travail : voir `CLAUDE.md` à la racine.
> Statuts : `[ ]` à faire · `[~]` en cours (mettre le nom de la branche) · `[x]` fait (mettre le commit).
> **Ne pas commencer une tâche dont une dépendance n'est pas `[x]`.**

Format de chaque tâche :
- **Dépend de** : tâches à finir avant
- **Fichiers** : où travailler (indicatif)
- **À faire** : le travail
- **Fini quand** : critères vérifiables (tests, commande, comportement)

---

## Bloc A — Remettre le dépôt d'aplomb

### [ ] A1 · Corriger `.gitignore` et suivre les fichiers oubliés
- **Dépend de** : —
- **Fichiers** : `.gitignore`, `public/assets/**`, `tools/**`, `src/data/*`
- **À faire** : `data/` → `/data/` ; ajouter `public/assets/{sprites,screens,stages}`, `chars/linus.jpg`,
  `chars/tux.jpg`, les images `recup/` non suivies, `tools/bake_fighter_sprites.py`,
  `tools/prepare_screen_assets.py`, `src/data/fighterSprites.ts`, `src/data/screens.ts` ;
  `git rm -r --cached tools/__pycache__` ; supprimer `tools/fighter_sheets_check.jpg`.
- **Fini quand** : dans un clone neuf, `npm ci && npm run lint && npm run build` réussit.

### [ ] A2 · Nettoyage AI Studio
- **Dépend de** : A1
- **À faire** : retirer `@google/genai`, `GEMINI_API_KEY` (`.env.example`, `COOLIFY.md`),
  la capacité Gemini de `metadata.json`, le plugin `copy-unbundled-src-assets` de `vite.config.ts` ;
  ~~réécrire `README.md`~~ (fait le 15/12) ; ajouter `.gitattributes` (`* text=auto eol=lf`).
- **Fini quand** : `grep -ri gemini` ne trouve plus rien hors `docs/` ; build OK.

### [ ] A3 · Outillage : Vitest + scripts
- **Dépend de** : A1
- **À faire** : installer Vitest ; scripts `test`, `test:watch`, `check` (= lint + test + build) ;
  1 test de fumée sur `parseCommand` (`ls -la` valide, `zzz` invalide).
- **Fini quand** : `npm run check` passe.

### [ ] A4 · Intégration continue GitHub Actions
- **Dépend de** : A3
- **À faire** : `.github/workflows/ci.yml` : Node 22, `npm ci`, `npm run check` sur chaque push/PR.
- **Fini quand** : la CI est verte sur `main`.

## Bloc B — Sécuriser le service Coolify (v1 actuelle)

### [ ] B1 · Réglages de base du serveur
- **Dépend de** : A1
- **Fichiers** : `server.ts`, `.env.example`, `COOLIFY.md`
- **À faire** : `app.set('trust proxy', 1)` ; `SESSION_SECRET` obligatoire si `NODE_ENV=production`
  (sinon arrêt avec message clair) ; `maxPayload: 4096` ; fermeture sans `auth` sous 5 s ;
  ping/pong 15 s ; nettoyage de `authAttempts` ; mot de passe ≥ 8.
- **Fini quand** : tests manuels de `RESEAU.md` § 4.5 OK sur `kernel-kombat-ii.duckdns.org`.

### [ ] B2 · Moins d'écritures disque, égalité, durée de frappe serveur
- **Dépend de** : B1
- **À faire** : stats en mémoire, sauvegarde en fin de match ; égalité au chrono gérée ;
  durée de frappe mesurée par le serveur (ignorer `typingDurationMs` du client).
- **Fini quand** : envoyer `typingDurationMs: 1` ne change plus les dégâts (test).

## Bloc C — Moteur de combat commun (`src/shared/combat`)

### [ ] C1 · Déplacer le parser et les commandes dans `src/shared/combat/`
- **Dépend de** : A3
- **À faire** : déplacer `commandParser.ts`, `linuxCommands.ts`, `multiOsCommands.ts` ; corriger les
  imports ; aucun import de React/DOM dans `src/shared/` (ajouter une règle de lint ou un test qui le vérifie).
- **Fini quand** : build OK, tests OK, le jeu solo et réseau fonctionnent comme avant.

### [ ] C2 · Tests du parser
- **Dépend de** : C1
- **À faire** : ≥ 40 cas : commandes Linux/Windows/Cisco valides et invalides, étoiles, tokens,
  bonus d'affinité, commande répétée (`isStale`), super combo.
- **Fini quand** : couverture du parser ≥ 80 %.

### [ ] C3 · Écrire `rules.ts` (fonctions pures)
- **Dépend de** : C1
- **À faire** : `createBattle`, `applyTyping`, `applyExecute`, `tick` selon `ARCHITECTURE.md` § 5 ;
  constantes dans `constants.ts` (vie, chrono, surchauffe, bouclier…) ; le temps est un paramètre.
- **Fini quand** : tests : jab ne peut pas mettre K.O., surchauffe après 2 commandes, contre remet à
  zéro, bouclier −30 %, super à 100 + ≥ 3★, round au chrono, égalité, 2 rounds gagnants.

### [ ] C4 · Brancher `rules.ts` dans le serveur
- **Dépend de** : C3, B2
- **À faire** : `handleBattleTyping` / `handleBattleExecute` / timer appellent `rules.ts`.
- **Fini quand** : tests existants verts ; partie réseau jouée à 2 navigateurs sans différence visible.

### [ ] C5 · Brancher `rules.ts` dans le solo
- **Dépend de** : C3
- **À faire** : `BattleArena.tsx` utilise `rules.ts` pour toute la logique ; le composant ne garde
  que l'affichage et les effets. Le découper (arène, terminal, HUD, journal de combat).
- **Fini quand** : une même commande fait les mêmes dégâts en solo et en ligne (test commun) ;
  `BattleArena.tsx` < 600 lignes.

### [ ] C6 · IA qui tape, partagée
- **Dépend de** : C3
- **À faire** : `src/shared/combat/cpu.ts` : choix de commande, vitesse de frappe, erreurs, selon
  `intern` / `sysadmin` / `guru` ; utilisée par le solo et le bot serveur.
- **Fini quand** : tests : `guru` tape plus vite et fait des commandes plus riches que `intern`.

## Bloc D — Protocole v2 et serveur découpé

### [ ] D1 · Schémas du protocole v2
- **Dépend de** : C1
- **Fichiers** : `src/shared/protocol/messages.ts`, `version.ts`
- **À faire** : schémas zod de **tous** les messages de `PROTOCOLE_V2.md` § 4-6, types exportés,
  fonction `parseClientMessage(raw)`.
- **Fini quand** : tests : chaque message valide passe, chaque champ invalide est refusé.

### [ ] D2 · Découper `server.ts` en `server/`
- **Dépend de** : B1
- **À faire** : arborescence de `ARCHITECTURE.md` § 3 (`index.ts`, `config.ts`, `http/auth.ts`,
  `store/`, `net/connection.ts`), **sans changer le comportement** (encore v1).
- **Fini quand** : `npm run dev` et Docker démarrent ; tests manuels v1 OK ; `server.ts` supprimé.

### [ ] D3 · Lecture des cartes Tiled côté serveur
- **Dépend de** : D2, E1
- **Fichiers** : `server/world/mapData.ts`
- **À faire** : lire `public/assets/maps/*.tmj` : grille de collision, portes, tables, sièges,
  spawns (format : `CARTES.md`). Erreur claire si une carte est mal faite.
- **Fini quand** : tests sur une carte d'exemple : case mur = bloquée, porte trouvée, 2 sièges par table.

### [ ] D4 · Monde et salles (serveur)
- **Dépend de** : D1, D3
- **Fichiers** : `server/world/world.ts`, `room.ts`
- **À faire** : `hello`/`welcome`, `room:snapshot`, `room:move` (vérif vitesse + collisions),
  `room:correct`, `room:delta` 10 Hz, `room:door`, `room:chat`, `room:emote`, diffusion **par salle**.
- **Fini quand** : tests d'intégration (2 clients `ws` simulés) : A ne reçoit pas les mouvements de B
  s'ils sont dans 2 salles ; un déplacement à travers un mur est corrigé.

### [ ] D5 · Tables (serveur)
- **Dépend de** : D4, C4
- **Fichiers** : `server/tables/table.ts`, `battleRuntime.ts`
- **À faire** : machine à états de `ARCHITECTURE.md` § 4.3 : sit/stand, compte à rebours, combat,
  résultat, file d'attente, spectateurs, revanche, table `bot`. Plusieurs combats en même temps.
- **Fini quand** : tests d'intégration : 2 tables jouent en parallèle sans se mélanger ; se lever
  pendant le compte à rebours l'annule ; la file d'attente fait tourner les joueurs.

### [ ] D6 · Reconnexion et pause
- **Dépend de** : D5
- **À faire** : grâce de 10 s (combat en PAUSED), `resume` dans `hello`, forfait sinon ;
  joueur du monde gardé 10 s.
- **Fini quand** : test : couper un client 5 s puis revenir → combat repris, mêmes PV.

### [ ] D7 · Stockage SQLite + classement
- **Dépend de** : D5
- **À faire** : `better-sqlite3`, tables `users`, `matches`, `ratings` ; migration depuis `users.json` ;
  ELO sur les tables `ranked` ; `GET /api/leaderboard`.
- **Fini quand** : les comptes existants sont repris ; un match classé change l'ELO des 2 joueurs.

## Bloc E — Monde vu de dessus (client)

### [ ] E1 · Cartes de démonstration + format
- **Dépend de** : A1
- **À faire** : selon `CARTES.md`, créer avec Tiled `hall.tmj` et `linux_lab.tmj` avec un tileset
  **provisoire** (carrés de couleur 32 × 32), portes entre les deux, 2 tables dans `linux_lab`.
- **Fini quand** : les 2 cartes s'ouvrent dans Tiled et passent le test de D3.

### [ ] E2 · Intégrer Phaser : `WorldView`
- **Dépend de** : E1
- **Fichiers** : `src/client/world/*`
- **À faire** : composant React `<WorldView/>` qui crée un jeu Phaser ; `WorldScene` charge la carte,
  affiche les calques, caméra qui suit le joueur, zoom ×2 ou ×3 sans flou (`pixelArt: true`).
- **Fini quand** : on se promène seul dans `hall` (hors ligne) avec collisions.

### [ ] E3 · Brancher le monde sur le serveur
- **Dépend de** : E2, D4
- **À faire** : `client/net/socket.ts` (connexion, reconnexion 1→15 s, `hello`) ; envoi `room:move`
  15 Hz ; autres joueurs interpolés ; `room:correct` ; changement de salle avec fondu.
- **Fini quand** : 2 navigateurs se voient bouger de façon fluide, passent d'une salle à l'autre.

### [ ] E4 · Interface RPG par-dessus le monde
- **Dépend de** : E3
- **À faire** : fenêtres style RPG (cadre bleu dégradé, police pixel) : chat de salle, bulles, émotes
  1-4, menu Échap (profil, options, quitter), nom de la salle à l'entrée, PNJ guide qui parle.
- **Fini quand** : toutes les actions de `VISION.md` § 3.2 fonctionnent.

### [ ] E5 · Tables dans le monde
- **Dépend de** : E4, D5
- **À faire** : s'asseoir (Action près d'un siège), écran au-dessus de la table (état), file d'attente,
  regarder un combat ; quand le combat commence, l'arène s'ouvre en plein écran par-dessus le monde,
  et se referme au retour.
- **Fini quand** : scénario complet à 2 navigateurs : arriver, marcher, s'asseoir, combattre,
  revenir dans le monde, revanche.

### [ ] E6 · Toutes les salles
- **Dépend de** : E5
- **À faire** : `redmond_office`, `noc`, `arcade`, `cafeteria`, `trophies` + couloir (format `CARTES.md`).
  Bornes d'arcade qui lancent le solo, tableau des scores (D7), PNJ astuces.
- **Fini quand** : le plan de `VISION.md` § 3 est entièrement parcourable.

## Bloc F — Solo

### [ ] F1 · Menu solo et modes
- **Dépend de** : C5, C6
- **À faire** : menu SOLO : Arcade (adversaires du camp opposé puis boss Gates), Combat libre,
  Entraînement (mannequin + détail des tokens) ; records locaux.
- **Fini quand** : on peut finir le mode Arcade.

### [ ] F2 · Solo depuis les bornes du monde
- **Dépend de** : F1, E6
- **À faire** : même solo lancé depuis une borne ; records envoyés au compte (`POST /api/solo/result`,
  le serveur vérifie la vraisemblance).
- **Fini quand** : un record fait à la borne apparaît dans la salle des trophées.

## Bloc G — Intro et présentation

### [ ] G1 · Séquence d'intro
- **Dépend de** : A1
- **Fichiers** : `src/client/intro/IntroSequence.tsx`
- **À faire** : déroulé de `SPRITES.md` § 2.1 avec des **visuels provisoires** (texte, formes) en
  attendant les vrais sprites ; passable par une touche ; « déjà vue » mémorisée (intro courte ensuite).
- **Fini quand** : intro complète jouable, sons branchés, remplaçable image par image.

### [ ] G2 · Écran titre animé + mode démo
- **Dépend de** : G1, C6
- **À faire** : titre animé, PRESS START, après 30 s : défilé des persos puis combat IA contre IA.
- **Fini quand** : laisser le jeu tourner 2 min montre la démo en boucle.

### [ ] G3 · Sons en fichiers avec repli
- **Dépend de** : A1
- **Fichiers** : `src/engine/soundEngine.ts` (puis `src/client/audio/`)
- **À faire** : charger les fichiers de `public/assets/audio/` (liste `SONS.md`) quand ils existent,
  garder le son synthétisé sinon ; musique par salle dans le monde, fondu entre deux pistes ;
  sons du monde atténués selon la distance.
- **Fini quand** : retirer un fichier audio ne casse rien (repli synthé) ; changer de salle change la musique en fondu.

## Bloc H — Pipeline graphique

### [ ] H1 · Import Aseprite
- **Dépend de** : A3
- **À faire** : `tools/import_aseprite.ts` : lit `public/assets/sprites/**/<perso>.json` (export
  Aseprite, tags) → `src/shared/sprites.generated.ts` ; vérifie les règles de `SPRITES.md` § 1
  (taille de case, tags obligatoires présents, ancrage).
- **Fini quand** : une planche d'exemple passe ; une planche avec un tag manquant donne une erreur claire.

### [ ] H2 · Animations de combat pilotées par les données
- **Dépend de** : H1, C5
- **À faire** : `SPRITE_FRAME` 128 ; table « état du combat → tag » (`SPRITES.md` § 12) ; durée de frame
  lue dans le JSON ; repli sur `idle` si tag absent ; `intro`, `super_*`, `victory` déclenchés au bon moment.
- **Fini quand** : avec la planche de Linus complète, toutes ses animations apparaissent en combat.

### [ ] H3 · Personnages du monde pilotés par les données
- **Dépend de** : H1, E3
- **À faire** : `<perso>_world.json` → animations Phaser (walk/idle 4 directions, sit, type, cheer, émotes).
- **Fini quand** : les 12 avatars marchent dans les 4 directions (avec planches provisoires au besoin).

---

## Tâches graphiques (dessin, pas du code)

Suivi détaillé dans `SPRITES.md` § 11. À reporter ici quand une vague est livrée :
- [ ] Vague 1 — Intro + titre
- [ ] Vague 2 — Linus + Gates complets
- [ ] Vague 3 — HUD + bannières
- [ ] Vague 4 — 10 autres combattants (communes)
- [ ] Vague 5 — Entrées / supers / victoires uniques + effets
- [ ] Vague 6 — Monde : 12 avatars + tilesets des 7 salles
- [ ] Vague 7 — Décors de combat en couches + 2 nouveaux
- [ ] Vague 8 — Écrans de fin, crédits, Game Over

## Ordre conseillé (chemin critique)

```
A1 → A3 → C1 → C3 → C4/C5 ─────────────┐
 └→ B1 → B2 ─────────────┘              │
 └→ E1 → D3 ─┐                          ▼
      D2 ────┴→ D4 → D5 → D6 → D7     F1 → F2
 E2 → E3 → E4 → E5 → E6
 G1 → G2      H1 → H2 / H3
```
