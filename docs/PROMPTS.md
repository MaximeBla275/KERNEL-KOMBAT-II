# KERNEL KOMBAT II — Prompts de génération d'images (prêts à copier)

> Pour générer les images avec une IA (Gemini, ChatGPT, Midjourney, Stable Diffusion…) **dans le
> style de la charte** (`CHARTE_GRAPHIQUE.md`). Prompts en anglais (les IA d'image le comprennent
> mieux), explications en français.

## 0. Méthode (à lire une fois)

1. **Toujours** coller le **bloc STYLE** (§ 1) au début, puis le prompt de l'élément.
2. **Toujours** joindre une **image de référence** quand elle existe : la fiche du perso
   (`public/assets/ref/<perso>_ref.png`) pour tout ce qui le montre ; `title.jpg` pour le site ;
   `lobby.jpg` pour le monde.
3. **Une animation par image** (une bande de 4 à 8 poses), pas une planche entière : les IA
   mélangent tout quand on demande 30 animations d'un coup.
4. Fond **magenta uni `#FF00FF`** : il s'enlève en un clic dans Aseprite (baguette magique).
5. **Les IA ne respectent jamais exactement une grille de pixels.** Après génération :
   réduire à la bonne taille (voisin le plus proche), recaler les pieds sur la ligne d'ancrage,
   nettoyer les pixels parasites, réduire la palette (32 couleurs). Compter ~15 min par bande.
6. Garder la **graine (seed)** et le prompt exact qui ont donné un bon résultat : les noter dans
   `public/assets/ref/prompts_log.md`.

---

## 1. Bloc STYLE (à coller en tête de chaque prompt)

```
STYLE: 16-bit arcade pixel art, crisp hard-edged pixels, no anti-aliasing, no blur, no smooth
gradients, 1-pixel dark outline, 3-4 tone cel shading, light from top-left, limited palette
(32 colors), vibrant neon accents. Retro fighting game look (early 90s arcade) mixed with
sysadmin / hacker humor. Affectionate cartoon caricature, not realistic.
Linux faction colors: green #22C55E, amber #F59E0B, warm wood. Windows faction colors:
blue #2563EB, cyan #38BDF8, red #DC2626, marble white.
```

### Bloc NÉGATIF (si l'outil accepte un « negative prompt »)

```
blurry, anti-aliased, smooth gradient, 3D render, photorealistic, painting, watercolor, vector
flat illustration, text, watermark, signature, logo copy, extra limbs, deformed hands,
inconsistent character, cropped feet, soft shadow, jpeg artifacts
```

### Fin de prompt pour les sprites (à coller à la fin)

```
Solid flat magenta background (#FF00FF), no floor, no shadow, no text, no labels, no frame
borders. Every frame same scale, feet on the same baseline, character facing right.
```

---

## 2. Fiches de référence (à faire EN PREMIER, une par perso)

```
[STYLE]
Character reference sheet (model sheet) for a 16-bit fighting game character: {NOM}.
{DESCRIPTION DU PERSO § 3}
Show on one sheet: front view, side view facing right, back view, full body, same scale,
plus 3 head close-ups: neutral, angry, victorious. Add a color palette strip of 16-24 swatches
at the bottom. Clean neutral grey background (#808080), no text.
```

Sortie : 1 image 2048 × 1024 → `public/assets/ref/<perso>_ref.png`. Valider avant de continuer.

---

## 3. Description fixe des 12 personnages (ne pas changer d'un prompt à l'autre)

