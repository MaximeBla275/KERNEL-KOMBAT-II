# KERNEL KOMBAT II — Liste complète des sprites (version « sans économie »)

> Objectif : un jeu qui a de la gueule du premier écran au dernier. **Une vraie intro**,
> une **entrée en scène unique pour chaque combattant**, un **super coup unique** par perso,
> et des sprites propres partout (combat, salon, interface).
> Toutes les planches sont faites selon les mêmes règles (§ 1) pour être lues automatiquement.
> Style : `CHARTE_GRAPHIQUE.md` · Prompts prêts à copier : `PROMPTS.md`.

Sommaire :
0. Ce qui existe · 0 bis. **Fiches de référence** · 1. Règles de dessin · 2. **Intro du jeu** · 3. Combattants (animations communes)
· 4. Combattants (uniques : entrée, super, victoire) · 5. Effets · 6. Portraits · 7. Monde vu de dessus
· 8. Décors de combat · 9. Interface · 10. Écrans · 11. Récapitulatif et ordre de fabrication · 13. **Site web (boutons, images)**
· 12. Branchement dans le code

---

## 0. Ce qui existe aujourd'hui

| Élément | Où | État |
|---|---|---|
| 12 planches de combat | `public/assets/chars/*.jpg` | JPG générés par IA, grilles différentes, fond à détourer |
| 12 atlas découpés | `public/assets/sprites/*.png` | 96 px, 7 poses, qualité inégale, poses doublées |
| Portraits | 1 image (grille SELECT) découpée en dur | à remplacer |
| 4 décors, 6 écrans | `public/assets/stages`, `screens` | images fixes, à animer |
| Intro du jeu | — | **n'existe pas** (on arrive direct sur le choix SOLO / RÉSEAU) |
| Salon, effets, HUD | dessinés en code | aucun sprite |

**Tout ce qui suit est à fabriquer.** Les images actuelles servent de référence de style.

## 0 bis. Fiches de référence (AVANT tout sprite)

Problème constaté : un même perso change de tête d'une image à l'autre (Linus a les cheveux, des
lunettes et un t-shirt vert sur l'écran titre, mais un crâne rasé et un survêtement noir sur sa
planche). Une IA d'image invente à chaque fois si on ne lui donne pas de modèle.

| Élément | Contenu | Nombre |
|---|---|---|
| Fiche de référence combat | face, profil droit, dos, 3 expressions, palette | 12 |
| Fiche de référence monde (chibi) | face, dos, gauche, droite, palette identique | 12 |
| Fiches PNJ | idem, version chibi | 7 |
| Planche « charte » | couleurs, polices, exemple de bouton, de panneau, de tuile | 1 |

Fichiers : `public/assets/ref/`. Prompt : `PROMPTS.md` § 2. **Rien d'autre n'est dessiné tant que
la fiche du perso n'est pas validée.**

## 1. Règles de dessin (pour toutes les planches)

| Règle | Combat | Salon |
|---|---|---|
| Format | PNG transparent, jamais JPG | idem |
| Case | **128 × 128 px** | **48 × 64 px** |
| Taille du perso | 80-88 px debout (boss Gates 100 px) | 40-48 px (style chibi, grosse tête) |
| Ancrage | pieds à **y = 120**, centre du corps **x = 64** | pieds à y = 60, centre x = 24 |
| Sens | regarde **à droite** (le jeu fait le miroir) | 4 directions dessinées |
| Grille | 1 rangée = 1 animation, cases collées, aucune marge, aucun texte | idem |
| Palette | 32 couleurs max par perso, contour sombre 1 px, pas d'anti-aliasing | idem |
| Lumière | en haut à gauche, identique partout | idem |
| Vitesse | 10 images/s pour les coups, 6-8 pour les boucles (noter la durée de chaque frame dans Aseprite) | 8 images/s |
| Logiciel | Aseprite (export PNG + JSON avec tags) ; LibreSprite/Piskel possibles | idem |

Passer de 96 à 128 px laisse la place aux bras tendus, armes, capes et au boss sans couper l'image
(une ligne à changer dans le moteur : `SPRITE_FRAME`).

Nommage : `public/assets/<dossier>/<perso>_<élément>.png` + `.json`.
Persos : `linus`, `tux`, `stallman`, `redhat`, `arch`, `debian`, `ballmer`, `clippy`, `bsod`,
`explorer`, `cortana`, `gates`.

---

## 2. Intro du jeu (« entrée digne de ce nom »)

Séquence complète au lancement, **passable avec n'importe quelle touche**. Dessinée en
480 × 270 (16:9, agrandie ×2, ×3, ×4 sans flou). Durée totale ~35 s.

### 2.1 Déroulé

