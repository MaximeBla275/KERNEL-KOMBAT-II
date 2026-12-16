# KERNEL KOMBAT II — Sons et musiques

> Le pendant sonore de `SPRITES.md`. Aujourd'hui tout le son est **synthétisé en direct** par
> `src/engine/soundEngine.ts` (Web Audio, bips façon console 16 bits) : 5 pistes de musique et
> 12 bruitages. Ce document liste **tout ce qu'il faut** pour le jeu complet.

## 1. Style

- Esprit **chiptune 16 bits / arcade** (pas d'orchestre réaliste) : synthés carrés et dents de scie,
  batteries électroniques, basses qui claquent.
- Camp **Linux** : sonorités plus chaudes, mélodies « libres », arpèges.
- Camp **Windows** : sons plus froids, « corporate », clins d'œil aux bruits de système (démarrage,
  erreur, ding).
- Le **clavier** est un instrument : chaque touche tapée a son petit clic, la validation a son impact.
- Pas de son copié d'un jeu, d'un film ou d'un système d'exploitation existant : on **évoque**
  (un « ding » d'erreur original, pas celui de Windows).

## 2. Format

| Règle | Valeur |
|---|---|
| Musiques | OGG Vorbis 128 kb/s + MP3 de secours, en boucle sans coupure (point de boucle noté) |
| Bruitages | OGG mono, 44,1 kHz, normalisés à −3 dB crête |
| Volume relatif | musiques ~−16 LUFS, bruitages un peu plus forts que la musique |
| Dossier | `public/assets/audio/music/<nom>.ogg`, `public/assets/audio/sfx/<nom>.ogg` |
| Repli | si un fichier manque, le jeu garde le son synthétisé actuel |

Outils possibles : BeepBox / JummBox (chiptune dans le navigateur, gratuit), LMMS, Furnace Tracker ;
sfxr / jsfxr pour les bruitages rétro ; Audacity pour couper et normaliser.

## 3. Musiques

| Piste | Où | Ambiance | Durée de boucle | Existe ? |
|---|---|---|---|---|
| `intro` | séquence d'intro (non bouclée) | démarrage BIOS → tension → explosion sur le logo | 35 s | ❌ |
| `title` | écran titre + mode démo | thème principal, héroïque | 1 min 30 | ❌ |
| `select` | sélection des persos | nerveux, attente | 45 s | ✅ synthé |
| `vs` | écran VS (non bouclée) | roulement + coup de gong | 4 s | ❌ |
| `battle` | combat | énergique | 2 min | ✅ synthé |
| `turbo_battle` | combat en pack Turbo Cisco | plus rapide | 2 min | ✅ synthé |
| `boss` | combat contre Bill Gates | menaçant, orgue numérique | 2 min | ✅ synthé |
| `final_round` | dernier round décisif (1-1) | même thème que le décor, accéléré | 1 min | ❌ |
| `victory` / `defeat` (non bouclées) | fin de match | fanfare / thème triste court | 6 s / 5 s | 🟠 fanfare synthé |
| `arcade_ending` | fin du mode Arcade | thème épique apaisé | 1 min 30 | ❌ |
| `credits` | crédits | thème principal en version douce | 2 min | ❌ |
| **Monde : une piste par salle** | | | | |
| `hall` | hall d'accueil | accueillant, « hall d'entreprise » chiptune | 1 min 30 | ❌ |
| `linux_lab` | salle Linux | chaleureux, bricolage, arpèges | 1 min 30 | ❌ |
| `redmond_office` | open space | lisse, corporate, un brin ironique | 1 min 30 | ❌ |
| `corridor` | couloir | discret, pas de mélodie forte | 1 min | ❌ |
| `noc` | salle réseau / Cisco | tendu, pulsations, bips de supervision | 1 min 30 | ❌ |
| `arcade` | salle d'arcade | joyeux, rapide | 1 min 30 | ❌ |
| `cafeteria` | cafétéria | lo-fi détendu | 2 min | ❌ |
| `trophies` | salle des trophées | solennel | 1 min | ❌ |

Total : **19 pistes** (4 existent en synthé, à réenregistrer proprement).

## 4. Bruitages

### 4.1 Combat

| Son | Quand | Existe ? |
|---|---|---|
| `key_click` (3 variantes au hasard) | chaque touche tapée | ✅ `keyClick` |
| `token_jab` | mot valide → petit coup | ✅ `liveTokenJab` |
| `exec` | touche Entrée | ❌ |
| `attack_network` / `attack_system` / `attack_text` / `attack_monitoring` | lancement selon le domaine | 🟠 un seul `attackLaunch` |
| `hit_light` / `hit_medium` / `hit_heavy` / `hit_4stars` | impact selon les étoiles | 🟠 un seul `hitImpact` |
| `syntax_error` | commande refusée | ✅ `syntaxError` |
| `overheat` | surchauffe (alarme + vapeur) | ✅ `overheatAlarm` |
| `shield_up` / `shield_hit` / `shield_break` | bouclier | ❌ |
| `heal` | soin (monitoring) | ❌ |
| `super_ready` | jauge pleine | ❌ |
| `super_cutin` | apparition du bandeau de super | ❌ |
| `super_<perso>` ×12 | le super coup de chaque perso (flammes, éclairs, rugissement, trombones…) | ❌ |
| `assist_call` | renfort | ✅ `assistCall` |
| `bsod_crash` | super de BSOD | ✅ `bsodCrash` |
| `ko` | K.O. | ✅ `koBoom` |
| `body_fall` | chute au sol | ❌ |
| `timer_tick` | chrono sous 10 s | ❌ |
| `round_start` | début de round | ✅ `roundStart` |

### 4.2 Voix d'annonce (arcade)

Voix grave et enthousiaste, style annonceur de jeu de combat (à enregistrer ou synthétiser,
**voix originale**) : `round_1`, `round_2`, `final_round`, `fight`, `ko`, `double_ko`, `time_over`,
`perfect`, `you_win`, `you_lose`, `draw`, `new_challenger`, plus **le nom de chaque perso** (12)
pour l'écran de sélection et le VS. **Total : 25 voix.**

### 4.3 Cris des personnages

Pour chacun des 12 : `attack` (2 variantes), `hurt` (2), `ko`, `victory`, `super`, `intro`.
Courts (< 1 s), en « charabia » ou onomatopées pour rester dans la caricature.
**Total : 12 × 8 = 96 sons.**

### 4.4 Monde

| Son | Quand |
|---|---|
| `step_carpet` / `step_tile` / `step_wood` (4 variantes chacun) | pas selon le sol |
| `door_open` | changement de salle |
| `elevator_ding` + `elevator_doors` | arrivée dans le hall |
| `sit_down` / `stand_up` | siège |
| `countdown_beep` ×3 + `countdown_go` | 3-2-1 à la table |
| `chat_pop` | message de chat reçu |
| `emote_<nom>` ×4 | émotes |
| `npc_talk` (bips de texte RPG) | dialogue de PNJ |
| `arcade_insert_coin` | borne d'arcade |
| `crowd_cheer` (atténué selon la distance) | coup 4★ ou K.O. à une table voisine |

### 4.5 Ambiances (boucles, volume bas, localisées)

`server_hum` (salles techniques), `fans`, `coffee_machine`, `office_murmur`, `arcade_noise`,
`rain_window` (fenêtres du hall par temps de pluie).

### 4.6 Interface

`menu_move`, `menu_select` (✅ existent), `menu_back`, `menu_error`, `toggle`, `slider_tick`,
`notification`, `login_ok`, `login_fail`, `level_up` (changement de rang).

## 5. Récapitulatif

| Bloc | Nombre |
|---|---|
| Musiques | 19 |
| Bruitages combat | ~40 (dont 12 supers) |
| Voix d'annonce | 25 |
| Cris des persos | 96 |
| Monde + ambiances + interface | ~45 |
| **Total** | **≈ 225 sons** |

Ordre conseillé : bruitages de combat (le jeu « sonne » tout de suite) → voix d'annonce →
musiques titre/combat → monde → cris des persos.

## Pistes MP3 du 16/12 (branche `tache/musiques-volume-16dec`)

4 musiques livrées par GAMMA, servies dans `public/assets/audio/` (empreintes SHA-256 dans `tools/audio_16dec_sources.json` ; les variantes « (1) » sont des ré-encodages, non importées) :

| Fichier servi | Piste (`MP3_TRACKS` dans `src/engine/soundEngine.ts`) | Écran |
|---|---|---|
| `cyberpunk_pulse.mp3` | `select` | accueil / menus / lobby v1 |
| `warm_retro_pads.mp3` | `lounge` | salon en ligne (monde v2) |
| `arcade_assault.mp3` | `battle`, `turbo_battle` | combat |
| `boss_theme_drop.mp3` | `boss` | boss |

Lecture via `HTMLAudioElement` (boucle, volume = `musicVolume`), repli sur le séquenceur synth 16-bit si la piste est absente. Son coupé (`?mute=1` ou toggle) -> `src` vidée, aucun téléchargement. Volume musique/SFX réglable par sliders dans RÉGLAGES (accueil + salon + solo), persisté dans `kk2.settings.v1`. SW : les MP3 passent en cache runtime sous `/assets/` (public), le shell précaché est inchangé. Tests : `tests/audioTracks.test.ts`. Recette navigateur 5/5 PASS + salon (warm_retro_pads chargé, bouton RÉGLAGES présent).

### Variantes A/B (16/12, même branche)
Chaque morceau existe en version A (`*.mp3`) et B (`*_b.mp3`, les « (1) » de GAMMA). Réglage « Version des pistes MP3 » dans RÉGLAGES : **A**, **B**, ou **alternée** (défaut : change de version à chaque morceau). Persisté dans `kk2.settings.v1` (`musicVariant`).
