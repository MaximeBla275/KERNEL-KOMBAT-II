# KERNEL KOMBAT II — Corrections à faire

> Relevé du 15/12/2026, fait sur la copie locale (`main` = `origin/main`, commit `aed60b5`
> + modifications non commitées). Chaque ligne : **où**, **le problème**, **ce qu'il faut faire**.
> Cocher au fur et à mesure.

Légende priorité : 🔴 bloquant · 🟠 important · 🟡 confort / propreté

---

## 1. Dépôt et build (à faire AVANT le prochain commit)

- [x] 🔴 **`.gitignore` : la ligne `data/` ignore aussi `src/data/`.**
  Conséquence : `src/data/fighterSprites.ts` et `src/data/screens.ts` ne seront jamais envoyés
  sur GitHub → le build Coolify cassera (imports introuvables).
  👉 Remplacer `data/` par `/data/` (seulement le dossier des comptes à la racine).
- [x] 🔴 **Les nouveaux assets ne sont pas suivis par git** : `public/assets/sprites/`,
  `public/assets/screens/`, `public/assets/stages/`, `public/assets/chars/linus.jpg`, `tux.jpg`,
  5 images `recup/`, `tools/bake_fighter_sprites.py`, `tools/prepare_screen_assets.py`.
  👉 `git add` ces fichiers dans le même commit que le code qui les utilise.
