# KERNEL KOMBAT II — Contrôles, claviers et appareils

> Le jeu se joue **au clavier** : il faut que ça marche aussi bien sur un clavier français
> (AZERTY) que sur un clavier anglais (QWERTY), et décider de ce qu'on fait sur téléphone.

## 1. Le problème des claviers

Le navigateur donne deux informations pour chaque touche :

| Info | Exemple : touche en haut à gauche des lettres | Usage |
|---|---|---|
| `event.code` | toujours `KeyQ` (la **position** physique, version QWERTY) | **se déplacer** : la position compte, pas la lettre |
| `event.key` | `a` sur AZERTY, `q` sur QWERTY (la **lettre** produite) | **taper des commandes et du texte** |

**Règle du jeu :**
- **Déplacements et raccourcis** → `event.code` (positions physiques). Ainsi « les 4 touches en
  croix sous la main gauche » marchent partout : ZQSD sur AZERTY = WASD sur QWERTY = mêmes codes
  `KeyW` `KeyA` `KeyS` `KeyD`.
- **Terminal et chat** → on laisse le champ de saisie recevoir le texte normalement (`event.key` /
  événement `input`), avec les accents et les touches mortes.

⚠ **Aujourd'hui** (`RpgLobby.tsx`) le salon lit `event.key` et accepte à la fois WASD et ZQSD.
Résultat sur AZERTY : `A` (en haut à gauche) déplace vers la gauche, `W` (en bas à gauche) vers le
haut. Ça marche, mais c'est déroutant, et la touche d'action est `E` alors que la vision prévoit
Espace / Entrée. À corriger (tâche K1).

## 2. Les touches

### 2.1 Dans le monde