| Perso | Description à coller dans `{DESCRIPTION}` |
|---|---|
| **linus** | `Linus, the grumpy kernel hacker: middle-aged man, short light-brown hair, rectangular glasses, green t-shirt with a small penguin print, blue jeans, sneakers. Annoyed frown. Special moves: fists burst into orange flames ("sudo fire fist"). Linux faction.` |
| **tux** | `Tux the Wizard: chubby black-and-white penguin with orange beak and feet, wearing a dark hooded wizard cloak with green runes, holding a staff topped with a glowing green crystal, golden rune circle magic. Linux faction.` |
| **stallman** | `Saint GNU: long dark messy hair and huge long beard, round face, wearing a brown monk robe, a glowing hard-disk halo above his head, holding a wooden staff with a small gnu-head ornament. Preacher pose. Linux faction.` |
| **redhat** | `Red Hat Agent: tall secret agent in a long red trench coat and a red fedora hat shading the eyes, black gloves, security badge, holds a short shadow blade. Cool and mysterious. Linux faction.` |
| **arch** | `Arch Shinobi: minimalist ninja in black outfit with blue (#1793D1) scarf and accents, mask covering the face, katana, very fast and agile pose. Linux faction.` |
| **debian** | `Debian Monk: bald serene monk in saffron-orange robes, prayer beads, a large red spiral symbol floating behind him, levitating in meditation. Linux faction.` |
| **ballmer** | `Ballmer the Developer Shouter: big bald energetic man, light-blue shirt with rolled sleeves, red tie, sweating, mouth wide open shouting, throws office chairs. Windows faction.` |
| **clippy** | `Clippy Mech: giant silver paperclip with big cartoon eyes and eyebrows, bending into blade-like legs, accompanied by a red stapler. Mischievous smile. Windows faction.` |
| **bsod** | `BSOD Entity: humanoid made of a glitching blue screen (#0078D7), white sad-face ":(" for a face, scrolling white error-code pixels on its body, edges breaking into blue pixel glitches. Windows faction.` |
| **explorer** | `Explorer Paladin: heavy knight in old-fashioned grey-blue plate armor, big round shield with a stylized lowercase "e" ring emblem, an hourglass hanging from the belt, slow and sturdy. Windows faction.` |
| **cortana** | `Cortana Hologram: slim female figure made of translucent cyan-blue hologram light, glowing ring halo around her, data particles, hovering slightly. Windows faction.` |
| **gates** (boss) | `Bill G8s, final boss: man with neat side-parted hair and big glasses, smug smile, inside a silver-and-blue powered exoskeleton suit with robotic arms, floppy disks orbiting around him, blue-screen energy shield. Bigger than other fighters. Windows faction boss.` |

---

## 4. Combat — animations (une bande par prompt)

```
[STYLE]
Sprite strip for a side-view 2D fighting game, character {NOM} (see reference image).
{DESCRIPTION}
Animation "{TAG}": {DESCRIPTION DE L'ANIMATION}. {N} frames in a single horizontal row,
evenly spaced, each frame in a 128x128 pixel cell, character about 84 pixels tall.
[FIN DE PROMPT SPRITES]
```