| # | Scène | Durée | Ce qu'on voit | Son |
|---|---|---|---|---|
| 1 | **POST / BIOS** | 3 s | écran noir, texte vert qui défile : `KERNEL KOMBAT BIOS v2.0`, test mémoire `640K OK`, détection « 2 FIGHTERS FOUND », logo BIOS pixel en haut à droite | bips du POST |
| 2 | **Menu de démarrage** façon GRUB | 3 s | 2 lignes « Linux » / « Windows » ; le curseur hésite, clignote, puis `ERROR: BOTH SELECTED` en rouge | bip clavier, glitch |
| 3 | **Chargement du noyau** | 3 s | barre de progression, lignes `[ OK ] Started fight.service`, la dernière passe en `[FAIL]` → écran qui se fend | montée de basse |
| 4 | **Les deux camps** | 6 s | panoramique : à gauche le camp Linux (6 silhouettes sur une colline de serveurs, ciel vert), à droite le camp Windows (6 silhouettes devant une tour de verre, ciel bleu) ; les yeux s'allument un par un | tambours |
| 5 | **Face à face** | 4 s | gros plan Linus vs Bill Gates, écran coupé en diagonale, éclair au milieu | éclair |
| 6 | **Le logo** | 4 s | « KERNEL » tombe d'en haut, « KOMBAT » arrive de côté, le « II » s'écrase et fait trembler l'écran, flash blanc, sous-titre « THE OPEN SOURCE WAR » qui se tape lettre par lettre | impact + cri |
| 7 | **Écran titre animé** | boucle | logo qui brille, flammes vertes à gauche / bleues à droite, terminal sous le logo qui tape `sudo ./fight`, « PRESS START » clignotant, crédits en bas | musique titre |
| 8 | **Mode démo** (après 30 s sans touche) | boucle | défilé des 12 persos (portrait + nom + phrase) puis un combat bot contre bot de 30 s, puis retour au titre | musique |

### 2.2 Sprites de l'intro

| Élément | Taille | Frames | Détail |
|---|---|---|---|
| Logo BIOS | 48 × 48 | 4 | puce qui clignote |
| Police terminal (vert, ambre, blanc) | 8 × 8 par caractère | 96 caractères × 3 couleurs | pour BIOS, GRUB, chargement |
| Curseur | 8 × 8 | 2 | clignote |
| Barre de progression | 9-slice + remplissage | 2 | |
| Écran fendu / glitch | 480 × 270 | 6 | transition scène 3 → 4 |
| Panorama camp Linux | 480 × 270, **3 couches** (ciel, colline de serveurs, avant-plan) | 1 + éléments animés | |
| Panorama camp Windows | 480 × 270, 3 couches (ciel, tour de verre, avant-plan) | 1 + éléments animés | |
| Silhouettes des 12 persos | 64 × 96 | 12 × 2 (éteint / yeux allumés) | |
| Gros plan Linus | 240 × 270 | 3 (calme, regard, cri) | moitié gauche |
| Gros plan Gates | 240 × 270 | 3 (calme, regard, sourire) | moitié droite |
| Éclair central | 64 × 270 | 6 | |
| Lettres du logo « KERNEL », « KOMBAT », « II » | 3 grandes pièces | 1 chacune + 4 frames de reflet | assemblées en code |
| Sous-titre « THE OPEN SOURCE WAR » | 1 pièce | 1 | |
| Flash / onde de choc | 480 × 270 | 5 | |
| Flammes du titre (vertes, bleues) | 64 × 96 | 8 chacune | boucle |
| Fond du titre | 480 × 270, 3 couches | 1 | ciel, ville de racks, sol |
| « PRESS START » / « INSERT COIN » | 1 pièce chacun | 2 (allumé / éteint) | |
| Panneaux du défilé des persos | 480 × 270 | 12 | portrait + fond à la couleur du perso |

**Total intro : ~150 frames + 3 panoramas en couches + police.**

---

## 3. Combattants — animations communes (pour CHACUN des 12)

Chaque perso a toutes ces animations, dessinées pour lui (pas de corps partagé).

