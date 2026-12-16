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