| Action | Touches | Remarque |
|---|---|---|
| Se déplacer | **ZQSD** (AZERTY) / **WASD** (QWERTY) **et** flèches | même position physique |
| Courir | Maj (gauche) maintenue | |
| Action (s'asseoir, parler, regarder, borne) | **Espace** ou **Entrée** | `E` aussi accepté |
| Se lever | Action, ou Échap quand on est assis | |
| Ouvrir le chat | **T** ou **Entrée** (si rien d'interactif devant soi) | Entrée envoie, Échap ferme |
| Émotes | **1** à **4** (rangée du haut) | sur AZERTY, `&`, `é`, `"`, `'` sans Maj : on lit `event.code` (`Digit1`…) donc ça marche |
| Menu (profil, options, carte, quitter) | **Échap** | |
| Carte du campus | **M** (position physique `Semicolon` sur AZERTY → on lit `event.key === 'm'` pour celle-ci, c'est une lettre « mnémotechnique ») | exception assumée |
| Se déplacer à la souris | clic sur le sol | chemin simple |

Les touches sont **réaffectables** dans Options → Contrôles (enregistré sur le compte).

### 2.2 En combat

| Action | Touches |
|---|---|
| Taper la commande | tout le clavier (le terminal a le focus en permanence) |
| Lancer l'attaque | **Entrée** |
| Rappeler la commande précédente | **Flèche haut** / **bas** (historique) |
| Effacer la ligne | **Échap** (1 fois) ; Échap 2 fois rapidement = menu pause (solo) |
| Appeler l'assist (solo) | **F1** |
| Passer au joueur 2 (2 joueurs sur le même clavier, solo) | **Tab** |
| Complétion | **non** : pas de touche Tab pour compléter, il faut savoir taper sa commande |

### 2.3 Les caractères difficiles sur AZERTY

Rappel affiché dans le tutoriel, les astuces et un encart « Aide clavier » (touche **F2**) :

| Caractère | Sert à | AZERTY (France) | QWERTY |
|---|---|---|---|
| `\|` pipe | enchaîner | **AltGr + 6** | Maj + `\` |
| `>` / `<` | redirections | touche `<` à gauche du W (+ Maj pour `>`) | Maj + `.` / Maj + `,` |
| `&` | `&&` | touche `1` sans Maj | Maj + 7 |
| `~` tilde | dossier perso | **AltGr + 2** puis **Espace** (touche morte) | Maj + `` ` `` |
| `/` | chemins | Maj + `:` | `/` |
| `\` | chemins Windows | **AltGr + 8** | `\` |
| `-` | options | touche `6` sans Maj | `-` |
| `$` | variables | touche `$` | Maj + 4 |
| `{` `}` | blocs PowerShell / awk | **AltGr + 4** / **AltGr + =** | Maj + `[` / `]` |
| `[` `]` | | **AltGr + 5** / **AltGr + °** | `[` `]` |
| `"` | texte | touche `3` sans Maj | Maj + `'` |
| `'` | texte | touche `4` sans Maj | `'` |
| `#` | Cisco (invite) | **AltGr + 3** | Maj + 3 |
| `@` | | **AltGr + 0** | Maj + 2 |

Règles techniques pour que tout passe :
- ne **jamais** bloquer AltGr (sous Windows, AltGr = Ctrl + Alt : ne pas intercepter `Ctrl+Alt+…`) ;
- gérer les **touches mortes** (`~`, `^`, `` ` ``) : utiliser l'événement `input` du champ, pas `keydown`,
  pour récupérer le texte ;
- le bonus de vitesse ne doit **pas** pénaliser AZERTY : il se calcule sur le nombre de caractères
  produits, pas sur le nombre de touches pressées (déjà le cas).

## 3. Téléphones et tablettes

### 3.1 Le constat
Un jeu où l'on **tape des commandes en temps réel** ne se joue pas bien au clavier tactile : clavier
qui cache la moitié de l'écran, symboles `|` `>` `-` cachés dans des sous-menus, correcteur
automatique qui transforme `ls` en « les ».

### 3.2 Décision proposée

| Appareil | Ce qu'on peut faire |
|---|---|
| **Ordinateur** (clavier physique) | tout |
| **Tablette ou téléphone avec un clavier Bluetooth/USB branché** | tout (détecté à la première frappe physique) |
| **Téléphone / tablette sans clavier** | ✅ se connecter, se promener dans le monde (joystick tactile), discuter, **regarder les combats**, consulter profil et classement · ❌ s'asseoir à une table de combat (message : « Les combats se jouent au clavier. Branche un clavier ou viens sur ordinateur ! ») |

Le site (accueil, personnages, classement) est **responsive** : lisible sur téléphone.

### 3.3 Version tactile du monde (pour les spectateurs mobiles)
- Joystick virtuel en bas à gauche, bouton Action en bas à droite, bouton chat en haut.
- Champ de chat avec `autocorrect="off" autocapitalize="off" spellcheck="false"` (aussi sur le
  terminal, pour les tablettes avec clavier).
- Écran de combat en mode spectateur adapté au format portrait (arène en haut, terminaux des deux
  joueurs en dessous, en lecture seule).

### 3.4 Idée pour plus tard (pas dans la V1)
Un mode « **Quiz tactile** » : au lieu de taper, on construit sa commande en touchant des blocs
(`nmap` `-sV` `10.0.0.1` `|` `grep`), avec un plafond de dégâts plus bas. À n'envisager que si
beaucoup de joueurs sont sur mobile.

## 4. Accessibilité

| Besoin | Réponse |
|---|---|
| Daltonisme | les domaines ont aussi une **icône** (pas seulement une couleur) ; option « couleurs contrastées » |
| Lecture difficile | taille du texte du terminal et du chat réglable (100 / 125 / 150 %) |
| Sensibilité aux flashs | option « réduire les flashs et tremblements » (super, K.O., intro) |
| Vitesse | en solo, réglage de la vitesse du jeu (déjà là : ×1 / ×1,25 / ×1,5) + option « chrono infini » |
| Son | sous-titres des voix d'annonce (« ROUND 1 », « K.O. ») toujours affichés à l'écran |

## 5. Tâches correspondantes

Voir `TACHES.md`, bloc K (K1 à K3).