| # | Tag | Utilisée quand | Frames | Boucle |
|---|---|---|---|---|
| 1 | `idle` | attente | 6 | oui |
| 2 | `idle_low_hp` | vie < 25 % (essoufflé, penché) | 6 | oui |
| 3 | `advance` | avance | 8 | oui |
| 4 | `retreat` | recule | 8 | oui |
| 5 | `typing_start` | commence à taper (sort un clavier / un terminal) | 3 | non |
| 6 | `typing` | pendant la saisie, aura qui monte | 6 | oui |
| 7 | `jab` | chaque mot valide tapé (coup rapide) | 4 | non |
| 8 | `jab_alt` | 2ᵉ jab (alterné pour ne pas répéter) | 4 | non |
| 9 | `attack_network` | commande réseau | 7 | non |
| 10 | `attack_system` | commande système | 7 | non |
| 11 | `attack_text` | commande texte | 7 | non |
| 12 | `attack_monitoring` | commande monitoring | 7 | non |
| 13 | `attack_heavy` | commande 4 étoiles (pose plus longue, gros élan) | 9 | non |
| 14 | `cast_shield` | lance un bouclier | 5 | non |
| 15 | `shield_hold` | bouclier actif (garde) | 4 | oui |
| 16 | `shield_break` | dernière charge détruite | 5 | non |
| 17 | `hit_light` | prend un petit coup | 3 | non |
| 18 | `hit_heavy` | prend un gros coup, recule | 5 | non |
| 19 | `whiff` | commande invalide (« SYNTAX ERR ») | 5 | non |
| 20 | `overheat` | surchauffe : fumée, clavier qui fume | 6 | oui |
| 21 | `dizzy` | sonné après un super encaissé | 6 | oui |
| 22 | `ko_fall` | K.O. : chute | 7 | non |
| 23 | `ko_ground` | au sol | 2 | oui |
| 24 | `get_up` | se relève entre deux rounds | 6 | non |
| 25 | `taunt` | provocation (touche dédiée, ou entre rounds) | 8 | non |
| 26 | `time_over_lose` | perd au chrono (épaules basses) | 6 | non |
| 27 | `defeat` | fin de match perdue (à genoux) | 6 | tenir la dernière |
| 28 | `assist_in` | arrive en renfort chez l'autre joueur | 5 | non |
| 29 | `assist_action` | action de renfort | 6 | non |
| 30 | `assist_out` | repart | 4 | non |

**Par perso : 30 animations, 177 frames. Pour 12 persos : 2 124 frames.**

## 4. Combattants — animations UNIQUES (entrée, super, victoire)

Trois animations par perso qui ne se ressemblent pas d'un perso à l'autre :

| Tag | Frames (indicatif) |
|---|---|
| `intro` — entrée en scène avant ROUND 1 | 16-20 |
| `super_startup` + `super_active` + `super_recover` — super coup (nom du coup dans le jeu) | 6 + 10 + 6 |
| `victory` — pose de victoire (boucle finale) | 12 |
| `victory_alt` — 2ᵉ victoire au hasard | 10 |

### Idées de mise en scène par perso

| Perso | Entrée (`intro`) | Super (nom en jeu) | Victoire |
|---|---|---|---|
| **linus** | arrive en tapant furieusement sur un portable, le referme d'un coup sec | **SUDO FIRE FIST!** : le poing prend feu, uppercut + colonne de flammes `root` | croise les bras, « NAK » s'affiche dans une bulle |
| **tux** | sort d'un portail de glace en glissant sur le ventre | **RUNIC CPU BEAM!** : cercle runique doré au sol, rayon tiré par le bâton | lève le bâton, flocons qui tombent |
| **stallman** | descend du ciel avec l'auréole (disque dur), la robe flotte | **GPL LIGHTNING!** : lève le bâton GNU, éclairs en cascade sur l'adversaire | sermon : parchemin « GNU/Linux » qui se déroule |
| **redhat** | le chapeau rouge tombe, il apparaît dessous | **DNF SHADOW STRIKE!** : disparaît dans l'ombre, 3 coups de lame, réapparaît derrière | ajuste son chapeau, badge « ENFORCING » |
| **arch** | tombe du plafond en position ninja, pancarte « btw » | **PACMAN -SYU SLASH!** : traversée éclair avec traînée de Pac-Man jaunes | rengaine son sabre, texte « I use Arch, btw » |
| **debian** | en lévitation, méditation, la spirale rouge tourne derrière | **APT ZEN SPIRAL!** : la spirale grandit et aspire l'adversaire | méditation, se soigne (petits « +HP ») |
| **ballmer** | court depuis le bord de l'écran en criant, en sueur | **DEVELOPERS ROAR!** : saute, rugit, onde de choc sonore avec lettres « DEVELOPERS » | danse de la chaise, sueur qui gicle |
| **clippy** | sort d'une page de document qui se déchire, yeux qui clignent |

### Stallman — GNU Prophet (branche `tache/H2H3-stallman`)
- Sources (recup 2026-12-15, fond violet) : `Sprites chibi GNU en pixel art 6×6-11` (stallman_world : 4 directions + 2 rangées assis), `Planche de sprites 16-bit du prophète GNU-5` (stall_b : idle/hit), `Spritesheet du mage GNU en action-2` (stall_c : attaques/runes/shout), `Mage GNU en spritesheet pixel art-4` (stall_d : bouclier disque/impact/KO), `Fiche modèle du sage GNU-1` + `Planche de sprites chibi de Stallman-14` + `Avatar GNU chibi` + `Douze portraits GNU Prophet` (comparaison). `chars/stallman.jpg` + `sprites/stallman.png` = secours.
- Intégré : `stallman_atlas` 128 px (7 poses) + `stallman_world` (4 directions + assise fixe par côté). Vérifié clair/sombre.
- Rien de manquant côté poses pour Stallman.

