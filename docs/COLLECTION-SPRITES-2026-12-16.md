# KERNEL KOMBAT II — Collection de sprites 16/12 (index maître, Vibe 1)

Branche `tache/avatars-salon-16dec` @ e3f61da+. Tout le stock 15/12 est trié en **4 niveaux** :

1. **Câblé en jeu** (servi, joué) — inchangé par ce lot
2. **Prêt à brancher** (`public/assets/sprites/<id>/` + manifeste zod + sidecars) — branchement Vibe 2
3. **Fonds servis** (`public/assets/stages/`, `decors/`, `screens/`) — prêts au raccordement
4. **Réserve** (`assets-src/reserve/`, hors build) — indexée par SHA-256, originaux intacts dans `public/assets/recup/`

Non retenu : 83 JPEG « Gemini_Generated » (nov.-déc., non pixel art) et doublons d'anciennes versions — laissés dans `recup/` et dans le dossier GAMMA trié, jamais servis.

## 1. Câblé en jeu (référence)

12 combattants = atlas arène 128 px (7 poses) + feuille salon (`*_world`, 4 dir + assise fixe) ; 2 secrets (Root Tux, Root Archmage) = assets prêts **non câblés** (pas de `fighterId`). Écrans `screens/` (title/select/vs/victory/defeat/lobby/logo/bannières), 4 arènes `stages/` actifs, tileset `maps/tilesets/prov.png` + `hall.tmj`/`linux_lab.tmj`.

## 2. Prêts à brancher (ce lot, non câblés)

| Dossier | Contenu | Tags |
|---|---|---|
| `avatar_chibi` | avatar joueur chibi, 4 dir + assise fixe | `down/up/left/right` (6 f), `sit_left`, `sit_right` |
| `avatar_chibi_emotes` / `avatar_chibi_emotes2` | 30 + 24 émotes du même chibi | `emote_r_c` / `emote2_01..24` |
| `pnj_salon` / `pnj_campus` / `spectateurs_salon` | 4 PNJ × 6 frames chacun | nommés (`pnj_dev`…), 1 tag = 1 rangée |
| `objets_arcade` / `mobilier_salon` / `machines_salon` | 24 objets chacun | nommés ; emprises dans `<id>.emprise.json` |
| `hall_trophees` / `machines_industrielles` / `station_gaming` / `ecrans_borne_arcade` / `ambiance_tech` | 24 objets chacun | `r{r}c{c}` |
| `borne_arcade` | borne Command Arcade isolée | `idle` ; emprise 1×1 tuile (sidecar) |
| `boutons_arcade` / `bordures_disquette` | 20 / 16 composantes | `bouton_NN` / `bordure_NN` |
| `annonces_combat` / `annonces_match` / `annonces_round` | K.O./match/rounds, 4 frames | `ko`, `double_ko`, `time_over`, `perfect`, `you_win`, `you_lose`, `draw`, `new_record`, `round1`, `round2`, `final`, `fight` |
| `chiffres_retro` | 0–9 argent + rouge | `d0..d9`, `d0_rouge..d9_rouge` |
| `hud_elements` | 18 éléments HUD | `barre_*`, `max`, `flamme*`, `icone_*`, `bouclier_*` |
| `vfx_flammes/projectiles/meteo/runes/eclairs/glitch/eclair_vs/combat/magie_doree/emeraude/arcade/cyan/shadow` | 6 frames × 4 rangées (ou 2 pour eclairs/glitch/eclair_vs) | nommés par rangée (voir `docs/HUD-2026-12-16.md`) |
| `icons_combat` / `icons_arcade` / `icons_progression` / `icons_sociales` | 24 icônes chacune | nommés, 1 tag/case |
| `kit_ui_cyber` / `kit_ui_terminal` | 17 / 14 composantes UI | `ui_NN` + positions (sidecar) |
| `portrait_gnu` / `portrait_zen` / `portrait_espion` | 12 expressions 4×3 | `expr_01..12` |

Docs de branchement : `docs/SALON-MAQUETTE-2026-12-16.md` (emprises/ancres/z), `docs/HUD-2026-12-16.md` (état→tag, dimensions), `docs/DECORS-2026-12-16.md`, `docs/UI-2026-12-16.md`, `docs/AVATARS-SALON-2026-12-16.md`. Sources + SHA-256 : `tools/salon_16dec_sources.json` (91 entrées). Captures clair/sombre : `C:\Users\azoth\captures/exp_<id>_{clair,sombre}.jpg`.

## 3. Fonds servis prêts au raccordement

`stages/` : +6 réserves (`stage_neon_*`, `stage_duel_datacenters`, `stage_arcade_*`, `stage_cathedrale_cyber`, `stage_apres_defaite`). `decors/` : 12 + 7 fonds salles (`arcade_cyber_*`, `cafeteria_campus`, `galerie_trophees`, `promenade_neon`, `toit_campus_orage`, `tunnel_serveur_portail`, `salle_ouverte_serveurs`, `bureau_ville_couchant`, `hall_campus_matchs.png`…). `screens/` : `logo_retro.png`, `ecran_victoire_cyber_retro.jpg`.

## 4. Réserve (`assets-src/reserve/`, hors build, indexée SHA-256 dans `INDEX.json`)

- `avatars-chibi/` : marcheur 24 poses, 24 poses front, GNU chibi 6×6 (émotes front), Avatar GNU chibi, **Douze pingouins chibi = Root Tux secret (réservé, jamais sélectionnable)**
- `perso-rpg/` : feuilles RPG génériques (4 dir, course/émotes espion, ombre, garde bouclier rouge, combattant 16-bit/clavier, combattant rageur 6×6, attaques/boucliers/réactions)
- `objets/` : planche arcade rétro générique ; `ui/` : écran victoire (déjà servi ailleurs)
- `salles-16dec/` : 5 inventaires de salles (tiles) ; `tiles-16dec/` : tuiles architecturales

## 5. Manques connus (à récupérer dans la Bibliothèque — absents de GAMMA au 16/12 10h)

Root Archmage : attaques magiques (36), marche RPG (24), réactions RPG (24), portraits (12), effets magiques (24). Root Tux secret : pose K.O. allongé. Noms exacts : `docs/FINITIONS-2026-12-16.md` §4.
