# KERNEL KOMBAT II — Format du monde étendu « Parc » (16/12)

> Extension de `docs/CARTES.md` (format Tiled existant, inchangé) au **monde extérieur** :
> un **parc** avec au centre un **bâtiment central** qui contient le **salon** et l'**arène de combat**,
> flanqué d'un côté du **temple Linux**, de l'autre du **temple Windows**, chacun avec sa **cathédrale**.
> Ce document définit **le format des images** à produire pour réaliser tout ça, et le pipeline
> d'import (GAMMA → dépôt → jeu). Aucun code de gameplay n'est modifié ici.

## 1. Plan du monde (salles = fichiers `.tmj`, une salle = un `roomId`)

```
                          ┌────────────────────┐
                          │  cathedrale_linux  │  (temple Linux, aile N)
                          └─────────┬──────────┘
                                    │
┌──────────────┐   ┌───────────────┴───────────────┐   ┌──────────────┐
│ temple_linux │◄──┤                               │──►│temple_windows│
│  (extérieur) │   │              park           │   │  (extérieur) │
└──────┬───────┘   │   ┌─────────────────────┐   │   └──────┬───────┘
       │           │   │   central_hall      │   │           │
       │           │   │   (bâtiment central │   │           │
       └──────────►│    = SALON, entrée)    │◄──┘           │
                   │   └──────────┬──────────┘   │◄────────────┘
                   │   ┌──────────┴──────────┐   │
                   │   │       arena         │   │  (arène de combat
                   │   │  (salle intérieure  │   │   dans le bâtiment)
                   │   │   du bâtiment)      │   │
                   │   └─────────────────────┘   │
                   └───────────────────────────┘
                          │
                   ┌──────┴──────────┐
                   │ cathedrale_windows│
                   └─────────────────┘

Anciennes salles conservées et toujours accessibles depuis le hall existant :
hall, linux_lab, redmond_office, corridor, noc, arcade, cafeteria, trophies.
```

| `roomId` (nouveau) | `zone` | Taille indicative | Contenu | Portes vers |
|---|---|---|---|---|
| `park` | `outdoor` | 60 × 40 tuiles | pelouse, allées, arbres, bancs, fontaine, clôture ; **entrées des 3 bâtiments** | `central_hall`, `temple_linux`, `temple_windows` |
| `central_hall` | `building` | 40 × 26 | **salon** : spawn `default`, tables de duel, borne arcade, PNJ, board | `park`, `arena` |
| `arena` | `building` | 36 × 24 | **arène de combat** : estrade, gradins, néons, 2 sièges de boss (`arena:1`, kind `ranked`) | `central_hall` |
| `temple_linux` | `temple` | 30 × 22 | autel pingouin, néons verts, bibliothèque terminal | `park`, `cathedrale_linux` |
| `temple_windows` | `temple` | 30 × 22 | autel fenêtres, moquette bleue, licences | `park`, `cathedrale_windows` |
| `cathedrale_linux` | `cathedral` | 34 × 24 | nef gothique, vitraux Tux, orgue `sudo` | `temple_linux` |
| `cathedrale_windows` | `cathedrale` | 34 × 24 | nef gothique, vitraux fenêtres, orgue BSOD | `temple_windows` |

Règles de nommage : `roomId` en snake_case, fichier `public/assets/maps/<roomId>.tmj`,
propriétés de carte obligatoires : `roomId`, `displayName`, `music` (clé de piste MP3,
`MP3_TRACKS` dans `src/engine/soundEngine.ts`), plus **`zone`** (`outdoor`/`building`/`temple`/`cathedral`).

## 2. Format des images de sol/murs (tilesets)

Identique au format existant (CARTES.md § 1 et § 5), précisé pour le parc :

- **Tuile = 32 × 32 px**, PNG **opaque** (pas de transparence pour les sols/murs).
- Tileset = `public/assets/maps/tilesets/<theme>.png` + `<theme>.tsj` externe
  (`columns`, `tilecount`, `tilewidth/height = 32`, `image` relatif).
- Tuile bloquante = propriété booléenne **`collides = true`** dans le `.tsj`
  (préféré au calque `collision` pour les nouvelles salles ; les deux acceptés par le serveur).
- **Bordures extérieures du parc** : tuiles `cloture`/`haie` avec `collides=true`.
- Tuiles animées (eau de la fontaine, néons, vitraux, LED) : animation Tiled sur la tuile
  (le client la lit), ou tuile `decor` animée via manifeste de sprites.