### Linus — Kernel Rage (branche `tache/H2H3-linus`)
- Sources (recup 2026-12-15, fond violet, identifiées par nom/empreinte) : `Planche_arcade_6×6_d’un_combattant_rageur-7` (linus_a), `Planche_de_sprites_chibi_24_poses_pixel_art-12` (linus_c, 4 directions), `Planche_sprite_chibi_de_Linus,_24_poses-9` (linus_d, assis/victoire), `Planche_de_sprites_Linus,_six_attaques_rétro-3` (linus_e), `Planche_modèle_de_Kernel_Rage-1` (référence), `Linus,_spritesheet_d’arcade_16_bits-5`, `Planche_du_combattant_rétro_au_clavier_flottant-2` (comparaison). Portrait `chars/linus.jpg` + ancien `sprites/linus.png` = secours uniquement.
- Intégré : atlas arène 128 px `linus_atlas` + monde `linus_world` (4 directions réelles + assise fixe par côté). Vérifié sur fond clair et sombre.
- Dessin restant : aucune pose manquante bloquante pour Linus (repli utilisé : assis = pose accroupie chibi).

### Clippy (pilote H2/H3, branche `tache/H2H3-clippy`)
- Sources : planche 6×6 `2026-12-15_exec-f147229d…` (= `clippy_anim`), planche 24 poses `2026-12-15_exec-933a7bd6…` (grille irrégulière, non découpée), portrait `chars/clippy.jpg`.
- Intégré : atlas arène 128 px `clippy_atlas` (idle r0, jab/attack r2-r3, shield r4c0-c1, hit r4c4, ko r4c2-c3, victory r4c5) + monde `clippy_world` (4 directions = r0, assis = r4c2/r4c3).
- **Fait (planches violettes du 15/12)** : vraies poses 4 directions salon (clippy_b r0-r3) et assise fixe par côté (clippy_d r3c3/r3c4, enroulé). - **Dessin encore souhaité** : pose assise « sur chaise » dédiée par côté (le repli actuel = trombone enroulé au sol). Planche 24 poses `exec-933a7bd6` à redécouper proprement (garde bras croisés r3c0, pointé avec étincelle r2c2, recul r4, victoire poings levés) si on veut les réutiliser en arène.
 **PAPERCLIP SHRED!** : se déplie en mécha à lames, tourbillon de trombones | bulle « Il semble que vous ayez gagné ! » |
| **bsod** | l'écran entier devient bleu, il se « recompose » pixel par pixel | **CRITICAL CRASH!** : l'arène devient écran bleu, code d'erreur géant qui écrase | smiley `:(` devient `:)` |
| **explorer** | apparaît en chargement lent : sablier, barre bloquée à 99 % | **HOURGLASS STUN!** : sablier géant qui fige l'adversaire, puis coup de bouclier « e » | brandit le bouclier, popup « Page chargée » |
| **cortana** | hologramme qui se matérialise depuis un anneau de lumière | **TELEMETRY LASER!** : drones de données qui scannent puis tirent un rayon plasma | anneau qui pulse, « Analyse terminée » |
| **gates** (boss) | descend dans un exosquelette depuis une fenêtre géante, disquettes en orbite | **BSOD SHIELD & FLOPPY!** : bouclier écran bleu + pluie de disquettes 3,5" | trône de disquettes, « 640 Ko… » |

**Par perso : ~74 frames uniques. Pour 12 persos : ~890 frames.**

**Personnages en plus** (même cahier des charges que les 12) :

| Perso | Où | Animations |
|---|---|---|
| **Le Mannequin** (crash-test en t-shirt « HELLO WORLD ») | tutoriel, mode Entraînement | `idle` 4, `hit_light` 3, `hit_heavy` 5, `ko_fall` 7, `get_up` 6 = 25 frames |
| **Linus « Kernel Panic »** (boss des joueurs Windows) | Arcade | variante de Linus : plus grand, en flammes ; `intro` 20, `idle` 6, `attack_heavy` 9, `super_*` 22, `phase2_transform` 14, `defeat_boss` 16 = ~90 frames + portraits VS / HUD |

Le boss Gates a en plus :
| Tag | Frames | Rôle |
|---|---|---|
| `phase2_transform` | 14 | à 50 % de vie, l'exosquelette se déploie (bras robotiques) |
| `idle_phase2`, `attack_phase2` | 6 + 9 | variantes phase 2 |
| `defeat_boss` | 16 | explosion de l'exosquelette, fin du mode Arcade |

---

## 5. Effets (VFX)

