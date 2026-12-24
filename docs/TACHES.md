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


### Import visuels 2026-12-15 (branche `tache/import-visuels-2026-12-15`)
- Dossier source GAMMA : `Desktop/Fond ecran/krnel combat` + sous-dossiers (`aistudio`, `chars`, `maps`, `screens`, `sprites`, `stages`) — 70 fichiers, comparaison **par empreinte md5**.
- **Ajout : 1 fichier** `assets-src/planches-violettes/2026-12-15/datacenter.jpg` (décor arène datacenter 1600×401, hors `public/`, aucun fichier utilisé en jeu remplacé).
- **Doublons : 69 fichiers** déjà dans Git par md5 — non réimportés. Aucun fichier copié hors projet, originaux intacts.
- **135 planches à fond violet/magenta** dans `public/assets/recup/` classées par perso/usage dans `assets-src/planches-violettes/2026-12-15/INDEX.md` (pingouins/Tux, mage GNU, moine zen, ninja cyber, espion fedora, Linus, Stallman, chauve/Ballmer, UI/HUD, VFX, inventaires, décors/PNJ).
- **Clippy** : aucune planche à fond violet n'existe (scan complet) ; sources retenues = `exec-f147229d` (6×6 transparent) pour combat+salon+assise (1 image fixe par côté) et `exec-933a7bd6` (24 poses, comparaison/secours avec `clippy_anim`). Sprites vérifiés sur fond clair et sombre (captures `clippy_*_clair_sombre.png`).
- **Dessins manquants** : planches Clippy à fond violet (combat 4+ poses, salon 4 directions, assise 2 côtés) à produire.

## Bloc A — Remettre le dépôt d'aplomb

### [x] A1 · Corriger `.gitignore` et suivre les fichiers oubliés (commit 14b6d41)
- **Dépend de** : —
- **Fichiers** : `.gitignore`, `public/assets/**`, `tools/**`, `src/data/*`
- **À faire** : `data/` → `/data/` ; ajouter `public/assets/{sprites,screens,stages}`, `chars/linus.jpg`,
  `chars/tux.jpg`, les images `recup/` non suivies, `tools/bake_fighter_sprites.py`,
  `tools/prepare_screen_assets.py`, `src/data/fighterSprites.ts`, `src/data/screens.ts` ;
  `git rm -r --cached tools/__pycache__` ; supprimer `tools/fighter_sheets_check.jpg`.
- **Fini quand** : dans un clone neuf, `npm ci && npm run lint && npm run build` réussit.

### [x] A2 · Nettoyage AI Studio (commit dcc5e9d)
- **Dépend de** : A1
- **À faire** : retirer `@google/genai`, `GEMINI_API_KEY` (`.env.example`, `COOLIFY.md`),
  la capacité Gemini de `metadata.json`, le plugin `copy-unbundled-src-assets` de `vite.config.ts` ;
  ~~réécrire `README.md`~~ (fait le 15/12) ; ajouter `.gitattributes` (`* text=auto eol=lf`).
- **Fini quand** : `grep -ri gemini` ne trouve plus rien hors `docs/` ; build OK.

### [x] A3 · Outillage : Vitest + scripts (commit bfd40ea)
- **Dépend de** : A1
- **À faire** : installer Vitest ; scripts `test`, `test:watch`, `check` (= lint + test + build) ;
  1 test de fumée sur `parseCommand` (`ls -la` valide, `zzz` invalide).
- **Fini quand** : `npm run check` passe.

### [x] A4 · Intégration continue GitHub Actions (commit 0e9fbc0)
- **Dépend de** : A3
- **À faire** : `.github/workflows/ci.yml` : Node 22, `npm ci`, `npm run check` sur chaque push/PR.
- **Fini quand** : la CI est verte sur `main`.

## Bloc B — Sécuriser le service Coolify (v1 actuelle)

### [x] B1 · Réglages de base du serveur (commit 2f909b2)
- **Dépend de** : A1
- **Fichiers** : `server.ts`, `.env.example`, `COOLIFY.md`
- **À faire** : `app.set('trust proxy', 1)` ; `SESSION_SECRET` obligatoire si `NODE_ENV=production`
  (sinon arrêt avec message clair) ; `maxPayload: 4096` ; fermeture sans `auth` sous 5 s ;
  ping/pong 15 s ; nettoyage de `authAttempts` ; mot de passe ≥ 8.
- **Fini quand** : tests manuels de `RESEAU.md` § 4.5 OK sur `www.kernel-kombat-ii.duckdns.org`.

### [x] B2 · Moins d'écritures disque, égalité, durée de frappe serveur (commit 1da4c3c)
- **Dépend de** : B1
- **À faire** : stats en mémoire, sauvegarde en fin de match ; égalité au chrono gérée ;
  durée de frappe mesurée par le serveur (ignorer `typingDurationMs` du client).
- **Fini quand** : envoyer `typingDurationMs: 1` ne change plus les dégâts (test).

## Bloc C — Moteur de combat commun (`src/shared/combat`)

### [x] C1 · Déplacer le parser et les commandes dans `src/shared/combat/` (commit 3608e80)
- **Dépend de** : A3
- **À faire** : déplacer `commandParser.ts`, `linuxCommands.ts`, `multiOsCommands.ts` ; corriger les
  imports ; aucun import de React/DOM dans `src/shared/` (ajouter une règle de lint ou un test qui le vérifie).
- **Fini quand** : build OK, tests OK, le jeu solo et réseau fonctionnent comme avant.

### [x] C2 · Tests du parser (commit 628fa3a)
- **Dépend de** : C1
- **À faire** : ≥ 40 cas : commandes Linux/Windows/Cisco valides et invalides, étoiles, tokens,
  bonus d'affinité, commande répétée (`isStale`), super combo.
- **Fini quand** : couverture du parser ≥ 80 %.

### [x] C3 · Écrire `rules.ts` (fonctions pures) (commit 92015ee)
- **Dépend de** : C1
- **À faire** : `createBattle`, `applyTyping`, `applyExecute`, `tick` selon `ARCHITECTURE.md` § 5 ;
  constantes dans `constants.ts` (vie, chrono, surchauffe, bouclier…) ; le temps est un paramètre.
- **Fini quand** : tests : jab ne peut pas mettre K.O., surchauffe après 2 commandes, contre remet à
  zéro, bouclier −30 %, super à 100 + ≥ 3★, round au chrono, égalité, 2 rounds gagnants.

### [x] C4 · Brancher `rules.ts` dans le serveur (commit 5fd3604)
- **Dépend de** : C3, B2
- **À faire** : `handleBattleTyping` / `handleBattleExecute` / timer appellent `rules.ts`.
- **Fini quand** : tests existants verts ; partie réseau jouée à 2 navigateurs sans différence visible.

### [x] C5 · Brancher `rules.ts` dans le solo (commit a546ba4)
- **Dépend de** : C3
- **À faire** : `BattleArena.tsx` utilise `rules.ts` pour toute la logique ; le composant ne garde
  que l'affichage et les effets. Le découper (arène, terminal, HUD, journal de combat).
- **Fini quand** : une même commande fait les mêmes dégâts en solo et en ligne (test commun) ;
  `BattleArena.tsx` < 600 lignes.

### [x] C6 · IA qui tape, partagée (commit 14d5302)
- **Dépend de** : C3
- **À faire** : `src/shared/combat/cpu.ts` : choix de commande, vitesse de frappe, erreurs, selon
  `intern` / `sysadmin` / `guru` ; utilisée par le solo et le bot serveur.
- **Fini quand** : tests : `guru` tape plus vite et fait des commandes plus riches que `intern`.

## Bloc D — Protocole v2 et serveur découpé

### [x] D1 · Schémas du protocole v2 (commit 6e416d8)
- **Dépend de** : C1
- **Fichiers** : `src/shared/protocol/messages.ts`, `version.ts`
- **À faire** : schémas zod de **tous** les messages de `PROTOCOLE_V2.md` § 4-6, types exportés,
  fonction `parseClientMessage(raw)`.
- **Fini quand** : tests : chaque message valide passe, chaque champ invalide est refusé.

### [x] D2 · Découper `server.ts` en `server/` (commit f396fae)
- **Dépend de** : B1
- **À faire** : arborescence de `ARCHITECTURE.md` § 3 (`index.ts`, `config.ts`, `http/auth.ts`,
  `store/`, `net/connection.ts`), **sans changer le comportement** (encore v1).
- **Fini quand** : `npm run dev` et Docker démarrent ; tests manuels v1 OK ; `server.ts` supprimé.

### [x] D3 · Lecture des cartes Tiled côté serveur (commit c821799)
- **Dépend de** : D2, E1
- **Fichiers** : `server/world/mapData.ts`
- **À faire** : lire `public/assets/maps/*.tmj` : grille de collision, portes, tables, sièges,
  spawns (format : `CARTES.md`). Erreur claire si une carte est mal faite.
- **Fini quand** : tests sur une carte d'exemple : case mur = bloquée, porte trouvée, 2 sièges par table.

### [x] D4 · Monde et salles (serveur) (commit 14e677b, branche tache/LOT3-reseau-d4, PR #4)
- **Dépend de** : D1, D3
- **Fichiers** : `server/world/world.ts`, `server/net/worldWs.ts`, `server/net/ws.ts`
- **À faire** : `hello`/`welcome`, `room:snapshot`, `room:move` (vérif vitesse + collisions),
  `room:correct`, `room:delta` 10 Hz, `room:door`, diffusion **par salle**. Chat exclu de ce lot.
- **Fini quand** : tests d'intégration (2 vrais clients `ws`) : visibilité même salle, déplacement
  à travers un mur corrigé, porte = un seul joueur déplacé, pas de fuite inter-salles, déconnexion
  retirée. ✅ fait (tests/worldD4.test.ts) — reste : revue PR puis coche définitive.

### [~] D5 · Tables (serveur) — **lot 1 fait** (branche `tache/D5E5-table-double-v2`) : `server/tables/tableManager.ts` + `battleRuntime.ts`
- **Dépend de** : D4, C4
- **Fichiers** : `server/tables/tableManager.ts`, `server/tables/battleRuntime.ts` (+ câblage `worldWs.ts`)
- **À faire** : machine à états de `ARCHITECTURE.md` § 4.3 : sit/stand, compte à rebours, combat,
  résultat, file d'attente, spectateurs, revanche, table `bot`. Plusieurs combats en même temps.