| Tileset à dessiner (planche source GAMMA) | Contenu (32 px) |
|---|---|
| `park` | herbe (2 variantes), allée pavée, terre, eau fontaine (animée), bord d'eau, arbre (tronc + houppier en 2×2), banc, réverbère, clôture, portail d'entrée |
| `central_building` | façade pierre/brique, porte d'entrée, paillasson, sol salon (moquette/parquet), estrade arène (3 niveaux), gradins, barrière, néons, tapis rouge |
| `temple_linux` / `temple_windows` | sols temple, colonnes, autel, vitraux, tapis, icônes du camp |
| `cathedrale_linux` / `cathedrale_windows` | nef gothique : dalles, piliers, arcs, vitraux animés, orgue, cierges |

Générateur : `python tools/make_tileset.py <planche_source.png> <theme> [--cols N] [--rows M]
[--collides id,id,…]` → écrit `<theme>.png` (grille 32 px, fond magenta keyé si présent),
`<theme>.tsj`, et `docs/images/tileset-<theme>-strip.png` (planche étiquetée id/nom).

## 3. Format des props et décors (multi-tuiles)

- PNG **transparent (alpha) préféré** — conservé tel quel ; fond magenta `rgb(255,0,255)` accepté en secours (keyé à l'import, seul le magenta pur est retiré),
  planche découpée en cases (ex. 6×4 @256 px) puis publiée en spritesheet + manifeste :
  `public/assets/sprites/<nom>/<nom>.json` (`frameW/frameH/cols/rows/frames/tags`, format
  `src/shared/spritesManifest.ts`) + `sheet.png` + sidecar **`<nom>.emprise.json`**
  (`{ "<tag>": { "tuiles": [w, h], "z": "y-sort" | "front" | "back" } }`) pour poser un décor
  multi-tuiles sur la carte sans toucher aux collisions.
- Objets de carte : type `decor` avec propriétés `sheet` + `tag` (voir CARTES.md § 3, déjà lu
  par `WorldView.tsx`).

## 4. Cartes `.tmj` des nouvelles salles

Calques (de bas en haut) : `ground`, `ground_detail`, `walls`, `furniture`, `above`,
`objects` — **pas de calque `collision`** dans les nouvelles salles (on utilise `collides=true`
dans le `.tsj`). Objets : types existants (`spawn`, `door`, `table`, `seat`, `table_screen`,
`npc`, `arcade`, `board`, `sign`, `ambient`, `decor`) + règles :

- `park` : 3 portes (vers `central_hall`/`temple_linux`/`temple_windows`), pas de table, spawns
  nommés (`from_central`, `from_temple_linux`, `from_temple_windows`) ;
- chaque bâtiment a un spawn `default` ou nommé selon la porte d'où l'on vient, et **chaque porte
  est réciproque** (A→B implique B→A avec `targetSpawn` qui existe) ;
- `arena` : table `arena:1` kind `ranked` + 2 `seat` + `table_screen` + estrade en tuiles `above` ;
- `tableId` unique dans tout le monde (préfixe = roomId, ex. `arena:1`).

Validation automatique : `python tools/validate_world.py` (miroir de `validateMaps` côté serveur,
plus contrôles `zone`/`music`/`RoomId` et portes réciproques), et `npm run check` inclut
`tests/worldFormat.test.ts` (mêmes règles en TS sur les cartes servies).

## 5. Pipeline d'import des images (GAMMA → Git → jeu)

1. Dépôt des planches sur GAMMA (`Bureau\Fond ecran\KERNEL-KOMBAT-II\...`), originaux jamais
   modifiés ni déplacés.
2. Import par empreinte **SHA-256** (pas par nom) : `tools/import_planches.py <dossier GAMMA>
   <zone>` → copie dédupliquée dans `assets-src/planches-violettes/2026-12-16/<zone>/` +
   entrée dans `tools/planches_16dec_sources.json` (sha256, source, doublon éventuel).
3. Découpe/key-magenta via les outils du dépôt (`make_tileset.py`, `cut_sprites.py`,
   `make_player_avatars_16dec.py`…) → **seuls les exports utilisés vont dans `public/`** ;
   captures de contrôle clair/sombre obligatoires.
4. `npm run check` (lint + tests dont `worldFormat.test.ts` + build) puis push de branche + PR.
   Aucun déploiement sans GO opérateur.

## 6. Branchement code (déjà en place, à compléter salle par salle)

- `RoomId` (protocole) étendu avec les 7 nouveaux `roomId` (voir `src/shared/protocol/messages.ts`).
- Le serveur charge toute carte `public/assets/maps/*.tmj` (`loadAllMaps`) et valide le graphe
  (`validateMaps`) — **aucune nouvelle route** : une salle = un fichier `.tmj` + son tileset.
- Le client rend la carte + les `decor` (emprise) + les joueurs (avatars de salon) — pas de
  nouveau protocole pour le décor.