### 5.1 Communs
| Effet | Case | Frames |
|---|---|---|
| Projectile réseau (paquet / câble RJ45) | 32 × 32 | 6 vol + 6 impact |
| Projectile système (boule de feu / processus) | 32 × 32 | 6 + 6 |
| Projectile texte (lames de caractères) | 32 × 32 | 6 + 6 |
| Projectile monitoring (onde radar) | 48 × 48 | 6 + 6 |
| Paquet Cisco (commandes Cisco) | 32 × 32 | 6 + 6 |
| Étincelle de jab | 24 × 24 | 4 |
| Impact petit / moyen / gros | 32 / 48 / 64 | 4 / 5 / 6 |
| Impact 4 étoiles (gerbe + éclats) | 96 × 96 | 8 |
| Bouclier actif (bulle) | 96 × 96 | 6 boucle |
| Bouclier qui se brise | 96 × 96 | 7 |
| Fumée de surchauffe | 32 × 32 | 6 boucle |
| Étoiles de « dizzy » | 32 × 16 | 6 boucle |
| Poussière (chute, atterrissage, course) | 48 × 24 | 5 |
| Aura de saisie (4 couleurs = 4 domaines) | 96 × 128 | 6 boucle × 4 |
| Flash plein écran super | 480 × 270 | 4 |
| Fond de super (cut-in : bandeau + portrait) | 480 × 96 | 6 |
| Message « SYNTAX ERR » qui éclate | 64 × 24 | 5 |
| Chiffres de dégâts stylés 0-9 + « + », « CRIT » | 12 × 16 | 12 |

### 5.2 Effets propres à chaque super (§ 4)
Une planche d'effets par perso (flammes de Linus, rayon de Tux, éclairs de Stallman, ombres de
Red Hat, Pac-Man d'Arch, spirale de Debian, onde de Ballmer, trombones de Clippy, écran bleu de
BSOD, sablier d'Explorer, drones de Cortana, disquettes de Gates) : **~20 frames chacune, 240 au total.**

## 6. Portraits

