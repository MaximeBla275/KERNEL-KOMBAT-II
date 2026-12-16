# RECETTE — raccordement du tileset hall de Vibe 1 (2026-12-16, Vibe 2)

Branche : `recette/candidat-socle-tileset` — base `recette/socle-salon @ 3870d02` (PR #19 `7b87659`
déjà incluse, non re-cherry-pickée) + merge de `recette/chat-repliable-767fdab` (chat repliable Vibe 2)
+ lot tileset `da5c913`. `deploy/coolify` non touché.

## Raccordement effectué

- Fichiers du lot `da5c913` repris tels quels : `public/assets/maps/tilesets/hall.png` (256×64) +
  `hall.tsj` (16 tuiles 32 px, `collides=true` sur id 3), `docs/TILESET-HALL-2026-12-16.md`,
  aperçus `docs/images/tileset-hall-*.png`, `tools/make_hall_tileset.py`, planche source dans
  `assets-src/planches-violettes/` (hors `public/`).
- **`hall.tmj` seul** : `tilesets[0].source` `prov.tsj` → `hall.tsj`. **Un seul octet sémantique changé** :
  cellules, collisions et les **24 objets (ids 1–8, 100–115) strictement identiques** (vérifié par
  comparaison JSON hors source). `linux_lab.tmj` et `prov.png/prov.tsj` **non modifiés** (secours conservé).
- Gids utilisés dans hall.tmj : 1 (sol), 2 (mur), 4 (collision). **Gid 8 = `mur_marbre` (id 7) : mur,
  pas un sol** — aucune cellule gid 8 dans hall.tmj (asserté dans `tests/tmj.test.ts`).
- Test `tests/tmj.test.ts` mis à jour : hall.tsj attendu (32 px, 8 colonnes, 16 tuiles, collides id 3).

## Preuves sur le SHA du lot

- `npm run check` : **25 fichiers, 362/362 tests OK + build OK**.
- Sonde HTTP : `hall.tmj`, `hall.tsj`, `hall.png` (22172 octets, **256×64**), `prov.tsj` → 200 ;
  `hall.png` décodé en page ; **pixel d’une cellule murale gid 2 lu sur le canvas = pixel de hall.png**
  (132,139,188 des deux côtés) — le nouveau tileset est réellement rendu. Capture en jeu :
  `captures/tileset/tileset-hall-ingame.png`.
- Deux navigateurs, même SHA — **41/41 OK (exit 0)** : porte hall → labo, borne (160,96) → mini-jeu,
  Échap, PNJ Tux (réplique locale FR), sièges → countdown → **duel v2 unique** → résultat avec noms +
  tableId → **revanche** → forfait/retour salon ; solo invité → résultat → revanche ; versus local
  (K.O. par J2). Chat repliable rejoué : **19/19 OK** (badge non-lus, Entrée/Échap, reset hall→labo).

## Écarts

- Premier passage volontairement minimal : cellules identiques, nouveaux gids (angles, seuils, parquet…)
  non placés — à placer dans un prochain lot si demandé.
- PWA install réelle / Docker : non vérifiés sur GAMMA headless. Deux claviers USB : matériel non testé.
