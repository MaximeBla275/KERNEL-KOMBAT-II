# ORDRE DE DESSIN — KERNEL KOMBAT II — "le petit monde" (17/12/2026)

> Déposer les nouvelles images **dans ce dossier** (`Fond ecran\KERNEL-KOMBAT-II\`),
> triées dans le sous-dossier du thème : `maps/` (tilesets), `sprites/` ou
> `objets-mobilier/` (props), `personnages/` (avatars, boss), `decors-salles/`, `arenes/`.
> 1 planche = 1 fichier PNG, nom explicite. On importe par empreinte SHA-256 :
> pas de doublon, les originaux restent ici intacts.

## Règles de format (conventions du jeu — à respecter impérativement)

| Élément | Format exact |
|---|---|
| Planche source générique | **PNG 1536×1024 px** |
| Fond | **Transparent (alpha) PRÉFÉRÉ**. Fond **magenta pur rgb(255,0,255)** accepté en secours : il est keyé à l'import (seul le magenta pur est retiré, les détails violets du perso/objet sont préservés) |
| Props / objets | planche 1536×1024 = **6×4 cases de 256×256**, 1 prop par case, **ancre bas-centre** de la case (x=128, y=236), prop centré dans sa case |
| Tileset (sol/murs) | PNG **opaque** (pas de transparence), tuiles **32×32** : planche 1536×1024 = **48×32 tuiles** (ou 16×8 cases de 96 px, on prend la sous-tuile 32 la plus pleine). Éléments bloquants (murs, clôtures, eau profonde…) : les placer, ils seront marqués `collides` |
| Tuiles animées | 2–3 frames côte à côte sur la même rangée (eau, néons, vitraux) |
| Avatar joueur — fiche | 1536×1024 = **4×2 cases de 384×512** : rangée 0 = face/dos/gauche/droite, rangée 1 = 4 portraits d'expression |
| Avatar joueur — marche | 1536×1024 = **6×4 cases de 256×256** : 4 rangées = down/up/left/right, 6 frames par rangée |
| Avatar joueur — assise | **2172×724** = 6×2 cases de 362×362 : rangée 0 = assis face gauche, rangée 1 = assis face droite (1 image fixe par côté suffit) |
| Avatar joueur — borne arcade | 2172×724 = 6×2 @362 : rangée 0 = gestes borne face gauche, rangée 1 = face droite |
| Personnage combat (arène) | atlas cases 128×128, pieds y=120, centre x=64, perso regarde à **droite** (le moteur miroir) |

## Ne PAS redessiner (déjà arrivé et validé)

- Tilesets `hall`, `eau_quai`, `exterieur-32` (8×8 tuiles de base) ; props `props_monde`, `props_parc`, `mobilier_salon`, `objets_arcade`, `borne_arcade`, `pnj_salon`.
- Façades props déjà livrées : `batiment-salon`, `cathedrale-linux`, `cathedrale-wingoxa` (1536×1024 magenta, 6×4 @256).
- 12 combattants (atlas arène + salon), 7 avatars joueurs (nino, sana, mika, enzo, yann_loic, arcade, chibi), HUD, écrans, stages, VFX, 4 musiques MP3 ×2 variantes.
- Pingouin à barbichette (bonus fin d'aventure).

## Priorité 1 — Parc (hub extérieur) — tileset `park`

**1 planche 1536×1024 PNG opaque, 48×32 tuiles de 32 px**, contenu par rangée :
- r0 : herbe claire, herbe sombre, herbe haute, allée pavée droite, allée pavée angle, terre, gravier, fleur
- r1 : bord d'eau, eau (2–3 frames animées), pont bois, pelouse, banc, réverbère, poubelle, panneau
- r2 : tronc arbre, houppier arbre (2×2), buisson, clôture bois (bloquante), haie (bloquante), portail, rocher, racine
- r3 : fontaine base, bord fontaine, drapeau, statue socle, buisson fleuri, tas de feuilles, flaque, dalle spéciale

**Props du parc** — 1 planche 1536×1024 magenta, 6×4 @256, 1 prop/case : fontaine complète (2×2 tuiles), arbre complet (2×3), portail d'entrée (3×2), statue/buste (1×2), panneau indicateur, banc, réverbère haut, kiosque à journaux.

## Priorité 2 — Bâtiment central (salon + arène) — tileset `central_building`

**1 planche 1536×1024 PNG opaque, 48×32 tuiles** :
- r0 : sol moquette clair, moquette sombre, parquet, tapis rouge, seuil lumineux, paillasson, dalle arène, plaque métal
- r1 : mur pierre bas, mur pierre haut (2 tuiles verticales), angle extérieur, angle intérieur, pilier, colonne, fenêtre, porte d'entrée
- r2 : estrade niveau 1/2/3, gradin rangée 1/2, barrière, néon (2–3 frames animées), spot
- r3 : toit plat, toit en pente, gouttière, enseigne « ARENA », logo pingouin sur façade, clim, câble

**Props salon/arène** — planches 1536×1024 magenta 6×4 @256 : table de duel + 2 sièges gamer + écran (6×3 tuiles), estrade d'arène complète 3 niveaux + néons (8×5), plantes, tableaux, tapis de salon, machine à café.

## Priorité 3 — Temples — tilesets `temple_linux` et `temple_windows`

**1 planche 1536×1024 opaque par temple** (48×32 tuiles) : sol dalles, colonne, chapiteau, autel, tapis, vitrail, **icône du camp** (pingouin pour Linux, fenêtre 4 carreaux pour Windows), porte de temple, lanterne.
**Props temple** (magenta 6×4 @256) : autel (2×2), statue du camp (1×2), lanterne posée.

## Priorité 4 — Cathédrales — tilesets `cathedrale_linux` et `cathedrale_windows`

**1 planche 1536×1024 opaque par cathédrale** : dalles de nef, pilier gothique, arc, vitrail animé (2–3 frames), orgue (tuiles), cierge, tapis rouge, rosace.
**Props cathédrale** (magenta 6×4 @256) : orgue complet (3×2), autel majeur (2×2), cierge géant, rosace (2×2).

## Priorité 5 — Boss et secrets (ne pas rendre sélectionnables en jeu pour l'instant)

- **Root Archmage** — 5 planches manquantes, 1536×1024 chacune, fond transparent préféré :
  1. attaques magiques — 36 sprites (6×6 cases de 256×256)
  2. marche RPG — 24 sprites (6×4 @256, 4 directions × 6 frames)
  3. réactions RPG — 24 sprites (6×4 @256 : coup reçu, garde, parade, taunt…)
  4. portraits d'expression — 12 (4×3 @256)
  5. effets magiques — 24 sprites (6×4 @256, fond transparent, ex. boules de feu, éclairs, aura)
- **Root Tux secret** — 1 planche : K.O. allongé au sol (1 case 256×256 suffit, fond transparent).

## Priorité 6 — Avatars joueurs supplémentaires (optionnel, si le temps)

Par avatar : 3–4 planches au format §"Avatar joueur" ci-dessus (fiche 4×2 @384×512, marche 6×4 @256, assise 6×2 @362, borne 6×2 @362), fond transparent, même échelle que les avatars existants, pieds alignés en bas de case.

## Livraison

Déposer dans ce dossier, puis on importe (`tools/import_planches.py`, SHA-256) → `assets-src/` → découpe → exports dans `public/` → `npm run check` → branche + PR. Captures de contrôle sur fond clair et fond sombre pour chaque export de sprite.
