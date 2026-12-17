# FICHE DE BESOINS — planches & sprites à dessiner (16/12)

> Combats encore dans le salon, pas de scénario extérieur pour l'instant : priorité au
> **bâtiment central** (salon + arène), puis le **parc**, puis temples/cathédrales.
> Tout est importé par **SHA-256** (`tools/import_planches.py`) → `assets-src/` → exports dans `public/`.
> **Fond transparent (PNG avec alpha) préféré** : il est conservé tel quel.
> Fond magenta `rgb(255,0,255)` accepté en secours : keyé en transparence à l'import
> (seul le magenta pur est retiré, les détails violet du perso/objet sont préservés).

## 0. Ce qui existe déjà (ne pas redessiner)

Tileset `hall` (sol/murs 32 px), `mobilier_salon`, `objets_arcade`, `machines_salon`, `borne_arcade`,
`pnj_salon`/`pnj_campus`, 7 avatars joueurs (chibi, nino, sana, mika, enzo, yann_loic, arcade),
12 combattants + leurs atlas arène/salon, VFX, HUD, écrans (title/lobby), stages.

## 1. Priorité 1 — Bâtiment central (salon + arène) — tileset `central_building`

| Planche | Dimensions source | Grille | Export | Usage |
|---|---|---|---|---|
| Façade + entrée du bâtiment | 1536×1024 | 16×8 cases de 96 px (ou 32 px direct) | tuiles 32×32 → `central_building.png/.tsj` | carte `central_hall` |
| Sol du salon (moquette/parquet) + tapis | 1536×1024 | idem | tuiles 32×32 | salon |
| Estrade d'arène (3 niveaux) + gradins + barrière + néons | 1536×1024 | idem | tuiles 32×32 | carte `arena` |
| Props salon : tables de duel, sièges gamer, écran de table, plantes, tableaux | 1536×1024 | 6×4 cases de 256×256, fond magenta | sprites + `emprise.json` + manifest | objets `decor` des cartes |

Règles tileset : PNG **opaque**, tuile **32×32**, tuiles bloquantes marquées `collides=true`
(généré par `tools/make_tileset.py <planche> central_building --collides id,id,…`).
Tuiles animées (néons, écrans) : OK via animation Tiled.

## 2. Priorité 2 — Parc (hub extérieur) — tileset `park`

| Planche | Dimensions | Grille | Export | Usage |
|---|---|---|---|---|
| Herbe ×2, allée pavée, terre, bord d'eau | 1536×1024 | 16×8 @96 | tuiles 32×32 → `park.png/.tsj` | carte `park` |
| Eau de fontaine (animée), réverbère, banc | 1536×1024 | idem | tuiles 32×32 (eau = tuile animée) | parc |
| Arbre (tronc + houppier 2×2), clôture/haie (collides), portail d'entrée | 1536×1024 | idem | tuiles 32×32, clôture en `collides` | bordures du parc |
| Props : fontaine complète, statues, panneaux | 1536×1024 | 6×4 @256, fond magenta | sprites + emprise | `decor` sur `park` |


## 2bis. Détail des planches extérieur & bâtiments (tilesets 32×32 + props)

Toutes les planches de tileset : **1536×1024 PNG opaque**, grille **16×8 cases de 96 px**
(le découpeur prend la sous-tuile 32×32 la plus pleine de chaque case, comme pour `hall`),
servies en tuiles 32×32 via `tools/make_tileset.py <planche> <theme> --collides <ids>`.
Les éléments hauts (murs, arbres, façade) se posent en **props multi-tuiles** (section props)
OU en tuiles superposées calques `walls` + `above` (le `above` passe devant les joueurs, z y-sort).

### Tileset `central_building` (bâtiment central : salon + arène) — ~32 tuiles
| Rangée (96 px) | Tuiles 32 px attendues |
|---|---|
| r0 | sol moquette clair, sol moquette sombre, parquet, tapis rouge, seuil lumineux, paillasson, dalle arène, plaque métal |
| r1 | mur pierre bas, mur pierre haut (2 tuiles verticales), angle ext, angle int, pilier, colonne, fenêtre, porte entrée |
| r2 | estrade niveau 1, estrade niveau 2, estrade niveau 3, gradin rangée 1, gradin rangée 2, barrière, néon (animé), spot |
| r3 | toit plat, toit pente, gouttière, enseigne « ARENA », logo Linux/Windows sur façade, clim, câble |

### Tileset `park` (extérieur) — ~32 tuiles
| Rangée | Tuiles attendues |
|---|---|
| r0 | herbe claire, herbe sombre, herbe haute (= zone de rencontre, non bloquante), allée pavée droite, allée pavée angle, terre, gravier, fleur |
| r1 | bord d'eau, eau (animée), pont bois, pelouse sport, banc (tuile), réverbère, poubelle, panneau |
| r2 | tronc arbre, houppier arbre (2×2), buisson, clôture bois (collides), haie (collides), portail (collides sauf centre), rocher, racine |
| r3 | fontaine base, bord fontaine, drapeau, statue socle, buisson fleuri, tas de feuilles, nid, flaque |