| Usage | Taille | Variantes par perso | Total (×12) |
|---|---|---|---|
| Grille de sélection | 64 × 64 | normal, survolé, choisi (flash), grisé (verrouillé) | 48 |
| Sélection — grand à côté de la grille | 160 × 200 | 1 + 4 frames d'animation (respiration, clin d'œil) | 60 |
| HUD barre de vie | 40 × 40 | normal, touché, vie basse, K.O. | 48 |
| Écran VS | 240 × 270 (moitié d'écran) | 1 + 3 frames (entrée qui glisse) | 48 |
| Cut-in du super | 160 × 96 (regard intense) | 1 | 12 |
| Écran victoire | 240 × 270 | 1 | 12 |
| Écran défaite (vu par le perdant) | 240 × 270 | 1 (amoché) | 12 |
| Fiche personnage (salon) | 96 × 96 | 1 | 12 |
| Avatar du chat | 16 × 16 | 1 | 12 |

**Total : 264 portraits.**

## 7. Monde vu de dessus (salles RPG 16/32 bits)

Style : RPG japonais 16/32 bits vu de dessus (¾ de face), persos « chibi » grosse tête, couleurs
franches, contour sombre. **Graphismes 100 % originaux.** Tuiles 32 × 32 (voir `CARTES.md`).
Le monde est affiché agrandi ×2 ou ×3 sans flou.

### 7.1 Les 12 persos en version monde (chacun dessiné, pas de corps commun)

Case 48 × 64, perso visible ~32 × 48 (1 tuile de large, 1,5 de haut).

| Tag | Frames |
|---|---|
| `walk_down`, `walk_up`, `walk_left`, `walk_right` | 6 chacune = 24 |
| `run_down`, `run_up`, `run_left`, `run_right` | 6 chacune = 24 |
| `idle_down`, `idle_up`, `idle_left`, `idle_right` | 4 chacune = 16 |
| `sit_left`, `sit_right` (assis à la table) | 1 pose fixe par orientation = 2 |
| `cheer` (spectateur qui applaudit) | 6 |
| `emote_wave`, `emote_rage`, `emote_laugh`, `emote_gg` | 6 chacune = 24 |
| `enter` (sort de l'ascenseur / arrive par une porte) | 6 |

Pour le pilote Tux, partir des planches du mage violet déjà disponibles et compléter les poses assises seulement si nécessaire. Livrer le personnage seul, sur fond transparent, sans chaise ni table intégrées. Aligner le point d’appui sur l’assise côté gauche et côté droit. Pas de boucle, de pose de frappe au clavier, de victoire ou de défaite animée sur le siège, ni de transition dessinée assis/debout.

**Par perso : 102 frames. Pour 12 : 1 224 frames.** La couleur du joueur reste visible par un
élément recoloré en code (écharpe, badge) + l'étiquette de pseudo.

### 7.2 PNJ (personnages non joueurs)

| PNJ | Salle | Frames |
|---|---|---|
| Guide d'accueil (stagiaire au badge, original) | hall | idle 4 dir. × 4 + parle 4 = 20 |
| Agent d'entretien qui passe la serpillière (se promène) | couloir | walk 4 dir. × 6 + idle 4 = 28 |
| Barista robot | cafétéria | idle 6 + sert 6 = 12 |
| 2 collègues qui donnent des astuces | cafétéria | idle 4 + parle 4 = 8 chacun |
| Technicien NOC qui surveille ses écrans | noc | idle 6 + tape 4 = 10 |
| Gardien de la salle des trophées | trophies | idle 4 + parle 4 = 8 |
| Chat du serveur (mascotte qui dort sur une baie) | linux_lab | dort 4 + s'étire 6 = 10 |

### 7.3 Tilesets des salles

Un tileset par thème (liste détaillée dans `CARTES.md` § 5) : `base_interior`, `tech`, `linux_theme`,
`windows_theme`, `noc_theme`, `arcade_theme`, `cafeteria_theme`, `trophies_theme`, `combat_table`.
Compter **~80 à 150 tuiles par tileset** (dont tuiles animées : LED, écrans, néons, vapeur).
**Total : ~900 tuiles.**

### 7.4 Objets interactifs et interface du monde

| Élément | Taille | Frames |
|---|---|---|
| Table de combat | 192 × 96 (6 × 3 tuiles) | 1 + néons 4 frames |
| PC de combat ×2 par table | 48 × 48 | éteint, attente (clignote 2), combat (code qui défile 4), victoire/défaite (2) |
| Siège gamer | 32 × 48 | libre / occupé / pivote (4) |
| Écran au-dessus de la table | 96 × 48 | LIBRE, EN ATTENTE, 3-2-1, combat (mini barres de vie), K.O., gagnant |
| Mur d'écrans « combats en cours » (hall) | 192 × 96 | 4 frames + zones de texte |
| Tableau des scores (trophées) | 128 × 96 | 1 |
| Borne d'arcade (3 modèles) | 48 × 96 | 4 frames d'écran chacune |
| Ascenseur du hall | 64 × 96 | portes qui s'ouvrent (6) |
| Portes entre salles | 32 × 64 | ouverture (4) |
| Effet de fondu entre salles | — | en code |
| Bulle de chat, étiquette de pseudo | 9-slice | 1 chacune |
| Bulles d'émotes (cœur, colère, rire, « GG », « ⚔ », « ... ») | 24 × 24 | 4 frames chacune |
| Marqueur « c'est toi » | 16 × 16 | 4 |
| Indicateur « Action possible » (touche Espace qui rebondit) | 16 × 16 | 4 |
| Ombre au sol | 32 × 12 | 1 |
| Fenêtres de dialogue / menu style RPG | 9-slice 48 × 48 | cadre + curseur main (2) |
| Carte du campus (menu) | 320 × 240 | 1 + marqueur « vous êtes ici » |

**Total objets + interface du monde : ~180 frames.**

## 8. Décors de combat

Pour chacun des 4 décors (`redmond_cathedral`, `openspace`, `datacenter`, `windows_rack`) :

| Couche | Taille | Animation |
|---|---|---|
| Fond lointain | 640 × 270 (plus large pour le défilement) | lent |
| Plan moyen | 640 × 270 | moyen |
| Sol | 640 × 64 | — |
| Avant-plan (passe devant les persos) | 640 × 270 | rapide |
| Foule / figurants | 32 × 48 | 4 frames × 8 figurants, réaction « coup 4 étoiles » 4 frames |
| Éléments animés | variable | LED, écrans, vitraux, ventilateurs : 4-8 frames chacun |
| Variante « finale » (round 3 / dernière vie) | fond lointain recoloré | ambiance plus sombre |

Plus **2 nouveaux décors** pour le mode Arcade : `salle_cisco` (baies réseau, câbles qui
clignotent) et `toit_du_campus` (boss final, nuit, orage). **Total : 6 décors.**

## 9. Interface (HUD et menus)

| Élément | Détail | Frames |
|---|---|---|
| Barre de vie P1 / P2 | cadre, remplissage, partie « dégâts récents » | 3 × 2 |
| Jauge super | cadre + remplissage + « MAX » qui brille | 6 |
| Jauge surchauffe | cadre + remplissage + clignotement | 4 |
| Charges de bouclier | 0 à 3 icônes | 2 |
| Pastilles de rounds gagnés | vide, plein, plein « perfect » | 3 |
| Chrono | chiffres 0-9 arcade, rouge sous 10 s | 20 |
| Bannières | ROUND 1, ROUND 2, FINAL ROUND, FIGHT!, K.O., DOUBLE K.O., TIME OVER, PERFECT, YOU WIN, YOU LOSE, DRAW, NEW RECORD | 12 × 4 frames d'apparition |
| Compteur de combo « x HITS » | chiffres + texte | 12 |
| Étoiles de puissance 1-4 | + flash | 4 × 2 |
| Icônes domaines | network, system, text, monitoring | 4 |
| Icônes OS | linux, windows, cisco | 3 |
| Fenêtre terminal du joueur | 9-slice, barre de titre colorable, curseur | 3 |
| Mise en couleur des tokens | fond de pastille par type (bin, flag, pipe…) | 9 |
| Menus | bouton normal / survol / appui, case à cocher, curseur de volume, onglets, cadre de fenêtre | ~15 |
| Curseur de sélection P1 / P2 | cadre animé | 4 × 2 |
| Icône chargement | disquette qui tourne | 8 |
| Logo réduit (coin d'écran) | | 1 |

**Total HUD/menus : ~220 frames.**

## 10. Écrans

| Écran | Existe ? | À faire |
|---|---|---|
| Intro + titre | non | voir § 2 |
| Choix du mode SOLO / ARCADE / ENTRAÎNEMENT / RÉSEAU | non | fond + 4 panneaux illustrés |
| Sélection | oui (fixe) | fond animé en couches |
| Choix du décor | non | vignettes 120 × 68 des 6 décors |
| VS | oui (fixe) | fond animé + éclair central (6 fr.) |
| Chargement | non | 1 fond + astuce de commande au hasard |
| Victoire / défaite | oui (fixes) | fonds animés |
| Fin du mode Arcade (1 par perso) | non | 12 illustrations 480 × 270 |
| Game Over / Continue ? 10..0 | non | fond + compte à rebours |
| Écran de connexion / inscription | non (formulaire simple) | fond + cadre |
| Crédits | non | défilement avec les persos en marche |

## 11. Récapitulatif

### Règle de renouvellement des graphismes

Les planches à fond violet réalisées pour KERNEL KOMBAT II sont la source de référence pour tous les lots graphiques : personnages (combat et salon), portraits, effets, PNJ, salles, arènes et interface. Traiter les remplacements par personnage ou famille de visuels, pas par échange global de fichiers. Si aucun équivalent violet ne couvre le même usage, conserver le visuel en place et noter précisément le dessin manquant. Ne pas supprimer les anciens visuels de secours avant la validation des remplaçants.

- Récupérer et dédupliquer les nouvelles planches avant de découper. Conserver les originaux intacts dans le stock de sources ; ranger les nouveaux imports hors de `public/` (par exemple `assets-src/planches-violettes/AAAA-MM-JJ/`). Dans le suivi du lot, noter le fichier source, son empreinte, le visuel remplacé et les éléments manquants.
- Sur les sprites et les éléments isolés, détourer uniquement l'aplat violet de fond : préserver le violet du sujet, ses contours et les effets voulus. Vérifier le résultat sur fond clair et sombre. Ne pas détourer automatiquement les décors ou écrans pleins où le violet fait partie du dessin.
- Servir uniquement les exports utilisés par le jeu, avec leur atlas et manifeste quand il y en a. Vérifier ancrage, sens, animation et passage en jeu avant chaque remplacement. Dans le salon, l'assise reste fixe : une image par côté, chaise séparée.
- Ne pas modifier le gameplay, la branche `deploy/coolify` ou la production dans un lot graphique.


| Bloc | Frames / images |
|---|---|
| Intro du jeu (§ 2) | ~150 + 3 panoramas + police |
| Combattants, animations communes (§ 3) | 2 124 |
| Combattants, animations uniques (§ 4) + boss | ~890 + 45 |
| Effets communs + effets de super (§ 5) | ~150 + 240 |
| Portraits (§ 6) | 264 |
| Monde : 12 avatars + PNJ + tuiles + objets (§ 7) | 1 224 + ~100 + ~900 + ~180 |
| Décors de combat (§ 8) | 6 décors en couches + ~150 frames d'animation |
| Interface (§ 9) | ~220 |
| Écrans (§ 10) | ~30 illustrations |
| Fiches de référence (§ 0 bis) | 32 |
| Site web (§ 13) | ~150 |
| **Total** | **≈ 7 000 frames + ~900 tuiles + ~180 images (site et fiches)** |

### Ordre de fabrication

Même sans économiser, il faut un ordre pour que le jeu soit beau à chaque étape :

| Vague | Contenu | Pourquoi d'abord |
|---|---|---|
| 0 | **Fiches de référence** des 12 persos + planche charte | sans elles, chaque image invente un autre perso |
| 1 | **Intro + écran titre** (§ 2) | c'est la première impression |
| 2 | **Linus et Gates complets** (§ 3 + § 4 + portraits) | duo du bot, sert de modèle pour les 10 autres |
| 3 | HUD + bannières (§ 9) | le combat paraît fini |
| 4 | Les 10 autres combattants, animations communes | tout le roster jouable proprement |
| 5 | Entrées, supers et victoires uniques des 10 autres + effets de super | le spectacle |
| 6 | Monde : avatars, PNJ, tilesets des 7 salles, objets (§ 7) | le multijoueur devient vivant |
| 7 | Décors en couches + 2 nouveaux décors | profondeur |
| 8 | Écrans de fin Arcade, crédits, Game Over | la finition |
| en parallèle | Site web : logo, boutons, icônes, images (§ 13) | dès la vague 1 pour le logo et les boutons |

Conseil : faire **Linus en entier** d'abord, le tester en jeu, corriger les règles de dessin si
besoin, **puis seulement** lancer les autres. Une erreur d'ancrage découverte au 12ᵉ perso coûte cher.

## 13. Site web : boutons, images, icônes

Le site (accueil, personnages, classement, tournois, arcade, connexion, profil) suit la charte.
Les boutons sont des **images 9-slice sans texte** : le texte reste du HTML (traduisible, net à
toutes les tailles). Prompts : `PROMPTS.md` § 9.

### 13.1 Boutons (chacun en 4 états : normal, survol, appuyé, désactivé)

| Bouton | Usage | Images |
|---|---|---|
| Principal orange | Créer un compte, Combattre, Rejouer | 4 |
| Secondaire cyan | Se connecter, Regarder | 4 |
| Vert terminal | Jouer, Valider, Prêt | 4 |
| Neutre acier | Annuler, Retour | 4 |
| Danger rouge | Quitter, Abandonner | 4 |
| Grand bouton d'accueil (avec sous-titre) orange + cyan | les 2 gros boutons de l'accueil | 8 |
| Étiquettes : INSERT COIN, ARCADE EDITION, BETA, RANKED, ONLINE, 1v1 | badges | 6 |
| Liens de menu (barre du haut) | normal / actif (souligné néon) | 2 |
| Boutons-icônes ronds 32 × 32 | son, plein écran, options, chat, émote, profil, quitter | 7 × 4 = 28 |

### 13.2 Éléments d'interface

| Élément | Images |
|---|---|
| Panneau 9-slice, fenêtre RPG 9-slice, fenêtre modale | 3 |
| Champ de saisie (normal, focus, erreur) | 3 |
| Case à cocher, interrupteur, curseur de volume, onglets, info-bulle, notification, barre de défilement | ~14 |
| Curseurs souris (flèche, main, attente) | 3 |
| Icône de chargement (disquette qui tourne) | 8 frames |
| Médailles or/argent/bronze, 5 badges de rang (Stagiaire → Kernel), 2 badges de camp | 10 |
| Icônes 16 × 16 (son, plein écran, réglages, quitter, chat, émote, profil, trophée, épées, œil, cadenas, étoile, pièce) | 13 |

### 13.3 Images

| Image | Taille | Nombre |
|---|---|---|
| Logo complet + logo compact | 640 × 200, 200 × 48 | 2 |
| Icônes du site (favicon, appli mobile) | 16, 32, 48, 180, 192, 512 | 6 |
| Image de partage réseaux sociaux | 1200 × 630 | 1 |
| Bandeau d'accueil **sans texte intégré** (le texte de `title.jpg` actuel est dans l'image) | 1600 × 900 | 1 |
| Cartes « atouts » de l'accueil | 400 × 200 | 3 |
| Cartes des personnages (page Personnages) | 320 × 420 | 12 |
| En-têtes de pages (Le jeu, Personnages, Classement, Tournois, Arcade) | 1600 × 300 | 5 |
| Fond motif grille répétable | 64 × 64 | 1 |
| Fond connexion / inscription | 1600 × 900 | 1 |
| Page 404, page maintenance | 800 × 450 | 2 |

**Total site : ~150 images.**

## 12. Branchement dans le code

Pour le mobilier de profil du Root Café, voir [le gabarit et les orientations](DESSINS-RESTANTS-MONDE.md#root-café--planche-des-murs-gauche-et-droit) et [l’index des cases](../assets-src/planches-violettes/2026-12-19/root-cafe/INDEX.json). Les sources RGBA suivent le gabarit du mobilier du salon, avec une ancre bas-centre à (128,236) et un point de fixation distinct pour les accessoires suspendus.

1. Export Aseprite : PNG + JSON (tags = noms de la colonne « Tag »).
2. Remplacer `tools/bake_fighter_sprites.py` par un script qui lit les JSON d'Aseprite et génère
   `src/data/fighterSprites.ts` (fin du détourage et de la détection de grille).
3. `spriteSheetLoader.ts` : `SPRITE_FRAME` 96 → 128, `SheetAnimKey` étendu à tous les tags,
   durée de frame lue dans le JSON.
4. `pixelArtRenderer.ts` (vers la ligne 795) : correspondance « état du combat → tag »
   (vie basse → `idle_low_hp`, surchauffe → `overheat`, domaine de la commande → `attack_<domaine>`,
   4 étoiles → `attack_heavy`, super → `super_*`, etc.).
5. Nouveau composant `IntroSequence.tsx` affiché avant `ModeSelect` dans `App.tsx`
   (passable par une touche, mémorisée « déjà vue » pour ne pas la rejouer à chaque fois).
6. Si un tag manque pour un perso, retomber sur `idle` / `attack` → on peut livrer perso par perso.

### Avatars de salon des joueurs (16/12, branche `tache/avatars-joueurs-salon`)
Catalogue `src/shared/playerAvatars.ts` : `chibi` (défaut, `avatar_chibi`), `nino`, `sana`, `mika`, `enzo`, `yann_loic`, `arcade` (joueur d'arcade générique). Feuilles monde `player_<id>` 6×7 @256×352 (down/up/left/right 6f, sit_left/sit_right 1f, arcade_left/right 6f) + portraits `player_<id>_portrait` (4×2 @384×512, tag `portrait`). Sources : `assets-src/planches-violettes/2026-12-16/joueurs/` (voir `tools/joueurs_16dec_sources.json`). Générateur : `tools/make_player_avatars_16dec.py`.