- **Fait (lot 1)** : table double `free` : assise validée serveur (proximité, salle, siège libre),
  2 sièges -> compte à rebours 3 s (`table:update`), annulation si on se lève avant le départ,
  un seul duel v2 par table via `TableBattle` (moteur pur `rules.ts`, `battle:start/state/event/end`),
  résultat + retour au salon + revanche (`battle:rematch` des 2 -> nouveau compte à rebours),
  spectateurs (`table:watch` -> flux battle + compteur), forfait (`battle:forfeit`), déconnexion
  en combat = `battle:end DISCONNECT`, 2 tables en parallèle isolées, stats profil (wins/losses).
- **Reste** : file d'attente (`table:queue`, actuellement DENIED), table `bot` (`table:bot`, DENIED),
  pause/reconnexion 10 s (D6), classement (D7).
- **Fini quand** : tests d'intégration : 2 tables jouent en parallèle sans se mélanger ; se lever
  pendant le compte à rebours l'annule ; la file d'attente fait tourner les joueurs.
  ✅ lot 1 : `tests/tableManager.test.ts` (12 tests) + `tests/tableD5.test.ts` (3 tests WS, 2 clients).

### [~] D6 · Reconnexion et pause — **duel fait** (branche `tache/D6-reconnexion-duel`)
- **Dépend de** : D5
- **À faire** : grâce de 10 s (combat en PAUSED), `resume` dans `hello`, forfait sinon ;
  joueur du monde gardé 10 s.
- **Fait** : combattant coupé = siège et place gardés, phase PAUSED, chrono, surchauffes et durée de
  frappe gelés, coups refusés ; retour sous 10 s = reprise au même état depuis `welcome.battle`, sinon
  victoire de l'autre (`DISCONNECT`) ; 30 s de pause au plus par joueur et par match ; les deux coupés = combat annulé sans statistique ; second onglet
  pendant un duel = le combat continue ; manche décisive déjà finie = résultat gardé ; bandeau de pause
  côté client, nouvel essai de connexion chaque seconde pendant un duel.
- **Reste** : garder 10 s un joueur coupé **hors combat** (il quitte la salle tout de suite) ;
  recette en navigateur à deux joueurs (bandeau, reprise après F5).
- **Fini quand** : test : couper un client 5 s puis revenir → combat repris, mêmes PV.
  ✅ `tests/tableD6.test.ts` (temps simulé) + `tests/tableD6Ws.test.ts` (vrais clients WebSocket).

### [ ] D7 · Stockage SQLite + classement
- **Dépend de** : D5
- **À faire** : `better-sqlite3`, tables `users`, `matches`, `ratings` ; migration depuis `users.json` ;
  ELO sur les tables `ranked` ; `GET /api/leaderboard`.
- **Fini quand** : les comptes existants sont repris ; un match classé change l'ELO des 2 joueurs.

## Bloc E — Monde vu de dessus (client)

### [x] E1 · Cartes de démonstration + format (commit 418beb2)
- **Dépend de** : A1
- **À faire** : selon `CARTES.md`, créer avec Tiled `hall.tmj` et `linux_lab.tmj` avec un tileset
  **provisoire** (carrés de couleur 32 × 32), portes entre les deux, 2 tables dans `linux_lab`.
- **Fini quand** : les 2 cartes s'ouvrent dans Tiled et passent le test de D3.

> **Sol et briques du salon · 16/12** — candidat visuel pour le hall et le labo Linux, 48 tuiles de 32 px, trois planches sources de 24 éléments et 39 placements issus de 34 découpes. Voir [sol et décors du salon](SALON-SOL-ET-DECORS-2026-12-16.md).

### [x] E2 · Vue monde 2D : `WorldView` (commit ddab787, intégré dans `integration/demo-en-ligne` — vue canvas 2D à la place de Phaser)
- **Dépend de** : E1
- **Fichiers** : `src/client/world/*`
- **À faire** : composant React `<WorldView/>` qui crée un jeu Phaser ; `WorldScene` charge la carte,
  affiche les calques, caméra qui suit le joueur, zoom ×2 ou ×3 sans flou (`pixelArt: true`).
- **Fini quand** : on se promène seul dans `hall` (hors ligne) avec collisions.

### [x] E3 · Brancher le monde sur le serveur (commit ddab787, intégré dans `integration/demo-en-ligne` — testé 2 navigateurs : hall → labo, isolement des salles)
- **Dépend de** : E2, D4
- **À faire** : `client/net/socket.ts` (connexion, reconnexion 1→15 s, `hello`) ; envoi `room:move`
  15 Hz ; autres joueurs interpolés ; `room:correct` ; changement de salle avec fondu.
- **Fini quand** : 2 navigateurs se voient bouger de façon fluide, passent d'une salle à l'autre.

### [~] E4 · Interface RPG par-dessus le monde
- **Dépend de** : E3
- **À faire** : fenêtres style RPG (cadre bleu dégradé, police pixel) : chat de salle, bulles, émotes
  1-4, menu Échap (profil, options, quitter), nom de la salle à l'entrée, PNJ guide qui parle.
- **Lot HUD** : chat repliable, réglages audio/CPU, carte et inventaire avec KernelDex. Voir [recette HUD](HUD-MONDE.md).
- **Fini quand** : toutes les actions de `VISION.md` § 3.2 fonctionnent.

### [~] E5 · Tables dans le monde — **lot 1 fait** (branche `tache/D5E5-table-double-v2`)
- **Dépend de** : E4, D5
- **À faire** : s'asseoir (Action près d'un siège), écran au-dessus de la table (état), file d'attente,
  regarder un combat ; quand le combat commence, l'arène s'ouvre en plein écran par-dessus le monde,
  et se referme au retour.