Descriptions d'animation à coller dans `{DESCRIPTION DE L'ANIMATION}` (liste complète dans `SPRITES.md` § 3-4) :

| Tag | N | Description (anglais) |
|---|---|---|
| `idle` | 6 | `fighting stance, subtle breathing loop, slight bounce` |
| `idle_low_hp` | 6 | `exhausted stance, bent forward, heavy breathing, one hand on knee` |
| `advance` | 8 | `walking forward in fighting stance, loop` |
| `retreat` | 8 | `walking backward cautiously, guard up, loop` |
| `typing_start` | 3 | `summons a floating glowing keyboard / terminal in front of them` |
| `typing` | 6 | `typing furiously on the floating keyboard, energy aura rising, loop` |
| `jab` | 4 | `quick straight punch, return to stance` |
| `jab_alt` | 4 | `quick hook punch from the other arm, return to stance` |
| `attack_network` | 7 | `throws a glowing cyan network packet / cable projectile` |
| `attack_system` | 7 | `heavy overhead strike with orange fiery energy` |
| `attack_text` | 7 | `slashing motion releasing purple blades made of letters` |
| `attack_monitoring` | 7 | `raises hand emitting a green radar pulse wave` |
| `attack_heavy` | 9 | `big wind-up then devastating signature strike, strong motion lines` |
| `cast_shield` | 5 | `crosses arms and raises a translucent energy shield` |
| `shield_hold` | 4 | `holding the shield, shield shimmering, loop` |
| `shield_break` | 5 | `shield shatters into shards, character staggers` |
| `hit_light` | 3 | `small flinch from a hit, head snaps back` |
| `hit_heavy` | 5 | `knocked back by a strong hit, sliding backwards` |
| `whiff` | 5 | `failed command: stumbles, a small puff of smoke and red error sparks` |
| `overheat` | 6 | `overheated: steam rising from head and hands, panting, loop` |
| `dizzy` | 6 | `dazed, wobbling, small stars circling the head, loop` |
| `ko_fall` | 7 | `knocked out, falls backwards to the ground with dust` |
| `ko_ground` | 2 | `lying on the ground knocked out, tiny breathing movement` |
| `get_up` | 6 | `gets up from the ground back to fighting stance` |
| `taunt` | 8 | `character-specific taunt (see unique moves), cocky gesture` |
| `time_over_lose` | 6 | `shoulders drop, disappointed head shake` |
| `defeat` | 6 | `falls to knees, defeated, head down` |
| `assist_in` | 5 | `jumps in from off-screen to help an ally` |
| `assist_action` | 6 | `quick support attack then pose` |
| `assist_out` | 4 | `leaps away off-screen` |

### 4.1 Animations uniques (entrée, super, victoire)

Utiliser la colonne de `SPRITES.md` § 4 (« Idées de mise en scène par perso ») comme description :

```
[STYLE]
Sprite strip, character {NOM} (see reference image). {DESCRIPTION}
Animation "{intro | super_startup | super_active | super_recover | victory | victory_alt}":
{texte de SPRITES.md § 4 traduit}. {N} frames in one horizontal row, 128x128 cells,
character about 84 pixels tall, dramatic arcade style.
[FIN DE PROMPT SPRITES]
```

Exemple complet (Linus, super) :
```
[STYLE]
Sprite strip, character Linus (see reference image). Linus, the grumpy kernel hacker: middle-aged
man, short light-brown hair, rectangular glasses, green t-shirt with a small penguin print, blue
jeans, sneakers. Annoyed frown.
Animation "super_active": "SUDO FIRE FIST" — his right fist ignites in orange flames, he dashes
forward and delivers a rising flaming uppercut that leaves a tall column of fire. 10 frames in one
horizontal row, 128x128 cells, character about 84 pixels tall, dramatic arcade style.
Solid flat magenta background (#FF00FF), no floor, no shadow, no text, no labels, no frame
borders. Every frame same scale, feet on the same baseline, character facing right.
```

---

## 5. Portraits

```
[STYLE]
Fighting game character portrait of {NOM} (see reference image). {DESCRIPTION}
{CADRAGE}. Expression: {EXPRESSION}. Background: {FOND}.
```

| Usage | `{CADRAGE}` | `{EXPRESSION}` | `{FOND}` | Taille finale |
|---|---|---|---|---|
| Sélection | `head and shoulders, centered, square` | `confident` | `dark navy #13233A with faint grid` | 64 × 64 |
| Sélection grand | `upper body, three-quarter view` | `confident, ready to fight` | `faction color glow (green for Linux, blue for Windows)` | 160 × 200 |
| HUD normal / touché / vie basse / K.O. | `head only, facing right` | `neutral` / `hurt, wincing` / `bruised, sweating` / `knocked out, eyes as X` | `transparent (magenta)` | 40 × 40 |
| VS | `upper body, dramatic angle, half screen` | `intense, battle cry` | `faction color energy burst` | 240 × 270 |
| Cut-in du super | `eyes and face only, wide horizontal crop` | `intense glowing eyes` | `speed lines in faction color` | 160 × 96 |
| Victoire | `upper body triumphant` | `victorious, smug` | `faction color confetti and light rays` | 240 × 270 |
| Défaite | `upper body` | `bruised, defeated, torn clothes` | `dark desaturated` | 240 × 270 |

---

## 6. Monde vu de dessus

### 6.1 Avatars (version chibi)

```
[STYLE] Top-down 3/4 view RPG style (16-32 bit JRPG look, original design).
Chibi overworld sprite of {NOM} (see reference image): big head, small body, about 32x48 pixels,
keep the same costume and colors. {DESCRIPTION}
Animation "{TAG}" facing {down | up | left | right}: {DESCRIPTION}. {N} frames in one row,
48x64 pixel cells.
[FIN DE PROMPT SPRITES]
```

| Tag | N | Description |
|---|---|---|
| `walk_*` | 6 | `walking cycle` |
| `run_*` | 6 | `running cycle, leaning forward` |
| `idle_*` | 4 | `standing idle, slight breathing` |
| `sit_left/right` | 2 | `sitting on a gaming chair at a desk, seen from the side` |
| `type_left/right` | 4 | `sitting and typing fast on a keyboard` |
| `cheer` | 6 | `jumping and clapping, excited spectator` |
| `emote_wave/rage/laugh/gg` | 6 | `waving hello` / `angry stomping, steam` / `laughing holding belly` / `thumbs up, proud` |
| `enter` | 6 | `stepping out of an elevator, looking around` |
| `win_pose` / `lose_pose` | 6 / 4 | `arms raised, celebrating` / `head on the desk, sad` |

### 6.2 Tilesets des salles

```
[STYLE] Top-down 3/4 view RPG tileset (16-32 bit JRPG look, original design), 32x32 pixel tiles
on a strict grid, seamless edges, no characters.
Room theme: {THÈME}. Include: {LISTE}.
Plain dark background between tiles, no text.
```

| Tileset | `{THÈME}` | `{LISTE}` |
|---|---|---|
| `base_interior` | `generic modern office building interior` | `floor tiles (carpet, ceramic, linoleum), walls with baseboards, wall corners, doors, windows, stairs` |
| `tech` | `IT department` | `server racks with LEDs, cable trays, desks, CRT and flat monitors, keyboards, printers, office chairs` |
| `linux_theme` | `cozy open-source hacker lab, warm wood floor, red brick walls, green neon` | `penguin posters, green banners, plants, coffee mugs, terminal screens showing green text, workbench with soldering tools` |
| `windows_theme` | `corporate open space, blue carpet, white marble, glass` | `cubicle partitions, leather sofas, potted plants, four-pane windows, wall screens with charts, water cooler` |
| `noc_theme` | `network operations center, dark room, glowing screens` | `wall of monitoring screens, network switch racks with cables, operator consoles, warning lights` |
| `arcade_theme` | `retro arcade room, patterned carpet, neon lights` | `arcade cabinets (3 designs, original), neon signs, prize counter, bean bags` |
| `cafeteria_theme` | `staff cafeteria` | `counter, espresso machine, vending machine, round tables, stools, sofas, fridge` |
| `trophies_theme` | `hall of fame` | `glass display cases, trophies, character statues on pedestals, red carpet, velvet ropes` |
| `combat_table` | `esports fighting table` | `long table 6x3 tiles with neon edge, two gaming PCs facing each other, two gaming chairs, status screen above the table` |

### 6.3 PNJ et objets

```
[STYLE] Top-down 3/4 view RPG sprite (original design), {SUJET}, {N} frames in one row,
{TAILLE} cells, {ANIMATION}.
[FIN DE PROMPT SPRITES]
```
Sujets : voir `SPRITES.md` § 7.2 et § 7.4 (guide d'accueil, agent d'entretien, barista robot, chat
mascotte, ascenseur, bornes, écrans de table…).

---

## 7. Décors de combat (vue de côté)

```
[STYLE] Side-view 2D fighting game stage background, 640x270, layer: {far background | middle |
floor | foreground}. Location: {LIEU}. {AMBIANCE}. Leave the central bottom area clear for two
fighters. No characters (except crowd layer), no text.
```

| Décor | `{LIEU}` | `{AMBIANCE}` |
|---|---|---|
| `redmond_cathedral` | `a cathedral-like corporate tower hall with blue stained-glass windows shaped like four-pane windows` | `cold blue light, marble, solemn` |
| `openspace` | `IT open space with desks and monitors` | `daylight through windows, busy office` |
| `datacenter` | `server room / NOC with rows of racks` | `dark, blinking LEDs, cyan and green glow` |
| `windows_rack` | `inside a giant 42U server rack` | `bonus stage, blue light, cables` |
| `salle_cisco` | `network room full of switches and patch panels` | `orange and cyan cable glow` |
| `toit_du_campus` | `rooftop of the campus at night, city skyline` | `storm, lightning, final boss mood` |

Foule : `crowd of cheering IT workers seen from behind, 8 different original characters, 4-frame cheering loop, 32x48 cells`.

---

## 8. Intro du jeu

| Scène | Prompt (après le bloc STYLE) |
|---|---|
| Panorama Linux | `Wide 480x270 pixel art panorama, left side of a war scene: a hill made of servers and cables at dusk under a green-tinted sky, six silhouettes of heroes standing on top (a penguin wizard, a ninja, a monk, a man in a fedora, a bearded preacher, a man in glasses), glowing green eyes, dramatic. Split into 3 layers: sky, hill, foreground.` |
| Panorama Windows | `Wide 480x270 pixel art panorama, right side of a war scene: a giant glass corporate tower under a blue night sky, six silhouettes (a big shouting man, a giant paperclip, a blue glitch entity, an armored knight, a hologram woman, a man in a mech suit), glowing blue eyes. Split into 3 layers.` |
| Face à face | `Split-screen diagonal composition 480x270: left half close-up of Linus (reference) angry with fire in his eyes, right half close-up of the boss in mech suit (reference) smug, a lightning bolt in the middle.` |
| Logo | `Pixel art game logo "KERNEL KOMBAT II", thick chunky pixel letters, "KERNEL" in chrome green gradient, "KOMBAT II" in chrome red-orange gradient, dark outline, sparkles, transparent background.` (générer, puis **redessiner proprement** : un logo doit être parfait) |
| Fond du titre | `480x270 pixel art night city made of server racks, neon grid floor in perspective, green flames on the left, blue flames on the right, empty center for the logo.` |
| Écran BIOS | (fait en code avec la police terminal — pas d'image) |

---

## 9. Site et interface (boutons, images)

### 9.1 Boutons (images 9-slice, le texte est ajouté par le site)

```
[STYLE] UI button skin for a retro arcade website, pixel art, {COULEUR} neon, rectangle with
45-degree cut corners, 2-pixel light border, outer neon glow, dark inner bevel, EMPTY (no text),
state: {ÉTAT}. Size 96x32 pixels, centered on flat magenta background (#FF00FF).
```

| Bouton | `{COULEUR}` |
|---|---|
| Principal (Créer un compte, Combattre, Rejouer) | `orange-red #F0532A with orange glow #FF8A4C` |
| Secondaire (Se connecter, Regarder) | `cyan #1FB6E8 with light cyan glow #7FE0FF` |
| Jouer / Valider | `terminal green #4ADE80, dark green fill` |
| Neutre (Annuler, Retour) | `steel blue-grey #3E5C7E, no glow` |
| Danger (Quitter, Abandonner) | `red #EF4444` |
| Étiquette INSERT COIN | `arcade yellow #FACC15 outline, dark fill, small coin icon on the left` |

`{ÉTAT}` : `normal` · `hover: brighter fill and wider glow` · `pressed: shifted 2 pixels down, smaller glow` · `disabled: desaturated grey, no glow`.

### 9.2 Éléments d'interface

```
[STYLE] Pixel art UI kit element for a retro arcade sysadmin game, dark navy #13233A panels,
steel #3E5C7E borders, neon accents, 45-degree cut corners: {ÉLÉMENT}. Flat magenta background, no text.
```

`{ÉLÉMENT}` à générer : `panel frame 48x48 for 9-slice` · `RPG dialog window frame with blue gradient` ·
`text input field 9-slice, with blinking cursor` · `checkbox checked/unchecked 16x16` · `toggle switch on/off` ·
`volume slider track and knob` · `tab active/inactive` · `tooltip frame with arrow` · `toast notification frame` ·
`scrollbar track and thumb` · `pixel hand pointer cursor 16x16` · `pixel arrow cursor 16x16` ·
`spinning floppy disk loading icon, 8 frames, 24x24` · `health bar frame for player 1 (left) and player 2 (right)` ·
`super meter frame` · `overheat gauge frame` · `round win pips empty/full/perfect` · `1-4 star power icons` ·
`domain icons: network, system, text, monitoring 16x16` · `OS icons: penguin-like, four-pane window-like, network switch 16x16` ·
`rank medals gold silver bronze 24x24` · `rank tier badges: Intern, Technician, Sysadmin, Root, Kernel 32x32` ·
`faction badges Linux green / Windows blue 32x32` · `icons 16x16: sound on/off, fullscreen, settings gear, quit, chat, emote, profile, trophy, swords (fight), eye (spectate)`.

### 9.3 Images du site

| Image | Taille | Prompt (après le bloc STYLE) |
|---|---|---|
| Logo complet | 640 × 200 | voir § 8 Logo |
| Logo compact (barre du haut) | 200 × 48 | `small horizontal logo: a penguin, "vs", a four-pane window icon, then "KERNEL KOMBAT II" in two lines, pixel art, transparent background` |
| Icône du site (favicon) | 16, 32, 48, 180, 192, 512 | `app icon: chunky pixel letters "KK" with a green half and a red half, a small lightning between, dark navy rounded square background` (dessiner le 16 × 16 et le 32 × 32 à la main) |
| Image de partage (réseaux sociaux) | 1200 × 630 | `banner: logo at top, Linux heroes on the left vs Windows heroes on the right clashing in the middle, neon grid background, text-free` |
| Bandeau d'accueil (hero) | 1600 × 900 | existe : `title.jpg` (à refaire sans texte intégré, le texte passe en HTML) |
| 3 cartes « atouts » | 400 × 200 | `12 unique fighters lined up` · `1v1 online vs ranked versus screen` · `terminal code exploding into a combo attack` |
| Cartes personnages (page Personnages) | 320 × 420 | `character card: full body {NOM} in fighting pose, faction-colored glowing background, empty name plate at the bottom` |
| En-têtes de pages | 1600 × 300 | `Le jeu`, `Personnages`, `Classement`, `Tournois`, `Arcade` : `wide banner of {THÈME}, empty left side for the title` |
| Fond de page (motif) | 64 × 64 répétable | `seamless dark navy #0B1420 tile with a thin #1E3450 grid line on two edges` |
| Fond connexion / inscription | 1600 × 900 | `a glowing terminal login screen floating in a dark server room, green and blue light` |
| Page 404 | 800 × 450 | `BSOD entity character confused next to a broken cable, blue screen style, ":( page not found" mood, no text` |
| Écran de maintenance | 800 × 450 | `Tux and Clippy repairing a server rack together with tools` |
| Avatars par défaut | 64 × 64 | = portraits de sélection |
