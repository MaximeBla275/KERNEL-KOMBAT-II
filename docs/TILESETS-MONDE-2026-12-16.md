# Tilesets & props du monde — arrivage 16/12 15:24-15:28

5 planches 1536×1024 reçues sur GAMMA, importées par SHA-256 dans
`assets-src/planches-violettes/2026-12-16/monde/` (log : `tools/planches_16dec_sources.json`),
découpées par `tools/make_tilesets_monde_16dec.py` :

## Tilesets (32 px natifs, 48×32 = 1536 tuiles) — `public/assets/maps/tilesets/`

| Tileset | Source GAMMA | Contenu |
|---|---|---|
| `park` | `Gemini_..._656022cc3f4c9023.png` | herbe, pavés, terre, eau, arbres, rochers, cathédrale pierre (extérieur + nef) |
| `central_building` | `Gemini_..._4b2b133481822606.jpeg` | façades, enseigne ARENA, logos Linux/Windows, néons, baies, fenêtres, portes |
| `cathedrale` | `Gemini_..._6196e4db7350e148.png` | murs pierre, vitraux, colonnes, autels, bancs, orgues, escaliers, torches |
| `eau_quai` | `Gemini_..._f9e0966895c8737e.png` | eau, quais, cascades, ponts, barques, tuyaux, fontaines |

`.tsj` généré (48 colonnes, 1536 tuiles, 32×32). **Pas de `collides` dans le tsj** :
les cartes gardent leur calque `collision` (comme hall.tmj). Aperçus : `docs/images/tileset-*.png`.

## Props multi-tuiles — `public/assets/sprites/props_*/`

| Sheet | Source | Fond |
|---|---|---|
| `props_monde` (24 props : façade ARENA, portail, fontaine, arbre, kiosque, estrade, postes duel, bornes arcade, podium, autels, orgue, vitrail, pont, terrasse…) | `Gemini_..._18f26934dad9f3cd.png` | transparent (alpha) |
| `props_parc` (24 props : bancs, arbres, clôtures, haies, fontaines, ponts, rochers, panneaux…) | `Gemini_..._4b2b133481822606 (1).jpeg` | blanc keyé → transparent |

6×4 cases de 256×256, tags `prop_rXcY`, emprise auto en tuiles 32 px dans `<nom>.emprise.json`
(z = y-sort). Aperçus + captures clair/sombre : `docs/images/props-*-preview.png`,
`captures/tilesets16/props_*_clair|sombre.jpg`.

## Utilisation

Une carte `.tmj` référence le tileset (`"tilesets": [{"firstgid": 1, "source": "tilesets/park.tsj"}]`)
et pose des objets `decor` avec `sheet=props_parc` + `tag=prop_r2c3` (emprise lue dans le sidecar).
Validation : `python tools/validate_world.py`. Tests : `tests/tilesetsMonde.test.ts`.

Prochaine étape : dessiner les cartes `park.tmj`, `central_hall.tmj`, `arena.tmj`,
`temple_*.tmj`, `cathedrale_*.tmj` avec ces tilesets (voir `docs/FORMAT-MONDE-PARC-2026-12-16.md`).