### Temples & cathédrales — 1 planche 1536×1024 par thème
- `temple_linux` / `temple_windows` : sol dalles, colonne, chapiteau, autel, tapis, vitrail, icône camp (pingouin / fenêtre), porte temple, lanterne.
- `cathedrale_linux` / `cathedrale_windows` : nef dalles, pilier gothique, arc, vitrail animé, orgue (tuiles), cierge, tapis rouge, rosace.

### Props multi-tuiles (PNG **transparent alpha**, planche 1536×1024 = 6×4 cases de 256×256, une case = un prop)
| Prop | Cases | Emprise (tuiles 32 px) | z | Carte |
|---|---|---|---|---|
| Façade bâtiment central complète (avec porte) | 1 case | 5×4 (160×128 px) | front | park (face au bâtiment) |
| Fontaine du parc | 1 case | 2×2 | y-sort | park |
| Arbre complet | 1 case | 2×3 | front | park |
| Portail entrée | 1 case | 3×2 | front | park |
| Autel temple | 1 case | 2×2 | front | temple_* |
| Orgue cathédrale | 1 case | 3×2 | front | cathedrale_* |
| Table de duel salon + 2 sièges gamer + écran | 1 case | 6×3 | y-sort | central_hall |
| Estrade arène complète (3 niveaux + néons) | 1 case | 8×5 | front | arena |
| Statue / buste trophée | 1 case | 1×2 | y-sort | trophies |

Emprise servie via `<nom>.emprise.json` : `{ "<tag>": { "tuiles": [w, h], "z": "y-sort" | "front" | "back" } }`.

## 3. Priorité 3 — Temples — tilesets `temple_linux` / `temple_windows`

Par temple : sols temple, colonnes, autel, tapis, vitraux, icônes du camp (pingouin vs fenêtres).
1 planche 1536×1024 par temple pour les tuiles 32×32 + 1 planche 6×4 @256 fond magenta pour les props (autel, statues).

## 4. Priorité 4 — Cathédrales — tilesets `cathedrale_linux` / `cathedrale_windows`

Par cathédrale : dalles de nef, piliers, arcs, vitraux (animés), orgue, cierges — 1 planche 1536×1024
(tuiles) + 1 planche 6×4 @256 (props : orgue, autel majeur).

## 5. Priorité 5 — Personnages / avatars supplémentaires (si besoin)

Même format que les joueurs existants (qui ont marché) :

| Planche | Dimensions | Grille | Contenu | Export |
|---|---|---|---|---|
| Fiche avatar | 1536×1024 | 4×2 cases de 384×512 | rangée 0 = 4 directions (face/dos/gauche/droite), rangée 1 = 4 portraits d'expression | `player_<id>_portrait` |
| Marche | 1536×1024 | 6×4 cases de 256×256 | 4 rangées = down/up/left/right, 6 frames | `player_<id>` tags down/up/left/right |
| Assise | 2172×724 | 6×2 cases de 362×362 | rangée 0 = assis face gauche, rangée 1 = assis face droite (1 image fixe suffit par côté) | tags sit_left/sit_right |
| Borne arcade | 2172×724 ou 1536×1024 6×4 @256, fond transparent préféré | 6×2 @362 | rangée 0 = gestes borne face gauche, rangée 1 = face droite | tags arcade_left/arcade_right |
| Course (optionnel) | 1536×1024 | 6×4 @256 | 4 rangées de course | tag run_* (optionnel) |

Fond **transparent (alpha) sur toutes ces planches** — le magenta n'est qu'un secours. Un personnage complet = 3–4 planches (fiche + marche + assise + borne).

## 6. Formats récapitulatifs

| Asset | Format | Taille/poids visé |
|---|---|---|
| Tileset | PNG opaque + `.tsj`, tuiles 32×32 | PNG 256×N px, < 300 Ko |
| Sprite/props | PNG transparent (magenta keyé) + `<nom>.json` (manifest : frameW/H, cols/rows, frames, tags) + `emprise.json` | planche 1536×1024 ≈ 1,5–2 Mo source ; export découpé ≪ source |
| Planche source | PNG (alpha) préféré / JPG opaque, grille régulière, magenta accepté | importée telle quelle dans `assets-src/` (SHA-256 loguée) |
| Cartes | `.tmj` Tiled (voir docs/CARTES.md + FORMAT-MONDE-PARC-2026-12-16.md) | 30×20 à 60×40 tuiles |
| Musique | MP3 | déjà livré (4 morceaux × A/B) |

## 7. Ordre de livraison conseillé

1. `central_building` (tuiles) + props salon/arène → le salon devient le bâtiment central jouable.
2. `park` (tuiles) + fontaine/props → le hub extérieur avec les 3 entrées.
3. `temple_linux` + `temple_windows`.
4. `cathedrale_linux` + `cathedrale_windows`.
5. Nouveaux avatars/joueurs si besoin (format §5).

Chaque livraison : planches dans le dossier GAMMA → `python tools/import_planches.py <dossier> <zone>`
→ découpe → `npm run check` → branche + PR. Captures de contrôle clair/sombre obligatoires pour
chaque export de sprite.