- [x] 🟠 **`tools/__pycache__/*.pyc` est commité** (avant l'ajout de la règle).
  👉 `git rm -r --cached tools/__pycache__`.
- [x] 🟠 **`tools/fighter_sheets_check.jpg`** (ancienne planche de vérif) reste dans le dépôt alors que
  le script qui la produisait est supprimé. 👉 la supprimer, garder seulement `fighter_sprites_check.jpg`
  (ou ne commiter aucune planche de vérif et l'ajouter au `.gitignore`).
- [ ] 🟡 **`dist/` traîne en local** avec d'anciens assets. Il est bien ignoré par git, mais
  `npm run clean` avant de tester un build évite de confondre.
- [x] 🟡 **README.md = modèle AI Studio** (bannière Google, lien ai.studio, `GEMINI_API_KEY`).
  👉 Réécrire : présentation du jeu, `npm install`, `npm run dev`, lien vers `docs/`.
- [x] 🟡 **`@google/genai` est installé mais jamais utilisé** (aucun import dans `src/` ni `server.ts`),
  `metadata.json` annonce une capacité Gemini, `.env.example` demande `GEMINI_API_KEY`.
  👉 Retirer la dépendance, la variable et la capacité (ou les garder seulement si une
  fonction IA est vraiment prévue).
- [x] 🟡 **`vite.config.ts`** copie `src/assets` dans `dist/` (reste d'AI Studio) alors que le dossier
  n'existe pas. Sans danger, mais à retirer pour la clarté.
- [x] 🟡 Fin de lignes : git prévient LF → CRLF sur chaque fichier. 👉 ajouter un `.gitattributes`
  (`* text=auto eol=lf`) pour que Windows et la Pop!_OS/Coolify aient les mêmes fichiers.

## 2. Serveur réseau (`server.ts`)

- [x] 🔴 **Pas de `app.set('trust proxy', 1)`.** Derrière Coolify (Traefik), `req.ip` = l'IP du proxy
  pour tout le monde → le limiteur « 25 tentatives / minute » est **partagé par tous les joueurs** :
  25 connexions dans la minute et plus personne ne peut se connecter.
- [x] 🔴 **`SESSION_SECRET` absent = secret aléatoire à chaque démarrage** → chaque redéploiement
  déconnecte tout le monde. Il manque aussi dans `.env.example`.
  👉 l'ajouter à `.env.example`, et en production refuser de démarrer s'il est absent.
- [x] 🟠 **`typingDurationMs` vient du client** et donne un bonus de vitesse → triche facile
  (envoyer `typingDurationMs: 1`). 👉 le serveur mesure lui-même : heure du 1er `battle:typing`
  non vide → heure du `battle:execute`.
- [ ] 🟠 **`battle:typing` n'a aucune limite de débit** et chaque frappe renvoie l'état complet à
  **tous** les connectés (même ceux qui ne regardent pas). 👉 limiter à ~20 messages/s par joueur,
  et n'envoyer `battle:*` qu'aux 2 combattants + spectateurs.
- [x] 🟠 **Taille des messages WebSocket non bornée** (défaut `ws` = 100 Mo).
  👉 `new WebSocketServer({ server, path: '/ws', maxPayload: 4096 })`.
- [x] 🟠 **Socket non authentifiée jamais fermée** : on peut ouvrir des connexions sans envoyer `auth`.
  👉 fermer si pas d'`auth` sous 5 s.
- [x] 🟠 **Pas de ping/pong (heartbeat)** : un joueur dont le Wi-Fi coupe reste « fantôme » dans le salon
  et peut bloquer une chaise. 👉 ping toutes les 15 s, coupure si pas de pong.
- [~] 🟠 **Déconnexion en plein combat = combat annulé immédiatement**, sans résultat.
  👉 délai de grâce (10 s) pour revenir ; sinon victoire par forfait à l'adversaire.
  Réglé pour les duels à la table v2 (D6) ; le duel réseau v1 annule toujours le combat.
- [x] 🟠 **Second onglet du même compte (v2)** : l'ancien siège restait occupé et le joueur pouvait
  apparaître dans deux salles. Réglé avec D6.
- [ ] 🟡 **Spectateur qui change de salle (v2)** : il reste compté et reçoit encore le combat ; seul son
  départ du jeu le retire (`table:watch` n'est pas encore envoyé par le client).
- [x] 🟠 **`saveUsersToDisk()` synchrone à chaque commande valide** (`commandsRun += 1`) : écriture du
  fichier complet plusieurs fois par seconde en combat. 👉 compter en mémoire et sauvegarder
  en fin de match (ou toutes les 30 s).
- [x] 🟠 **Égalité au chrono = victoire de P1** (`p1.hp >= p2.hp`). 👉 gérer `draw` (le type existe déjà).
- [ ] 🟡 Une seule table / un seul combat à la fois sur tout le serveur (`activeBattleRuntime` global).
  Normal pour la V1, à faire évoluer (voir `RESEAU.md` § Évolutions).
- [ ] 🟡 Les 3 messages `auth`, `lobby:*`, `battle:*` sont validés « à la main ». 👉 un petit schéma par
  message (zod ou fonctions de validation) dans un fichier partagé client/serveur.
- [x] 🟠 **`/api/health` annonçait 0 joueur et aucun match** pour tout le monde v2 : seul le salon v1 était compté.
- [ ] 🟠 **`https://kernel-kombat-ii.duckdns.org` (sans `www`) a un certificat invalide** (constaté le 24/12/2026).
  👉 ajouter ce domaine dans Coolify, ou ne diffuser que l'adresse en `www.`.
- [ ] 🟡 Le stage `windows_rack` (bonus) est exclu du réseau : c'est voulu ? le noter dans le code.
- [x] 🟡 Mot de passe minimum 4 caractères : passer à 8.
- [x] 🟡 La table `authAttempts` n'est jamais vidée (fuite mémoire lente). 👉 nettoyage toutes les minutes.
- [ ] 🟡 Le chat n'est gardé qu'en mémoire (perdu au redémarrage) — acceptable, à documenter.
- [ ] 🟡 Pas de numéro de version de protocole : un client ancien (cache navigateur) peut parler
  à un serveur neuf. 👉 `auth` envoie `protocol: 1`, le serveur répond `auth:error` si différent.

## 3. Client

- [x] 🟠 **Règles de combat écrites deux fois** : `BattleArena.tsx` (solo, 1 670 lignes) et
  `server.ts` (`handleBattleExecute`). Elles ont déjà divergé (le solo respecte `maxChain`, le
  serveur force 2 ; bouclier, surchauffe…). 👉 sortir les règles dans un module pur
  `src/engine/combatRules.ts` utilisé par les deux.
- [ ] 🟠 **Jeton de session gardé seulement en mémoire React** : un F5 = reconnexion obligatoire.
  👉 choix à faire : `sessionStorage` (simple) ou cookie `HttpOnly` (plus sûr).
- [ ] 🟠 **Le serveur sait que l'auth a échoué mais le client se reconnecte en boucle** toutes les 2 s
  si le jeton est expiré. 👉 sur `auth:error`, revenir à l'écran de connexion sans reconnecter.
- [ ] 🟠 **Salon : les joueurs sont dessinés en « tête + rectangle »** (portrait 28 px sur un bloc de
  couleur). Il manque de vrais sprites de marche (voir `SPRITES.md` § 7).
- [ ] 🟠 **Poses non couvertes par les sprites** : le moteur connaît 12 poses (`FighterPose`),
  les atlas n'en ont que 7. `advance`, `charge`, `whiff` et les 3 attaques par domaine retombent
  sur `idle`/`attack`. Le domaine `monitoring` n'a pas de pose du tout.
- [ ] 🟠 **Pas d'intro** : le jeu s'ouvre directement sur le choix SOLO / RÉSEAU. 👉 séquence d'intro complète (`SPRITES.md` § 2).
- [ ] 🟠 **Accents mal affichés dans les titres** : la police Press Start 2P n'a pas les lettres
  accentuées (« MODE RéSEAU », « ARèNE » sur l'écran de sélection). 👉 titres en capitales sans
  accent dans cette police, ou police de repli pour les accents.
- [ ] 🟠 **Aperçu du perso sur l'écran de sélection** : dessiné en blocs par le code (ancien rendu),
  pas avec les sprites. 👉 utiliser le sprite `idle` (ou le grand portrait de sélection).
- [x] 🟠 **Bannière « ROUND 1 — FIGHT! » affichée pendant toute la manche** (duels v2 et combats de
  route). Elle s'efface après 1,5 s de combat, à chaque manche ; celles de fin restent.
- [x] 🟠 **Barre et menu du monde par-dessus l'arène** : ils cachaient les jauges, le chrono et le
  terminal. L'arène couvre maintenant le monde, qui ne reçoit plus ni clic ni focus (`inert`).
- [ ] 🟠 **Combattants trop petits dans l'arène** (~70 px sur un écran de 900) : à revoir avec le
  passage aux cases de 128 px (`SPRITES.md` § 1).
- [ ] 🟡 **Décors avec du texte incrusté** (« SUDO FIST », « ROUND 1 » sur les bords) : refaire
  les fonds propres, sans interface dessinée dedans.
- [ ] 🟡 **Restes dans les sprites** : petit « 02 » à côté de Tux, texte de chargement à côté
  d'Explorer (étiquettes des planches d'origine mal effacées).
- [ ] 🟠 **Capacités des persos promises mais pas codées** : Défense, Vitesse et Spécial ne
  servent à rien dans le calcul ; « +10 % PV max » (Debian), « +15 % PV max » (Explorer),
  « surcharge de jauge » (BSOD), « +20 % pendant la frappe » (Ballmer) ne sont pas appliqués tels
  qu'annoncés (`GAMEPLAY.md` § 8). 👉 les coder dans `rules.ts` ou corriger les textes.
- [ ] 🟡 Les packs de commandes annoncent « 270+ » (Linux) et « 140+ » (Windows) : les listes en
  contiennent ~360 et ~110. 👉 afficher le vrai nombre, calculé.
- [~] 🟡 L'assist (F1) n'existe qu'en solo (moteur commun en place, assist à décider).
- [ ] 🟡 Le chargeur de sprites `initAttachedSpritesheets()` est appelé à chaque image dessinée
  (protégé par un drapeau, donc sans effet, mais à déplacer au démarrage).
- [ ] 🟡 `FighterProfile` déclare un `assistId` et des sprites d'assist, sans visuel dédié.

- [ ] 🟠 **Rack bonus libre impossible à finir** (relevé pendant J3) : le chrono affiche 99 s et repart à 99 s à
  chaque frappe, car `mirrorRules` recopie celui du moteur ; après 140 dégâts, le moteur croit le round fini
  et refuse les commandes alors qu'il reste des PV au rack. Le rack du mode Arcade n'est pas touché.
- [ ] 🟡 **La pause solo n'arrête pas vraiment le chrono** : l'affichage se fige, mais `rules.ts` compte le temps réel.
  Mesuré : 20 s de pause retirent 20 s au round dès la reprise.
- [ ] 🟡 **Le renfort F1 affiche -14 sans enlever de PV** hors rack : le coup n'est pas transmis à `rules.ts`.
- [ ] 🟡 **Le son réglé depuis le solo ne change pas tout de suite** : seul `App.tsx` configure le moteur audio.

## 4. Graphismes (qualité des sources)

- [ ] 🟠 **Les planches sources sont des JPG générés par IA** : fond bleu-gris à détourer, artefacts
  de compression, tailles et nombre de frames différents d'un perso à l'autre, mains/visages
  qui changent d'une frame à l'autre. Le script `bake_fighter_sprites.py` fait au mieux mais
  le résultat reste inégal (voir `tools/fighter_sprites_check.jpg`).
  👉 refaire les planches selon le cahier des charges de `SPRITES.md` (PNG transparent,
  grille fixe, même taille pour tous).
- [ ] 🔴 **Linus n'a pas le même look** sur l'écran titre (cheveux, lunettes, t-shirt vert) et sur
  sa planche de sprites (crâne rasé, survêtement noir). 👉 décider du look, faire une **fiche de
  référence par perso** avant tout nouveau sprite (`SPRITES.md` § 0 bis, `PROMPTS.md` § 2).
- [ ] 🟠 `title.jpg` et `lobby.jpg` ont **le texte et les boutons dessinés dans l'image** (non
  cliquables, non traduisibles, flous en grand). 👉 versions sans texte + boutons en HTML (`SPRITES.md` § 13).
- [ ] 🟠 Plusieurs persos réutilisent la même rangée pour 2 poses (`hit` = `shield`,
  `ko` = `victory` = dernière cellule) : redhat, debian, ballmer, clippy, bsod, explorer, cortana.
- [ ] 🟡 Portraits de sélection découpés dans **une seule image** (grille « SELECT YOUR FIGHTER »)
  avec des coordonnées en dur → à remplacer par 1 PNG par perso.

## 5. Ouverture au public (manques relevés le 15/12)

- [ ] 🔴 **Aucune modération** : pas de signalement, pas de muet, pas de bannissement, pas de filtre.
  👉 `MODERATION.md`, tâches I1 à I3.
- [x] 🟠 **Pas de récupération de compte ni de suppression** : un mot de passe oublié = compte perdu ;
  impossible de supprimer son compte. 👉 `DONNEES_PERSONNELLES.md`, tâches I4 à I6.
- [ ] 🟠 **Pas de fichier `LICENSE`** : le code est visible mais pas réutilisable légalement. 👉 décision dans `LICENCE.md`, tâche L1.
- [ ] 🟠 **Déplacements du salon lus avec `event.key`** : sur AZERTY, A va à gauche et W monte ;
  action sur `E` au lieu d'Espace/Entrée. 👉 `CONTROLES.md`, tâche K1.
- [ ] 🟡 **Rien de prévu sur téléphone** : le terminal est injouable au clavier tactile. 👉 `CONTROLES.md` § 3, tâche K2.
- [ ] 🟡 **Textes en dur dans les composants** (impossible à relire ou traduire d'un coup). 👉 tâche J1.

## 6. Juridique / publication (à garder en tête avant de rendre public)

- [ ] 🟠 Le jeu met en scène des **personnes réelles** (Linus Torvalds, Richard Stallman, Bill Gates,
  Steve Ballmer) et des **marques** (Red Hat, Debian, Arch, Windows, Clippy, Cortana, BSOD).
  En usage privé/formation, c'est de la parodie sans souci. Pour une diffusion publique :
  rendre les personnages clairement caricaturaux (noms détournés, ex. « Linuz », « Bill G8s »),
  pas de logos officiels, et une mention « parodie, non affiliée ».