- **Fait (lot 1)** : `WorldView.tsx` + `socket.ts` (handlers `table:update`/`battle:*`) +
  `TableBattleScreenV2.tsx` (adaptateur v2 -> `MinimalBattleScreen`, arène plein écran par-dessus le monde) :
  E près d'une table = s'asseoir (retry sur l'autre siège si DENIED), écran de table dessiné au-dessus
  de chaque `table_screen` (phase/compte à rebours/noms/score), bandeau 3-2-1, arène à `battle:start`,
  overlay résultat + boutons Revanche / Se lever après `battle:end`, retour au salon.
- **Reste** : file d'attente cliquable, mode spectateur depuis l'écran de la table, bulles ⚔.
- **Fini quand** : scénario complet à 2 navigateurs : arriver, marcher, s'asseoir, combattre,
  revenir dans le monde, revanche. ✅ recette 2 navigateurs (voir PR).

### [ ] E6 · Toutes les salles
- **Dépend de** : E5
- **À faire** : `redmond_office`, `noc`, `arcade`, `cafeteria`, `trophies` + couloir (format `CARTES.md`).
  Bornes d'arcade qui lancent le solo, tableau des scores (D7), PNJ astuces.
- **Fini quand** : le plan de `VISION.md` § 3 est entièrement parcourable.

### [ ] E6b · Deux cathédrales de part et d’autre du centre de jeux
- **Statut** : dessins à faire ; extension du salon, non bloquante pour la démo.
- **Plan** : côté gauche, cathédrale Linux ; côté droit, cathédrale Windows ; le centre de jeux reste au milieu. Deux passages lisibles vers le centre, sans impasse.
- **À dessiner en premier** : deux façades vues de dessus/¾, dans la même perspective pixel art que le salon, avec raccord de sol et portes lisibles. Piste Linux : pierre sombre, vitraux ambre/vert et terminaux. Piste Windows : architecture plus claire, vitraux bleu/cyan et écrans rétro. Les silhouettes doivent se distinguer même sans couleur. Prévoir des calques de premier plan si une arcade doit passer devant l’avatar.
- **Ensuite** : deux intérieurs jouables, à dessiner et brancher séparément après validation des façades. L’arène de combat « Redmond Cathedral » existante n’est pas une carte du salon : ne pas la compter comme livrée pour cette tâche.
- **Fini quand** : sources et exports rangés, façades visibles des deux côtés, trajet centre → chaque entrée → retour validé avec deux joueurs et sans régression de la borne ni des tables.

## Bloc F — Solo

> **Parvis Linux · Salon · Wingoxa** — trois planches transparentes, atlas 32 px et liaison jouable entre le salon et le parvis. Voir [le parvis du campus](CAMPUS-EXTERIEUR-2026-12-16.md).

> **Planches RPG 17/12** — 21 PNG par thème, dont six terrains opaques de 48 × 32 tuiles, accessoires transparents et planches manquantes des deux boss. Voir [le dépôt des planches et l’index SHA-256](../assets-src/planches-violettes/2026-12-17/README.md).

### [~] F1 · Menu solo et modes (branche `integration/demo-en-ligne` : accueil 4 entrées + créateur local + solo invité vs IA OK ; mode Arcade et records locaux codés dans J3, recette en navigateur à faire)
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

### [~] H1 · Import Aseprite — branche tache/H1-decoupe-sprites (outil maison à la place de l'export Aseprite)
- **Dépend de** : A3
- **À faire** : `tools/cut_sprites.py` : découpe une planche PNG (grille détectée par projection alpha
  ou --cols/--rows) -> `public/assets/sprites/<name>/sheet.png` + `<name>.json` (frames + tags de rangées).
  Côté jeu : `src/shared/spritesManifest.ts` (pur, zod) + `src/engine/spriteManifestLoader.ts` (fetch + drawImage).
  ✅ fait : tux_world, chauve_world, tux_mage_world (6x6), clippy_anim (auto-détecté 6x6) + tests (140 OK).
- **Fini quand** : une planche d'exemple passe ; une planche avec un tag manquant donne une erreur claire.
  Reste : brancher H2/H3 (animations combat + avatars monde) sur ces manifestes.

> **Avatars & salon 16/12** : `docs/AVATARS-SALON-2026-12-16.md` (branche `tache/avatars-salon-16dec` @ 823aa1c) — **21 exports prêts à brancher, non câblés** (rendu en jeu à valider par Vibe 2) : `avatar_chibi` (+ `avatar_chibi_emotes` 30 tags), `pnj_salon`, `pnj_campus`, `spectateurs_salon`, `objets_arcade`, `mobilier_salon`, `machines_salon`, `borne_arcade` (emprise 1×1 tuile, sidecar), + lot 3 HUD/annonces/VFX : `annonces_combat`, `annonces_match`, `annonces_round`, `chiffres_retro`, `hud_elements` (18), `vfx_flammes`, `vfx_projectiles`, `vfx_meteo`, `vfx_runes`, `vfx_eclairs`, `vfx_glitch`, `vfx_eclair_vs`. 262 tests OK. Lots livrés @ 53bdd0f : salon (maquette taille réelle + sidecars emprise, `docs/SALON-MAQUETTE-2026-12-16.md`), HUD (maquettes ancien/nouveau + table état→tag, `docs/HUD-2026-12-16.md`), VFX restants (6 exports, `5211f09`), décors/fonds (18 fonds + 5 inventaires salles, `docs/DECORS-2026-12-16.md`, `f44d41e`), UI/logos (4 icônes + 2 kits + logo, `docs/UI-2026-12-16.md`, `53bdd0f`). 276 tests OK. Scans GAMMA 16/12 08h32→09h30 : aucun fichier neuf depuis 15/12 21h (5 planches Root Archmage + K.O. Root Tux toujours à récupérer dans la Bibliothèque).

> **Finitions graphiques 16/12** : voir `docs/FINITIONS-2026-12-16.md` (branche `tache/visuels-finitions-16dec`) — lot décors commité (tileset salon réel + 4 écrans/arènes swappés), liste présent/à intégrer/à dessiner, 5 planches Root Archmage et K.O. Root Tux à récupérer dans la Bibliothèque (absents de GAMMA au 16/12 matin).

### [~] H2 · Animations de combat pilotées par les données — **pilote Tux fait** (branche `tache/H2-tux-combat`) : atlas 128 px `tux_mage` (pieds y=120, centre x=64, regarde à droite, miroir moteur) depuis 3 planches du même mage violet (pas de Root Tux ni pingouin barbu), poses arène idle/jab/attack/shield/hit/ko/victory branchées, secours = atlas 96 px. Planches intermédiaires (tux_mage_a/b/e, ~7 Mo) sorties de `public/` vers `assets-src/sprites/` (build allégé ; `tools/build_fighter_atlas.py` les lit là, `cut_sprites.py --out-dir` pour les futures planches intermédiaires) ; seul l'atlas final `tux_mage` (~1 Mo) reste servi. Rebuild vérifié identique (md5). **Linus (Kernel Rage) fait** (branche `tache/H2H3-linus`, planches violettes 15/12 de recup) : atlas 128 px `linus_atlas` depuis `linus_a` (rageur 6×6 : idle/hit/crouch/punch/KO) + `linus_e` (six attaques : garde/jab/punch feu/shout) + `linus_d` (victoire) ; poses idle/jab/attack/shield(crouch)/hit/ko/tombé/victory(cris) branchées, secours 96 px `linus.png` conservé. **Stallman (GNU Prophet) fait** (branche `tache/H2H3-stallman`, planches violettes 15/12) : atlas 128 px `stallman_atlas` depuis `stall_b` (prophète 16-bit : idle/hit), `stall_c` (mage en action : jab/bolt/attack/runes/victory) et `stall_d` (mage : bouclier/disque, impact, KO tombé) ; poses idle/jab/attack/shield/disque/hit/ko/victory branchées, secours 96 px `stallman.png` conservé. **Red Hat fait** (branche `tache/H2H3-casting`) : atlas `redhat_atlas` (garde bouclier rouge r1-2, cartes/fire/slash, hit chute r4, ko=chute, victory=salut du chapeau) + `redhat_world` (RPG 4 directions réelles ; assise FIXE réelle 1 image/côté (RPG-14 r4 assis profil, miroir) — plus de repli provisoire). Secours 96 px conservé. **Arch fait** (`tache/H2H3-casting`) : atlas `arch_atlas` depuis planches violettes recup « ninja cybernétique » (6×6 world 4 directions réelles r0-r3 ; arène 8×6 : jab/attack/slash, ko=ligne 5 « cyber-ninja », victory) ; assise FIXE réelle 1 image/côté (cyber-ninja-5 r0c4 accroupi profond, miroir) — plus de repli provisoire. **Debian fait** (`tache/H2H3-casting`) : atlas `debian_atlas` depuis planches violettes recup (combattant-5 : jab/coups de pied/chi, défense-6 : garde+impact, rétro-2 : KO tombé + victoire bras ouverts) ; `debian_world` vraies 4 directions (marche-7, 6 frames/direction après re-découpage par composantes connexes) + **assise FIXE 1 image/côté** (zen-10 r4c0, miroir pour sit_right). **Ballmer fait** (`tache/H2H3-casting`, planches violettes import #12) : atlas `ballmer_atlas` (16bits-4 : jab/smash/aura, corporatif-5 : garde bras croisés + poing feu, corporatif-10 : hit étourdi + KO tombé, victoire-14 r0 : victoire) ; `ballmer_world` vraies 4 directions (corporatif-6) + **assise FIXE réelle 1 image/côté** (RPG-9 r3 assis, miroir). **BSOD fait** (`tache/H2H3-casting`, planches violettes import #12) : atlas `bsod_atlas` (numérique-14 : jab combo + dash poing énergétique, crash-3 : explosion attaque + KO désintégration, défense-10 : garde panneau ⚠ + hit, numérique-11 r1 : victoire bras levés) ; `bsod_world` vraies 4 directions (cobalt-8) + **assise FIXE réelle 1 image/côté** (cobalt-8 r4, miroir). **Explorer (Rusty Golem) fait** (`tache/H2H3-casting`, planches violettes import #12) : atlas `explorer_atlas` (attaque-5 : blast énergie + slam bouclier, défense-3 : garde bouclier/barrière + jab, combat-9 : hit étourdi + KO tombé, victoires-10 r0 : victoire bras levés) ; `explorer_world` vraies 4 directions (Rusty-7) + **assise FIXE réelle 1 image/côté** (Rusty-7 r4, miroir). **Cortana fait** (`tache/H2H3-casting`, planches violettes import #12) : atlas `cortana_atlas` (attaques-5 : jab dash + blast énergie + aura, IA-4 : bouclier hex + orbe, KO-taunt-3 : hit étourdi + KO tombé, RPG-12 r1 : victoire) ; `cortana_world` vraies 4 directions (IA-11) + **assise FIXE réelle 1 image/côté** (IA-11 r4, miroir). **Bill Gates (boss hovercraft) fait** (`tache/H2H3-casting`, planches violettes import #12) : atlas `gates_atlas` (boss final-7 : attaque laptop/spin + hit + KO allongé, hovercraft-5 : jab cannon bras + garde laptop, défaite-11 : victoire bras levés + KO assis sur épave) ; `gates_world` vraies 4 directions sur hover (hovercraft-2) + **assise FIXE réelle 1 image/côté** (hovercraft-2 r4, miroir). **Root Tux secret fait (assets seuls)** (`tache/H2H3-casting`, planches recup) : `root_tux_atlas` (ROOT TUX-2 : jab/blast/projectile, garde </>, ROOT TUX-13 : hit étourdi + KO affalé + victoire, poses-8) ; `root_tux_world` 4 directions (Root Tux-11) + assise fixe réelle (poses-8 r3, miroir). **Non câblé** : pas de fighterId — à raccorder via `FIGHTER_MANIFEST_SHEET.<id>` + `AVATAR_SHEETS.<id>` quand un id lui est attribué. Dessin manquant : pose KO allongé (repli = affalé). **Root Archmage fait (assets seuls, statut incomplet conservé)** (`tache/H2H3-casting`, planches violettes import #12) : `root_archmage_atlas` (combat-5 : jab/arc magique, 16-bit-10 : aura feu attaque, défaite-7 : hit étourdi + KO + aura victoire, 36 poses r3 : garde tome) ; `root_archmage_world` 4 directions (boss final-8) + assise fixe réelle des 2 côtés (r4/r5). **Non câblé** (pas de fighterId). 5 planches manquantes non arrivées (attaques magiques 36, marche RPG 24, réactions RPG 24, portraits 12, effets magiques 24). Secours 96 px conservé. Reste : rien côté casting. + tags avancés (intro, super, low_hp, typing, whiff, overheat, get_up, taunt…). **Clippy terminé** (branche `tache/H2H3-clippy`, planches violettes) : atlas 128 px `clippy_atlas` depuis (source recup `2026-12-15_exec-f147229d…`, fond déjà transparent), poses idle/jab/attack/shield/hit/ko/victory branchées, secours = atlas 96 px `clippy.png` conservé ; aucun changement de règles/dégâts/collisions/IA.
- **À faire (suite)** :
- **Dépend de** : H1, C5
- **À faire** : `SPRITE_FRAME` 128 ; table « état du combat → tag » (`SPRITES.md` § 12) ; durée de frame
  lue dans le JSON ; repli sur `idle` si tag absent ; `intro`, `super_*`, `victory` déclenchés au bon moment.
- **Fini quand** : avec la planche de Linus complète, toutes ses animations apparaissent en combat.

### [~] H3 · Personnages du monde pilotés par les données — **pilote Tux fait** (branche `tache/H3-tux-salon`) : planche `tux_mage_world` régénérée depuis la source recup (fond magenta keyé, tags corrigés `down/up/left/right/sit_left/sit_right` — vérifiés visuellement, `pose5`=assis gauche, `pose6`=assis droite — et pieds alignés par case via `cut_sprites.py --align-feet`) ; marche 4 directions calibrée (pieds stables, arrêt sans glissement) ; assis → reste assis → se lève sur l'état `seat` du serveur (snapshot rediffusé à la salle au changement, siège libéré à la déconnexion, les 2 sièges d'une table occupables, chaise dessinée à part du sprite) ; **pose assise FIXE** : 1 seule image par orientation (`sit_left` / `sit_right`, première case de la ligne), changement immédiat avec l'état du siège, sans animation de respiration ni transition — consigne PR #10 (`tache/H3-doc-poses-assises`, non fusionnée). **Clippy TERMINÉ** (branche `tache/H2H3-clippy`, planches violettes du 15/12) : atlas arène 128 px `clippy_atlas` depuis `clippy_a` (combat 6×6) + `clippy_c` (statut/KO) + `clippy_d` (victoire/bouclier) + `clippy_e` ; salon `clippy_world` depuis `clippy_b` « 36 sprites » = **vraies poses 4 directions** (r0 face, r1 dos, r2 gauche, r3 droite) + **assise FIXE 1 image/côté** (accroupi cl_12 r2c2, consigne PR #10 — plus de repli provisoire). Secours = ancien `clippy_anim`/96 px conservé. cut_sprites.py corrigé (key-magenta sans align-feet sauve désormais l'alpha ; align-feet ne rogne plus une case presque pleine). **Linus fait** (branche `tache/H2H3-linus`) : `linus_world` depuis `linus_c` « chibi 24 poses » = vraies 4 directions (r0 face, r1 dos, r2 gauche, r3 droite) + assise FIXE 1 image/côté (accroupi chibi-24 r3, consigne PR #10). **Stallman fait** (branche `tache/H2H3-stallman`) : `stallman_world` depuis « Sprites chibi GNU 6×6 » = vraies 4 directions (r0 face, r1 dos, r2 gauche, r3 droite) + assise FIXE 1 image/côté (r4 assis face / r5 assis côté). **Red Hat fait** (`tache/H2H3-casting`) : `redhat_world` vraies 4 directions + assise fixe réelle 1 image/côté (RPG-14 r4, miroir). **Arch fait** (`tache/H2H3-casting`) : `arch_world` vraies 4 directions (planche 6×6) + assise fixe réelle 1 image/côté (cyber-ninja-5 r0, miroir). **Debian fait** (`tache/H2H3-casting`) : `debian_world` vraies 4 directions (marche-7) + assise fixe réelle 1 image/côté (zen-10 r4, miroir). **Ballmer fait** (`tache/H2H3-casting`) : `ballmer_world` 4 directions + assise fixe réelle (RPG-9 r3, miroir). **BSOD fait** (`tache/H2H3-casting`) : `bsod_world` 4 directions + assise fixe réelle (cobalt-8 r4, miroir). **Explorer fait** (`tache/H2H3-casting`) : `explorer_world` 4 directions + assise fixe réelle (Rusty-7 r4, miroir). **Cortana fait** (`tache/H2H3-casting`) : `cortana_world` 4 directions + assise fixe réelle (IA-11 r4, miroir). **Gates fait** (`tache/H2H3-casting`) : `gates_world` 4 directions + assise fixe réelle (hovercraft-2 r4, miroir). **Root Tux + Root Archmage faits (assets seuls, non câblés — pas de fighterId). Tous les avatars sont faits.**
- **À faire (suite)** :
- **Dépend de** : H1, E3
- **À faire** : `<perso>_world.json` → marche et repos dans les quatre directions, assise fixe à la table. Le rendu utilise l’état de siège existant : pose assise immédiate, retour à la pose debout quand le siège est libéré, sans animation de transition.
- **Fini quand** : les 12 avatars marchent dans les 4 directions (avec planches provisoires au besoin).

## Bloc I — Comptes, modération, données personnelles

### [x] I1 · Rôles et commandes de modération — branche `tache/I1-I3-moderation` : rôles, `ADMIN_USERNAMES`, commandes, journal, sanctions sur v1, v2 et connexion HTTP. **Reste** `/void`, qui attend le classement.
- **Dépend de** : D4 (fonctionne aussi sur la v1 si fait avant : l'adapter ensuite)
- **Fichiers** : `server/moderation/*`, `src/shared/protocol/messages.ts`
- **À faire** : champ `role` (player / moderator / admin), `ADMIN_USERNAMES` ; commandes du chat de
  `MODERATION.md` § 4 (`/help`, `/ignore`, `/report`, `/warn`, `/mute`, `/kick`, `/ban`, `/rename`,
  `/reports`, `/whois`, `/announce`, `/role`, `/void`) ; journal `moderation_log`.
- **Fini quand** : tests : un joueur ne peut pas utiliser une commande de modérateur ; un muet ne peut
  plus écrire ; un banni est refusé à la connexion avec motif et date.

### [x] I2 · Filtres automatiques et anti-spam — branche `tache/I1-I3-moderation` : règles pures dans `src/shared/moderation/`, liste `words.txt`, limite d'inscriptions (`tests/moderation-filters.test.ts`, `tests/moderation.test.ts`).
- **Dépend de** : I1
- **À faire** : liste de mots `DATA_DIR/moderation/words.txt` rechargée toutes les 5 min, variantes l33t,
  filtrage des pseudos et messages, liens bloqués, spam → muet 5 min, limite d'inscriptions par IP.
- **Fini quand** : tests sur une liste d'exemples (insulte, variante l33t, lien, spam, faux positifs à éviter).

### [~] I3 · Ignorer / signaler côté client + règles de conduite — branche `tache/I1-I3-moderation` : menu d'un joueur, bandeaux, règles et case obligatoire, scénario à deux clients testé par WebSocket. **Reste** la recette à deux navigateurs et les options de chat (désactivé / amis / bulles).
- **Dépend de** : I1, E4
- **À faire** : menu contextuel sur un joueur (Ignorer, Signaler), options de chat, écran des règles
  à l'inscription (case obligatoire), bandeaux muet / avertissement / annonce.
- **Fini quand** : scénario à 2 navigateurs : A ignore B → A ne voit plus B ; B signale A → un modérateur connecté est prévenu.

### [~] I4 · Codes de secours et mot de passe oublié (branche `tache/I4-I5-compte-recuperable`)
- **Livré** : 8 codes à l'inscription, « Mot de passe oublié ? », régénération depuis Ma fiche → Mon compte. **Reste** : `/resetpass`, qui dépend des rôles (I1). Un compte créé avant ce lot n'a pas de code : il en crée depuis Mon compte.
- **Dépend de** : B1
- **À faire** : 8 codes à l'inscription (affichés une fois, téléchargeables, hachés en base),
  « Mot de passe oublié ? », régénération, `/resetpass` admin (`DONNEES_PERSONNELLES.md` § 3).
- **Fini quand** : tests : un code ne sert qu'une fois ; un mauvais code est refusé et compte comme échec de connexion.

### [x] I5 · « Mon compte » : télécharger mes données, supprimer mon compte (branche `tache/I4-I5-compte-recuperable`)
- **Dépend de** : I4
- **À faire** : export JSON, changement de mot de passe, suppression avec confirmation
  `sudo rm -rf mon-compte`, désactivation immédiate et effacement à J+7, « joueur supprimé » dans l'historique.
- **Fini quand** : tests : compte supprimé → connexion impossible ; reconnexion avant J+7 → compte restauré.

### [~] I6 · Page Confidentialité, durées de conservation, sécurité des connexions
- **Livré avec I4/I5** : 10 échecs par compte → 15 min d'attente. **Reste** : page Confidentialité et purge des journaux.
- **Dépend de** : I5
- **À faire** : page « Confidentialité » (texte de `DONNEES_PERSONNELLES.md` § 7) sur le site et dans le
  menu ; purge automatique (IP > 7 jours, journaux > 1 an) ; 10 échecs de connexion par compte → 15 min d'attente ;
  mot de passe ≥ 8 caractères.
- **Fini quand** : la purge est testée avec des dates simulées.

## Bloc J — Contenu du jeu

### [x] J1 · Fichier de textes unique (commit c38f010)
- **Dépend de** : A3
- **À faire** : `src/shared/content/fr.json` avec toutes les clés de `TEXTES.md` ; fonction `t(clé, variables)` ;
  remplacer les textes en dur existants au fil des tâches.
- **Fini quand** : test qui vérifie que chaque clé utilisée dans le code existe dans `fr.json`.

### [ ] J2 · Tutoriel du premier combat
- **Dépend de** : C5, J1
- **À faire** : scénario de `TEXTES.md` § 2 (12 étapes, Mannequin, variantes Windows), passable, proposé à la première partie.
- **Fini quand** : un nouveau joueur va du début à la fin du tuto sans rester bloqué ; « Passer » fonctionne à chaque étape.

### [~] J3 · Parcours du mode Arcade — branche `tache/J3-mode-arcade` (commits 1035e20, 1d50173, 14046c9 ; corrections 246ef6a, 97a51a3, 919c84d)
- **Dépend de** : F1
- **À faire** : `ARCADE.md` : ordre des adversaires par camp, rivaux du même camp, courbe de difficulté,
  niveau bonus, score, continues, récompenses, fins (texte + illustration provisoire).
- **Fini quand** : test du générateur de parcours pour les 12 persos (7 combats, jamais soi-même,
  rival en 6ᵉ, bon boss) ; une partie complète jouable.
- **Fait** : 7 combats, bonus, rival, boss en deux phases, 3 niveaux de difficulté, score détaillé, continues,
  12 fins, reprise et records sur l'appareil. Une partie complète passe en test automatique.
- **Reste** : recette en navigateur, récompenses liées au compte, illustrations des fins, deux arènes et
  Linus « Kernel Panic » à dessiner. Détail dans `ARCADE.md` § 9.

### [ ] J4 · Dialogues des PNJ et panneaux
- **Dépend de** : E4, J1
- **À faire** : boîte de dialogue RPG (texte qui s'écrit, bips), réplique au hasard selon le contexte
  (première visite, après victoire/défaite), panneaux `sign`, astuces de Karim et Jo.
- **Fini quand** : chaque PNJ de `TEXTES.md` § 3 parle dans sa salle.

## Bloc K — Contrôles et appareils

### [ ] K1 · Clavier : positions physiques et AZERTY
- **Dépend de** : A3 (v1) puis E2 (monde)
- **À faire** : déplacements et raccourcis via `event.code` ; Action = Espace/Entrée (+ E) ; saisie du
  terminal via l'événement `input` (touches mortes, AltGr jamais bloqué) ; aide clavier F2 ; réaffectation des touches.
- **Fini quand** : testé avec une disposition AZERTY et une QWERTY : déplacements identiques, tous les
  caractères du tableau de `CONTROLES.md` § 2.3 se tapent dans le terminal.

### [ ] K2 · Téléphones et tablettes
- **Dépend de** : E3
- **À faire** : détection « tactile sans clavier physique » ; joystick + bouton Action + chat ; tables de
  combat refusées avec message ; spectateur en portrait ; `autocorrect/autocapitalize/spellcheck` désactivés.
- **Fini quand** : sur un téléphone, on se promène, on discute et on regarde un combat ; avec un clavier branché, on peut jouer.

### [ ] K3 · Accessibilité
- **Dépend de** : E4, C5
- **À faire** : options de `CONTROLES.md` § 4 (couleurs contrastées, taille du texte, réduire flashs, sous-titres).
- **Fini quand** : chaque option change bien l'affichage et est gardée sur le compte.

## Bloc L — Licence

### [ ] L1 · Mettre la licence en place
- **Dépend de** : décision du propriétaire (`LICENCE.md` § 6)
- **À faire** : `LICENSE`, `LICENSE-CONTENT.md`, `CREDITS.md` (polices SIL OFL, bibliothèques, outils), section Licence du README.
- **Fini quand** : GitHub affiche la licence dans la colonne de droite du dépôt.

## Bloc M — Intégration démo en ligne (branche `integration/demo-en-ligne`)

### [x] M1 · Accueil 4 entrées (Créer un compte et jouer / Se connecter / Installer le jeu / Solo rapide sans compte) + créateur de combattant local — commits f87e65b, branche `integration/demo-en-ligne`
- **Ajustement du 16/12** : retrait du créateur local de l'accueil. Les quatre entrées restent ; le solo garde sa sélection, l'inscription son choix d'avatar, et les anciens profils locaux restent lus. Le pied de page donne accès aux mentions légales de démo ; confirmer l’entité d’hébergement du contrat, les informations légales requises selon le statut de l’éditeur et le canal confidentiel pour les données personnelles avant ouverture. Ne publier aucune coordonnée personnelle issue d’une conversation.
- Recette navigateur : 4 boutons présents, solo invité → combat complet → revanche OK (captures 50-55).
- **Fix fin de match solo** (branche `integration/demo-en-ligne`) : `useBattleLoop` restait bloqué en `ROUND_END` après un K.O. (tickRules n'était plus appelé) → le match ne se terminait jamais. Corrigé : tick dans la branche ROUND_END → nouvelle manche ou MATCH_OVER. Recette : match solo terminé en 19s (2 K.O., écran « MATCH TERMINÉ » + REVANCHE qui relance) — captures 60-61.

### [x] M2 · Salon v2 (`?mode=world`) : salles hall/linux_lab, chat de salle avec isolement serveur, avis de connexion/déconnexion, sièges de table arbitrés par le serveur (sans duel v2 pour l'instant)
- Tests : `tests/worldD4.test.ts` (chat reçu dans la salle, pas dans l'autre, avis de déconnexion), `tests/world.test.ts` (sièges) ; recette 3 comptes navigateur (captures 50-55).

### [x] M3 · Lobby/duel v1 conservé (`?mode=net`) pendant la transition — ?mode=world reste le défaut après connexion
- Recette navigateur : 2 comptes → 2 sièges → countdown → duel complet → retour salon (captures 56-59). Hook `window.__kk2world` ne contient plus la socket (jeton non exposé).

### [~] M4 · PWA (manifest + service worker : shell seul en cache, `/api/*` et `/ws` jamais en cache) + bouton « Installer le jeu » avec aide si non proposé
- Vérifié : manifest 200, SW enregistré, icônes servies (recette navigateur). **Non testé** : le déclenchement réel du `beforeinstallprompt` (navigateur headless) — à valider sur un vrai navigateur.

### [x] M5 · Runtime production validé localement : `NODE_ENV=production PORT=3000 DATA_DIR=<volume> SESSION_SECRET=<secret> npm start` → `GET /` 200, `GET /api/health` 200, WS `/ws` auth OK, compte persisté après recréation du process (même `DATA_DIR`, même `SESSION_SECRET`). **Non exécuté** : `docker build` (pas de Docker sur GAMMA) — voir COOLIFY.md.

### [~] M6 · Déploiement Coolify préparé, **pas déclenché** : candidat `integration/demo-en-ligne`, auto-déploiement OFF, un seul service/port 3000, volume `/data`, STOP avant merge/deploy sans GO opérateur (voir COOLIFY.md)

---

## Tâches graphiques (dessin, pas du code)

- [Bilan graphique du 15 décembre 2026](BILAN-GRAPHIQUE-2026-12-15.md) : inventaire exhaustif du bilan atelier, comparaison Git, et reprise des graphismes joueurs le 16 décembre. Compter séparément production, import, intégration et déploiement.

Suivi détaillé dans `SPRITES.md` § 11. À reporter ici quand une vague est livrée :

**Matière première reçue le 2026-12-15** (81 planches PNG brutes dans `public/assets/recup/`,
 dédupliquées par md5) — **partiellement câblée** (branche tache/LOT2-accueil-solo) : logo accueil,
 bannière VS, annonces WIN/LOSE/DRAW, écrans victoire/défaite cyber, stage datacenter néon
 (préparés par `tools/prepare_visuels_2026-12-15.py`). Le reste attend le pipeline H1-H3 :
 - 1ʳᵉ fournée : planches combat/monde Tux, Clippy et le chauve (portrait + poses + 4 dir),
   icônes VFX, effets dorés/feu, hall pixelisé, 8 salles/décors, planche de logos
 - 2ᵉ fournée (12:58-13:47) : **logo rétro KERNEL KOMBAT II**, **planche HUD** (barres vie/super,
   MAX, icônes bouclier/étoile/pièce/feu), annonces de match 16-bit, chiffres rétro, écrans
   victoire/défaite cyber, bornes d'arcade, **sprites de spectateurs**, **projectiles 16 bits**,
   sprites glitch/éclairs, kits UI (terminal, boutons arcade, icônes combat/progression/sociales),
   inventaires de salles (labo, café, centre réseau, datacenter), tuiles architecturales,
   PNJ universitaires, et ~15 décors de salles (arènes néon, cathédrale, toit campus, tunnel
   serveur, promenade néon, réception hacker…).
- **Nouvelle fournée reçue le 2026-12-15 (soir)** : 75 planches PNG/JPG copiées depuis
  `Desktop/Fond ecran` (+ sous-dossiers) dans `public/assets/recup/` (dédupliquées par md5,
  préfixe `2026-12-15_`) — branche `integration/demo-en-ligne`. Nouveaux personnages en
  planches : pingouin barbu / émeraude / Root Tux sorcier, ninja cybern étique (Arch),
  moine zen Debian, mage GNU, prophète GNU, espion au fedora rouge, garde au bouclier rouge,
  pingouins chibi (dont le pingouin à barbichette, bonus de fin) + effets/VFX/émotes.
  Wallpapers stock et 1 image Mother exclus. `stages/datacenter.jpg` du dossier source
  diffère du dépôt (md5) : laissé tel quel, à arbitrer.
- [ ] Vague 1 — Intro + titre
- [ ] Vague 2 — Linus + Gates complets
- [ ] Vague 3 — HUD + bannières
- [ ] Vague 4 — 10 autres combattants (communes)
- [ ] Vague 5 — Entrées / supers / victoires uniques + effets
- [ ] Vague 6 — Monde : 12 avatars + tilesets des 7 salles
  - [ ] H3 pilote Tux (mage violet) : vérifier les planches existantes, puis dessiner ou retoucher les deux poses fixes `sit_left` et `sit_right` pour les sièges opposés. Fond transparent, chaise séparée, point d’appui calé sur chaque assise. Pas de mouvement assis, de frappe au clavier ni de dessins intermédiaires pour s’asseoir ou se relever.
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
 B1 → I4 → I5 → I6     D4 → I1 → I2 → I3
 A3 → J1 → J2 / J3 / J4     K1 → K2 → K3     (décision) → L1
```

---

## Mission avatars joueurs du salon — 16/12 (branche `tache/avatars-joueurs-salon`)

- **Import** : 31 planches joueurs arrivées 16/12 12:03-12:51 à la racine de `Fond ecran/` (GAMMA), 0 doublon SHA-256 vs Git → `assets-src/planches-violettes/2026-12-16/joueurs/` (originaux intacts), empreintes dans `tools/joueurs_16dec_sources.json`. Persos : Nino (6), Sana (7), Mika (6), Enzo (6), Yann-Loïc (1), joueur d'arcade générique (5). 5 planches secrets (mage pingouin/archimage) vues à la racine : **hors lot**, non importées ici.
- **Exports** (`tools/make_player_avatars_16dec.py`, fond magenta keyé, pieds ancrés en bas de case 256×352) : `player_nino/sana/mika/enzo/arcade` (monde 6×7 : down/up/left/right 6f, `sit_left`/`sit_right` 1f fixe, `arcade_left`/`arcade_right` 6f) + 6 portraits `player_*_portrait` (tag `portrait` 4 expressions). Captures clair/sombre dans `captures/joueurs16/`. Yann-Loïc et le joueur d'arcade partagent le même modèle (planches monde communes, portraits distincts).
- **Code** : catalogue pur `src/shared/playerAvatars.ts` (7 avatars, `normalizeDisplayName` NFC/contrôles/24 car/fallback username, `normalizePlayerAvatarId` défaut chibi) ; champs optionnels `displayName`/`playerAvatar(Id)` dans `UserProfile`/`WorldPlayer`/`SeatView`/`ChatMessage` (rétro-compatible) ; serveur valide + persiste (register/PATCH) + fallback vieux comptes au load + broadcast salon via `refreshWorldUser` ; client : inscription et fiche sans combattants (avatar de salon + « Nom du personnage »), salon v2 rend la planche de chaque joueur + nom au-dessus du perso + dans le chat + écrans de table, état `type` à la borne → tags `arcade_*`.
- **Recette** (build prod local :3100, 2 navigateurs) : 12/12 PASS — inscription avec nom libre (accents/tiret) + avatar, 2 joueurs se voient avec nom+avatar, chat par salle avec displayName, renommage + changement d'avatar propagés en direct, hall→labo, 2 sièges avec poses fixes, relève, reconnexion persistée, persistance après redémarrage serveur, solo rapide OK, compte sans champs → fallback username/chibi, avatar inconnu rejeté → chibi. `npm run check` vert (394 tests, dont `tests/playerAvatars.test.ts` 20).
- **Non fait** : PNJ inchangés, pas de nouveau protocole (champs optionnels), combattant d'arène toujours choisi en arène (`avatarId` inchangé), secrets non sélectionnables, aucun déploiement.

---

## Intégration monde Parc + avatars + audio + aventure — 16/12 (branche `integration/monde-parc-16dec`)

- **Assemblage** depuis `deploy/coolify` @ 83933a2 : format-monde (#29, 206480e) → tilesets-monde (#31, 67aabc6) → cartes-monde (#32, 5853552) → avatars-joueurs (#26, 05b7b2c) → musiques-volume (#28, d366b84) → aventure-rpg (#30, 6cfa760). Conflits résolus en combinant : `App.tsx`/`HomeScreen.tsx` (boutons SOLO + AVENTURE + RÉGLAGES + compte), `WorldView.tsx` (props `onOpenSheet` + `onOpenSettings`, boutons FICHE + RÉGLAGES + QUITTER), `RoomId` (7 salles de base + 7 parc + `aventure`), `validate_world.py` (KNOWN_TYPES union), tests à comptage dynamique.
- **npm ci + npm run check** : 31 fichiers, **424 tests verts** + build OK. `validate_world.py` : 10 salles valides.
- **Recette navigateur** (build prod local :3400) : accueil (AVENTURE/RÉGLAGES/SOLO présents, 2 sliders de volume, écran aventure ouvert sans erreur) ; monde : hall→park→central_hall→arena→central_hall→park→temple_linux = 5/5 PASS. Captures : `C:\Users\azoth\captures\recette-monde\` et `recette-integration\`.
- **Correctif cartes** : les portes en bordure perçaient mal la collision (joueur jamais assez dedans pour déclencher) → `tools/make_cartes_monde.py` perce la bordure sous chaque porte (comme `hall_south`), idem pour `hall_east` dans `hall.tmj`.
- **Non fait** : aucun merge sur `main`, aucune fusion des PR individuelles, déploiement Coolify non déclenché depuis GAMMA (auto-déploiement désactivé — clic Deploy manuel opérateur).

---

## Salon + bâtiment central soignés — 17/12 (branche `tache/salon-batiment-17dec`)

- Import planches salon 16/12 (SHA-256 logué, `tools/salon_17dec_sources.json`) : `salon_architecture`, `salon_accessoires`, `salon_atelier` (24 tags nommés chacune, magenta keyé, emprises auto) + façade `batiment_salon` (24 pièces) → `public/assets/sprites/`
- `make_cartes_monde.py` : central_hall décoré (luminaires/tuyaux mur nord, plantes, vitrines trophées, poufs, coin atelier est, entrée sud) ; park : façade du bâtiment central autour de la porte nord
- **Bug fix WorldView** : les planches des objets `decor` n'étaient jamais pré-chargées (liste codée en dur) → décors invisibles ; pré-chargement dynamique des sheets référencés par la carte
- Bug pré-existant attrapé par le nouveau test : tag `prop_r2c6` invalide dans les cathédrales → corrigé (`prop_r2c1`)
- Test : tout objet `decor` d'une carte référence une sheet servie + un tag de manifeste valide + une emprise
- npm run check : 429 tests verts + build ; validate_world 10 salles ; recette monde 5/5 PASS + captures salon/façade (`captures/recette-salon17/`)
- Point génération : `docs/POINT-GENERATION-IMAGES-2026-12-17.md` (14 planches INEDIT listées, reste à générer selon l'ordre 17/12)
## Aventure RPG multi-cartes — 17/12 (branche `tache/aventure-monde-17dec`)

- 3 cartes (Route 01 → Parc → Temple Linux avec boss gates), transitions par sorties `exit` (targetMap/targetSpawn), sauvegarde étendue (mapId/x/y/defeated, rétro-compatible v1).
- Salon en ligne inchangé (bâtiment central = point de rassemblement). Moteur de combat commun réutilisé tel quel.
- npm run check : 431 tests verts + build ; validate_world 12 salles ; recette navigateur 8/8 PASS (captures `captures/recette-aventure-monde/`).
- Cathédrales : reportées (en attente des planches de l'ordre 17/12).
## Accueil simplifié (2 modes) + fix multi — 17/12 (branche `tache/home-simplifiee-17dec`)

- **Accueil** : plus que SOLO RAPIDE (choix combattant → combat IA) et JOUER EN LIGNE (compte → monde), + INSTALLER + RÉGLAGES. Bouton AVENTURE RPG retiré de la page (code conservé non exposé).
- **Inscription simplifiée** : login + mot de passe (min 8, aligné serveur — le client disait 4, le serveur exigeait 8 : cause des échecs) + nom affiché + avatar. Titre/couleur/pack retirés du formulaire (défauts serveur, modifiables dans la fiche).
- **BUG FIX multi (le « ça marche pas »)** : `mapData.ts` comparait `p.side === 2` à la string `"2"` du TMJ → tous les sièges des cartes générées devenaient side 1 → le 2e joueur recevait « siège occupé / siège inconnu ». Fix `Number(p.side)` + test de régression (chaque table a bien side 1 + side 2).
- npm run check : 425 tests verts + build.
- Recette navigateur (build prod :3400) : accueil 2 modes sans AVENTURE ; solo rapide complet (sélection → match → résultat) ; multi 9/9 PASS — 2 comptes créés via le formulaire simple, hall→park→central_hall, A et B se voient, 2 sièges pris (side 1 + side 2), **duel à 2 lancé automatiquement** (countdown → combat, rounds joués, captures 04-07 dans `captures/recette-home17/`).

---

## Sélection & fiche : grande photo + flèches — 17/12 (direct sur deploy/coolify)

- `CharacterSelect` : la grille de 12 petits portraits est remplacée par **une grande photo animée du combattant** (sprites des planches) avec **◀ ▶ pour changer** (compteur n/12) ; les volets 1P/2P ne réaffichent plus le portrait (stats seulement) → plus de portrait affiché 2 fois.
- `CharacterSheetModal` (fiche) : section « Combattant d'arène » avec la même grande photo + flèches ; le choix est sauvegardé via PATCH `avatarId` et persiste après réouverture.
- npm run check : 437 tests verts + build. Recette navigateur : sélection (flèches changent le perso, une seule photo) + fiche (flèches + persistance) — captures `captures/recette-select17/`.

---

## Reconnaissance auto du compte (session persistée) — 17/12 (direct sur deploy/coolify)

- Session stockée en localStorage (`kk2.session.v1`, **token uniquement, jamais le mot de passe**) à la connexion/inscription ; au rechargement, validation via `GET /api/auth/me` → entrée **directe au salon** sans ressaisir le mot de passe. Token invalide/expiré → session nettoyée, accueil. Déconnexion (QUITTER) → session supprimée.
- Helpers purs testés (`tests/session.test.ts`) : load/save/clear + contenu corrompu.
- npm run check : 439 tests verts + build. Recette navigateur 7/7 PASS (création → rechargement reconnu → déconnexion → plus reconnu → session invalide nettoyée). Captures `captures/recette-session17/`.

---

## Page de création de compte : portrait + flèches, zéro combattant — 17/12 (direct sur deploy/coolify)

- Grille « avatar de salon » supprimée du formulaire → **un seul portrait de profil avec ◀ ▶ de chaque côté** pour défiler les 7 avatars de salon (chibi, nino, sana, mika, enzo, yann_loic, arcade) + compteur n/7.
- **Aucun combattant d'arène** dans la page de création (test `tests/auth-screen.test.ts` : aucun nom de fighter, onglets Connexion/Créer un compte présents).
- Onglets Connexion et Créer un compte bien visibles ; avatar choisi propagé dans le salon.
- npm run check : 440 tests verts + build ; recette navigateur 7/7 PASS (`captures/recette-auth17/`).

---

## Fix « marche dans le vide » (arrêt au relâchement / perte de focus) — 17/12 (direct sur deploy/coolify)

- **Client** (`WorldView.tsx`, `AdventureScreen.tsx`) : au `keyup` de la dernière touche de mouvement, un `move` final avec la position courante est envoyé (le serveur repasse à `idle`) ; `blur` + `visibilitychange` vident les touches maintenues → arrêt immédiat même si le keyup a été manqué.
- **Serveur** (`world.ts` `sweepIdle(now, staleMs=1500)`, appelé par la boucle delta 10 Hz de `worldWs.ts`) : tout joueur `walk`/`run` non assis sans mouvement depuis > 1,5 s repasse à `idle` (anti prédiction divergente / onglet en arrière-plan). Les joueurs assis ne sont jamais touchés.
- Test `tests/worldD4.test.ts` (`sweepIdle — anti marche dans le vide`) : walk → reste walk à 1,0 s → idle à > 1,5 s ; assis avec anim résiduel `walk` inchangé ; debout → idle. Tables réelles utilisées : `central_hall:1`.
- npm run check : **441 tests verts** + build. Recette navigateur 4/4 PASS (marche, arrêt au relâchement avec position stable, anim `idle` côté serveur, perte de focus pendant la marche). Captures `captures/recette-stop17/`.

---

## Import sources avatars joueurs 17/12 — 14 h 46 (direct sur deploy/coolify)

- Scan SHA-256 du dossier de transfert GAMMA (`Desktop/Fond ecran`) vs toutes les branches distantes : 51 inédits, dont **30 planches de jeu** retenues.
- Importées dans `assets-src/planches-avatars/2026-12-17/` (hors `public/`, originaux Bureau intacts) : **Jordy ×8, Julien ×6, Pauline ×6, Touria ×8, génériques transparentes ×2**. Toutes RGBA 1536×1024, alpha réel (pas de fond violet à détourer), convention grille 6×4 @256 respectée.
- Index avec empreintes : `tools/import_17dec_avatars.json`. `docs/ORDRE-PLANCHES-MONDE-2026-12-17.md` copié dans `docs/` (n'y était pas).
- **Non importés (volontairement)** : 9 wallpapers photo, le zip `kernel-kombat-14-d-c-2026-18-51-20.zip` (vieux snapshot code 14/12, déjà dans l'historique), `Plan réseau Mother.pdf` + `reseau_mother_baie_brassage.png` (Mother — hors périmètre), `wintoys msix`, `gemini-code txt`. Les 8 MP3 A/B étaient déjà dans `public/assets/audio/`.
- Aucun export `public/` dans ce lot : les planches servent de sources pour les futurs atlas d'avatars salon (Jordy/Julien/Pauline/Touria) ; aucun visuel actif changé.

---

## Avatars de salon Jordy / Julien / Pauline / Touria — 17/12 (direct sur deploy/coolify)

- Sources : 30 planches importées à 14 h 46 (`assets-src/planches-avatars/2026-12-17/`, RGBA 1536×1024 transparentes, empreintes dans `tools/import_17dec_avatars.json`). La feuille idle 4×4 de Touria-8 a un fond blanc opaque (hijab gris clair = détourage dangereux) : **non utilisée**, signalée.
- Découpe (`tools/make_player_avatars_17dec.py`) : `player_<id>` monde 6×7 @256×352 (down/up/left/right 6f depuis la planche marche 6×4, sit_left/sit_right = case assise fixe des planches assis-debout 6×2 réduites ½, arcade_left/right 6f depuis les planches borne 6×2 réduites ½) + `player_<id>_portrait` 4×2 @384×512 (fiche : 4 directions + 4 expressions). Pieds ancrés en bas de case. Captures clair/sombre `captures/joueurs17/`.
- Catalogue : 4 avatars ajoutés à `PLAYER_AVATARS` (11 avatars de salon au total), tests manifestes étendus. Les 2 planches "génériques transparentes" sont des doublons de Pauline : non utilisées.
- npm run check : **457 tests verts** + build. Recette navigateur 8/8 PASS (`captures/recette-avatars17/`) : carousel 11 avatars, création A=Touria / B=Jordy, B voit A dans le salon, marche 4 directions vue par B (walk/right), arrêt → idle des deux côtés, rechargement session auto → avatar conservé.

---

## Fix reconnexion auto WebSocket (salon v2) — 17/12 (direct sur deploy/coolify)

- **Bug** : après un Deploy/redémarrage serveur, la WS du salon se fermait et le client affichait « déconnecté — reconnexion… » sans jamais reconnecter (salon figé). Le lobby v1 (?mode=net) avait déjà un retry ; le monde v2 non.
- **Fix** (`WorldView.tsx`) : `openSocket()` avec backoff 1 s → 10 s max (reset au `welcome`) ; un seul socket actif et un seul timer de retry à la fois ; les `onClose` des sockets fantômes (double fire onerror+onclose) sont ignorés ; pas de retry après logout/démontage. Au welcome, le serveur renvoie le snapshot complet → monde repeuplé.
- npm run check : **457 tests verts** + build. Recette 8/8 PASS (`captures/recette-reco-ws/`, `recette_reco_ws.mjs`) : kill SIGKILL du serveur → statut « reconnexion… » → redémarrage (même DATA_DIR/SESSION_SECRET, comme un redeploy) → **reconnexion auto sans recharger la page**, statut effacé, déplacement fonctionnelle (576→528), compte conservé.
- Diag prod (17/12, après mise en ligne opérateur) : register/login/`/api/auth/me` OK, reco auto (rechargement + 2e onglet) OK sur `www.kernel-kombat-ii.duckdns.org`. Si un ancien compte ne passe plus : soit le token a été invalidé (SESSION_SECRET changé au redeploy → ressaisir le mot de passe une fois), soit le volume `/data` n'était pas conservé (compte supprimé) — à vérifier côté Coolify, non vérifiable depuis GAMMA.

---

## Fix sols manquants (moitié noire) — hall + linux_lab — 17/12 (direct sur deploy/coolify)

- Diagnostic : seules `hall.tmj` (740/864 cases à 0) et `linux_lab.tmj` (515/600) avaient une couche `ground` presque vide ; gid 0 = transparent = fond noir. Les 10 autres salles étaient complètes.
- Fix données uniquement : remplissage des cases 0 de `ground` avec les variantes de sol existantes du tileset (hall : gid 1/3/5/13, linux_lab : gid 1 avec 1/8 de gid 3), choix déterministe par hash(x,y). Couches `walls` et `collision` inchangées.
- `tools/validate_world.py` : 12 salles OK. `npm run check` : 457 tests verts + build.
- Recette navigateur 4/4 PASS (`captures/recette-sol17/`) : hall à **0,0 % de pixels noirs** (était ~86 %), passage de porte hall → linux_lab OK, linux_lab à 0,1 % (bordures/HUD uniquement).

---

## Construction du monde — sols + parc aménagé avec les dessins du 17/12 (direct sur deploy/coolify)

- **Sols manquants** : `hall.tmj` (740 cases vides) et `linux_lab.tmj` (515) remplis avec les variantes de sol de leurs tilesets (déterministe). Les 10 autres salles étaient déjà complètes. Recette : hall à 0,0 % de pixels noirs (capture `captures/recette-sol17/`).
- **Nouveau décor de parc** : feuille `props_parc17` (24 props nommés : 6 arbres, fontaine, bassin, arche, portail, banc, statues, lanterne, haies, panneau…) découpée depuis la planche 17/12 `Planche de sprites pixel art du parc-1.png` (déjà transparente) via `tools/make_props_parc_17dec.py` + emprise JSON. `park.tmj` aménagé : 36 décors (arbres en bordure, fontaine au centre, bancs/lanternes/tables pique-nique, haies, statues près des temples). Décors purement visuels, collision inchangée.
- `tools/validate_world.py` : 12 salles OK. `npm run check` : **458 tests verts** + build. Recette navigateur (`captures/recette-parc17/`) : hall → porte est → park OK, 2 % de pixels sombres (arbres/fond, plus de moitié noire), rendu fontaine/bancs/lanternes confirmé en jeu.
- **Reste à brancher pour la suite** : planches « Sanctuaire Linux » (façade temple_linux), « cathédrale gothique » + « intérieur gothique » (cathédrales), « sprites arène néon » (arena), « forêt RPG » + tileset overworld vert `Gemini_Generated_Image_fd7c0b055d53bc86.jpeg` (remplacer le fond uni du parc par de vraies tuiles herbe/chemin/eau), planche cyberpunk (fond magenta à keyer) pour un éventuel quartier Windows.

---

## Avatars du monde : taille 56 -> 96 px — 17/12 (direct sur deploy/coolify)

- `AVATAR_H` 56 → 96 dans `WorldView.tsx` (3 tuiles de haut) : les persos étaient écrasés à côté des props 256 px (arbres, fontaine). PNJ et nom au-dessus suivent le même scale. Collision/vitesse inchangées (visuel uniquement).
- npm run check : **458 tests verts** + build. Recette navigateur (`captures/recette-taille17/`) : hall + parc (avatar à côté de la fontaine/lanternes/bancs) — bien lisible.

---

## Carte du monde (17/12 PM) : étude + alignement des salles — direct sur deploy/coolify

- **25 nouveaux fichiers importés** (SHA-256, `tools/import_17dec_carte_monde.json`) : carte du monde (doublon ignoré), 9 tilesets ville/overworld/tech/UI, 4 intérieurs de cathédrale, 1 planche de boss, 1 mock UI de combat, 9 planches de l'avatar Nora. Tout en `assets-src/`, rien en `public/` sauf le poster.
- **Étude de la carte** documentée dans `docs/CARTE-MONDE.md` : salon = **Bâtiment central — Root Café** (`central_hall`), arène = **Carrefour central — Tournoi** (`arena`), départ = **Le Parc des Daemons** (`park`), temples Linux/Windows est-ouest via les **ponts de la compilation / du runtime**, cathédrales du Noyau (NO) et du Système (NE), **Sanctuaire du Scripteur Ultime** = futur boss final (île flottante, non câblé).
- **displayName** des 9 salles alignés sur les labels de la carte ; le HUD/chat affichent maintenant le displayName du TMJ (avant : le roomId brut).
- **Poster carte du monde** (`carte_monde`, 8×6 tuiles, z=sol) affiché au mur est du Root Café ; pancartes « Pont de la compilation / Pont du runtime » ajoutées dans le parc ; spawn `default` ajouté au parc.
- Spawn par défaut volontairement inchangé (`hall` = accueil avec le PNJ guide) — à basculer sur le parc si tu veux coller strictement au « DÉPART » de la carte.
- `validate_world.py` : 12 salles OK. `npm run check` : **459 tests verts** + build. Recette navigateur (`captures/recette-carte17/`, `recette-echelle17/`) : noms de salles corrects dans le HUD/chat, poster visible au mur du Root Café, navigation hall → parc → Root Café OK.

---

## Parc extérieur en vraies tuiles overworld + méchants des routes — 17/12 PM (direct sur deploy/coolify)

- **Nouveau tileset `overworld.tsj/png`** (32 px, 384 tuiles) découpé depuis la planche 17/12 `4a2adbfccd4825f7.png` (grille 24×16 @64 → 32 px) : herbe, fleurs, pavés, terre, eau, rives, ponts bois, haies, escaliers, clôtures.
- **`park.tmj` reconstruit** (`tools/build_overworld_park_17dec.py`) : herbe partout + fleurs, route pavée ouest→centre→nord (Root Café) + embranchements vers les deux ponts des temples, **rivière horizontale avec 2 ponts de 3 tuiles** (traversables, testés). Collision recalculée (eau bloquante sauf ponts). 2 décors déplacés hors route.
- **Méchants postés sur les routes** : feuille `mechants_route` (30 monstres nommés : buffer_overflow, rootkit_stealth, fork_bomb, boss_botnet, malware_spyware, cron_demon) depuis la planche boss 17/12 — **colonne d'étiquettes baked-in excluse** (grille réelle 6×6 @256×170, labels en colonne 0). 4 postes dans le parc + pancartes « ⚠ méchants ». Visuel uniquement (le combat sauvage reste au lot aventure).
- `validate_world.py` : 12 salles OK. `npm run check` : **460 tests verts** + build. Recette navigateur 3/3 PASS (`captures/recette-park-ow17/`) : entrée dans le parc, rivière bloque (y max 661), pont traversable (y 741), rendu confirmé en jeu.

---

## Salon (Root Café) agrandi 36×24 → 48×32 + fix portes du parc — 17/12 PM (direct sur deploy/coolify)

- `central_hall.tmj` agrandi (`tools/enlarge_central_hall_17dec.py`) : sol rempli, couronne de collision recalculée, **porte sud déplacée au nouveau bord sud**, **3e table de duel `central_hall:3`** (2 sièges + écran VS) dans la zone est, +14 décors (canapé, fauteuils, plantes, tapis, table basse, banc, jardinière, flipper, rack serveur, poste TV, distributeur, machine à café) + pancarte.
- **Bug trouvé et corrigé** : la reconstruction overworld du parc avait fermé les cases des portes dans la bordure de collision (portes inatteignables). Cases des 4 portes rouvertes + **régression ajoutée dans `tools/validate_world.py`** : « porte entourée de murs = erreur ».
- `validate_world.py` : 12 salles OK (avec la nouvelle règle). `npm run check` : **460 tests verts** + build.
- Recette navigateur 6/6 PASS (`captures/recette-salon-grand17/`, `recette-park-ow17/`) : entrée Root Café agrandi, assise à la table 3 OK, porte sud -> park OK, parc : rivière bloque / pont traverse.

---

## Nora (12e avatar) + aménagement des 5 bâtiments — 17/12 PM (direct sur deploy/coolify)

- **Avatar Nora** : `player_nora` (monde 6×7 @256×352) + `player_nora_portrait` (4×2 @384×512) depuis les 9 planches 17/12 (`tools/make_player_nora_17dec.py`) ; ajouté à `PLAYER_AVATARS` (12 avatars) + tests manifestes.
- **5 feuilles de props 6×4 @256** (`tools/build_batiments_17dec.py`) : `props_sanctuaire` (Sanctuaire Linux), `props_temple_bleu` (RPG bleu argent), `props_cathedrale` (gothique sombre), `props_cathedrale_or` (intérieur doré), `props_arene_neon` (arène néon) — 24 tags nommés chacune, emprises y-sort.
- **Décors posés** : temple_linux +15 (portail, autel pingouin, cristaux, bannières…), temple_windows +15 (version bleue), cathedrale_linux +19 (orgue, bancs, rosace, portail gothique…), cathedrale_windows +19 (version dorée), arena +17 (podium, gradins, enceintes, tapis laurier, hologrammes…).
- `validate_world.py` : 12 salles OK. `npm run check` : **468 tests verts** + build. Recette navigateur **13/13 PASS** (`captures/recette-batiments17/`) : tour complet hall → park → 2 ponts → 2 temples → 2 cathédrales → Root Café → arène, noms de salles corrects, rendus confirmés en capture.

---

## Sanctuaire du Scripteur Ultime (boss final) — 17/12 PM (direct sur deploy/coolify)

- Nouvelle salle **`sanctuaire`** (24×16, tileset cathédrale) : `RoomId` ajouté au protocole, `sanctuaire.tmj` créé, **porte nord ajoutée à `cathedrale_linux`** (aller-retour testés). Décors : boss `cron_demon_3` (planche boss 17/12) sur portail néon, braziers, cristaux, rosace, colonnes, bannières, pancarte. Le boss est un décor : **pas de combat câblé** (lot aventure ultérieur).
- `validate_world.py` : **13 salles OK**. `npm run check` : **468 tests verts** + build. Recette navigateur 6/6 PASS (`captures/recette-sanct17/`) : hall → park → temple_linux → cathedrale_linux → sanctuaire → retour, nom de salle OK, rendu confirmé.

- [x] Monde : raccourcis Inventaire et KernelDex au-dessus du chat ; habillage des cartes jouables par les atlas déjà livrés, dont la Route 01, les temples et le Root Café. Voir [HUD du monde](HUD-MONDE.md).

- [x] Root Café : comptoir à crédits, cinq trouvailles dans le monde en ligne et inventaire persistant. [Catalogue et recette](BOUTIQUE-ROOT-CAFE.md).

- [x] Root Café : comptoir et inventaire habillés en pixel art à partir de la planche validée ; voir [la recette boutique](BOUTIQUE-ROOT-CAFE.md).

- [x] Root Café : achats et reventes en crédits du jeu auprès du barista existant.
- [x] Économie : livraison quotidienne Root Café–Parc, 6 crédits par compte et par jour UTC, validation serveur.
- [ ] Graphismes : suivre l’[état des dessins et des branchements](DESSINS-RESTANTS-MONDE.md) avant de redessiner.

---

## BIBLIOTHEQUE-PROPRE-V2 importée (base propre) — 17/12 22h (direct sur deploy/coolify)

- **Source** : `Desktop/BIBLIOTHEQUE-PROPRE-V2` (2 zips du dossier de transfert décompressés, 482 fichiers / 2,0 Go) : 12 catégories nommées (01-avatars-joueurs … 12-pnj-spectateurs), PNG RGBA **déjà détourés proprement** en amont (chroma-key/halos corrigés), README + RAPPORT-VERIFICATION + INVENTAIRE-COMPLET.csv.
- **Dédup SHA-256** vs toutes les branches Git + doublons internes : **343 fichiers nouveaux (744 Mo)** identifiés (avatars 69, **combattants 190 / 467 Mo**, mobilier 27, tilesets 1, interface 14, VFX 20, à-vérifier 11, PNJ 5 + docs). Exclus : 30 zips partiels internes (redondants), `09-references` (hors assets moteur).
- **Stockage** : la bibliothèque (2,0 Go) reste sur GAMMA (`Desktop/BIBLIOTHEQUE-PROPRE-V2`, bien rangée) — le push Git de 744 Mo bloque au-delà de 25 min. Le dépôt garde l'**index des empreintes** `tools/import_bibliotheque_v2.json` + `docs/BIBLIOTHEQUE-PROPRE-V2.md` (inventaire par catégorie) + `.gitignore` de `assets-src/bibliotheque-propre-v2/`. Remise dans Git plus tard via LFS ou push ciblé.
- Base propre pour les prochains découpages : on préfère ces PNG déjà détourés aux planches magenta de `assets-src/planches-violettes/` (comparaison par SHA-256 / INVENTAIRE-COMPLET.csv). Aucun fichier `public/` touché.

---

## Nettoyage des mauvaises images (remplacées) — 17/12 nuit (direct sur deploy/coolify)

- Croisement `INVENTAIRE-COMPLET.csv` de BIBLIOTHEQUE-PROPRE-V2 (sha256_source → version propre) avec les 610 fichiers `assets-src/` suivis par Git : **223 fichiers (524 Mo) supprimés** du dépôt car remplacés par une version propre (sauvegarde Drive + copie GAMMA intactes).
- Mapping conservé : `tools/suppressions_bibliotheque_v2.json` (fichier supprimé → remplaçant propre).
- Test `tilesetsMonde` adapté : les chemins des logs 16dec (backslash Windows) sont normalisés et les suppressions volontaires ignorées ; seuil ajusté. `npm run check` : **468 tests verts** + build.
- Rien dans `public/` supprimé (seuls les exports utilisés y vivent). La bibliothèque propre V2 reste la base de travail sur GAMMA (`Desktop/BIBLIOTHEQUE-PROPRE-V2`).

---

## Consolidation RPG — 18/12

- Candidat de recette à partir de `deploy/coolify` ffc5a4cc46fd6e828fbf82bc42ee5f1439d38f8d et de l'état de travail Root Café dbd4e4ed20591de75aa8b4c0f2e0b8bfeb2a7118. Conservation des 223 suppressions de sources déjà enregistrées sur deploy, sans toucher aux exports runtime. Recette CI et navigateur à effectuer sur le SHA résultant.
- Priorités : stabilité réseau et sauvegardes, monde RPG original (exploration, inventaire, économie, rencontres), puis qualité visuelle. Le moteur de combat et ses paramètres restent figés jusqu'à validation du RPG. Les changements existants de découverte de commandes sont conservés.
- Voir [plan de consolidation RPG](CONSOLIDATION-RPG.md). Pas de fusion ni déploiement sans GO opérateur.

- [x] Recette isolée : CI #50235852457 sur 57369a035494d81ccb22002867684000d1b2d311, 544/544 tests, TypeScript et build validés. Recette réelle encore à faire.
- [ ] Fiabilité monde : correction des fermetures définitives WebSocket, fin du ping-pong multi-onglet, tests ciblés en cours (voir PR de tâche).

- [ ] Ceinture RPG : quatre routes raccordées en boucle, quatre accès ville, prolongements réservés ; CI et recette navigateur à effectuer. Voir [CEINTURE-RPG](CEINTURE-RPG.md).
- [ ] Cinq grades : quêtes de créatures, maîtres existants, progression successive côté serveur et crédits de victoire ; moteur de combat inchangé.

- [x] Intégration de la chasse Root Café : gains K.O. validés côté serveur dans le portefeuille existant, deux types de créature sur chacune des quatre routes. Livraison conservée en réserve. Recette intégrée à effectuer.

## Grades RPG — 18/12
- [x] Cinq maîtres avec quêtes de chasse successives, accès vérifié côté serveur, progression et crédits atomiques, panneau Grades. Tux provisoire pour le Sanctuaire. Paramètres du combat gelés. Recette CI/Docker et navigateur à effectuer.
- [ ] Réserve de scénario : [Pépinière narrative](PEPINIERE-NARRATIVE.md), à arbitrer après le remaster. Aucun système de combat supplémentaire.

- [ ] Recette navigation RPG : spawn du Sanctuaire hors porte retour, couverture des 16 salles et trajet complet Hall → Sanctuaire → Hall. Voir [RECETTE-NAVIGATION-RPG](RECETTE-NAVIGATION-RPG.md). CI et recette réelle à faire.

### [~] Root Café — cloisons et sols (`tache/rpg-salon-architecture`)

- [x] Dessiner les profils du mobilier et des accessoires latéraux. Deux planches sources RGBA, 24 variantes au total, avec coordonnées et SHA-256 dans [l’index des planches](../assets-src/planches-violettes/2026-12-19/root-cafe/INDEX.json).
- [x] Placer les sprites latéraux dans le Root Café et régler les emprises au pied des meubles. Les tests de la carte couvrent le comptoir, les passages et les six sièges de duel. Voir [le suivi des dessins](DESSINS-RESTANTS-MONDE.md#root-café--planche-des-murs-gauche-et-droit).

- [x] Dessiner le mobilier de terrasse, parvis et routes. Deux planches externes de 12 variantes chacune, avec [gabarit et emprises](PLAN-EXTERIEURS-ROOT-CAFE.md#mobilier-extérieur-à-placer).
- [x] Raccorder le mobilier extérieur au Parc, au Parvis et à la Route 04. Les emprises suivent les bases et les graphes de navigation des salles restent praticables.
- Base : lot remaster du salon, conserver les portes et les règles de combat.
- Calque architecture visible et solide, sols zonés et tri de profondeur. Qualification CI + recette visuelle à réaliser.

### [~] RPG — vie et réglages persistés (`tache/rpg-sauvegarde-soins`)
- Préférences privées de compte, soin hors combat depuis inventaire, validation serveur et conservation après relecture du fichier.
- Contrôler le volume /data de Coolify ; aucune modification de règles du duel.

---

## Musiques BIBLIOTHEQUE-PROPRE-V2 -> jeu — 17/12 nuit (direct sur deploy/coolify)

- **18 nouveaux mp3** (9 morceaux × versions A/B) importés depuis la racine de `Desktop/BIBLIOTHEQUE-PROPRE-V2` vers `public/assets/audio/` en noms propres snake_case : `boot_du_jeu`, `cafe_sous_linux`, `cozy_cyber_cafe`, `balade_parmi_les_bugs`, `la_pluie_de_commandes`, `la_pierre_et_le_neon`, `le_fantome_bsod`, `double_credit`, `neon_boot_sequence` (+ `_b`). Empreintes : `tools/audio_17dec_sources.json`. Les 8 mp3 de `10-audio/musiques/` étaient déjà identiques à ceux du dépôt (vérifié SHA-256).
- **Branchement** : `MusicTrack` étendu (8 nouvelles pistes + BPM de repli synth), `MP3_TRACKS`/`MP3_TRACKS_B` complétés, nouvelle table `ROOM_MUSIC` (`src/shared/world/roomMusic.ts`) + hook dans `WorldView` (musique par salle au changement de room) + propriété `music` des 13 TMJ alignée : hall=boot, Root Café=cafe, parc=bugs, labo=pluie, cathédrales=pierre_neon, sanctuaire=fantome_bsod, arène=double_credit, temples=lounge.
- Volume réglable déjà présent dans RÉGLAGES (musicVolume + variante A/B/alternate).
- `npm run check` : **469 tests verts** + build. Vérif HTTP locale : **26/26 mp3 servis en 200**, `/api/health` OK.

### [x] RPG visuels 01 · Enzo en exploration
- Nouveau sprite transparent de la bibliothèque V2, quatre directions, marche et repos testés dans l’Expédition depuis un vrai compte. Aucun changement de combattant, de collisions ou de règles. Voir [le suivi personnage par personnage](SPRITES-RPG-PERSONNAGES.md).

### [x] RPG visuels 02 · Nino en exploration
- Atlas RPG dédié issu des deux planches détourées de la bibliothèque V2. Pas de changement au salon, aux fiches ou au combat. Voir [le suivi personnage par personnage](SPRITES-RPG-PERSONNAGES.md).

- [x] Expédition : dix avatars joueurs nommés contrôlés, deux génériques conservés ; voir [le suivi des sprites RPG](SPRITES-RPG-PERSONNAGES.md).
- [x] Recette commune salon et Expédition sur `recette/root-cafe-casting-scenario-19dec` : avatar choisi, reprise à 4/6, six défis et Gates joués depuis un compte neuf, victoire retrouvée sur un navigateur vierge. Voir [le parcours vérifié](EXPEDITION-COMBAT-ULTIME.md#recette-commune-du-19-décembre).
