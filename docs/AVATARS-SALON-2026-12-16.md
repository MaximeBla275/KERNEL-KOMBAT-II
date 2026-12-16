# KERNEL KOMBAT II — Avatars joueurs & visuels du salon — 16 décembre 2026 (Vibe 1)

Branche `tache/avatars-salon-16dec`, base `tache/visuels-finitions-16dec @ 15074d1`.
**Périmètre assets + manifestes + doc uniquement.** Rien n'est câblé dans `src/` : Vibe 2 branche le profil, le salon, la borne et les dialogues. Le rendu en jeu de ces exports n'a donc **pas** été vérifié en navigateur (seuls les manifestes, les tests et les captures de contrôle clair/sombre le sont — voir §4).

## 1. Exports livrés (tous sous `public/assets/sprites/<id>/` : `sheet.png` + `<id>.json`, sidecar `<id>.meta.json` quand besoin)

| id proposé | source (recup 15/12, SHA-256 dans `tools/salon_16dec_sources.json`) | cases | contenu | ordre / ancre |
|---|---|---|---|---|
| `avatar_chibi` | `2026-12-15_Sprite_chibi_pixel_art,_36_poses-11_d796afdc.png` (a173d446…) | 224×256, grille 6×6 | avatar chibi générique distinct du combattant d’arène : tags `down`/`up`/`left`/`right` (6 frames chacun) + `sit_left` (frame 24, r4c0 face gauche) + `sit_right` (frame 30, r5c0 face droite, pose assise réelle, aucune animation, aucune chaise intégrée) | même convention que les feuilles `*_world` (tags from/to), ancre bas-centre, pieds alignés (recut par composantes, `tools/recut_sheet.py --key-magenta`) |
| `pnj_salon` | `2026-12-15_Employés_du_datacenter_en_sprites_pixel_art-2_f3c542ec.png` (b4e3731b…) | 256×256, 6×4 | 4 PNJ face, 6 frames idle : `pnj_dev` (0-5), `pnj_employe` (6-11), `pnj_tech` (12-17), `pnj_barista` (18-23) | 1 tag = 1 rangée, ancre bas-centre |
| `objets_arcade` | `2026-12-15_Inventaire_pixel_art_d’arcade_rétro-6_e6195c9f.png` (1c681270…) | 256×256, 6×4 | 24 objets isolés tagués : 6 bornes (`borne_alien/fleches/tetris/command/coeur/espace`), 3 flippers, `console_tele`, `rack_serveur`, `machine_griffes`, `tabouret`, `manette`, `poste_tv`, `cadre_etoile`, `cadre_puce`, `distributeur`, `pouf`, `canape`, `reception`, `etagere_trophees`, `borne_murale`, `tapis` | 1 tag = 1 case, ancre bas-centre |
| `mobilier_salon` | `2026-12-15_Kit_de_mobilier_de_bureau_pixel_art-2_baa6ab21.png` (d874df56…) | 256×256, 6×4 | 24 meubles tagués : fenêtres, pilier, porte, bannière, bureau, écrans, laptop, caisson, chaises, poste de travail, canapé, fauteuil, table basse, plante, fontaine, table de réunion, tableau blanc, écran stats, lampe, imprimante, tapis | 1 tag = 1 case, ancre bas-centre |
| `borne_arcade` | case r0c3 de `Inventaire…arcade_rétro-6` (1c681270…) | 256×256, 1 case | **borne « Command Arcade »** violette, écran allumé, sprite isolé transparent | emprise (sidecar) : **1×1 tuile de 32 px**, ancre **bas-centre** (bbox case ~0,6×0,9 → tient dans 1 tuile) |

| `avatar_chibi_emotes` | `2026-12-15_Avatar_chibi_en_six_animations-14_10a3412a.png` | 256×204, 6×5 | 30 émotes du **même chibi** que `avatar_chibi` (salut, applaudit, cri, fête, colère, assis…) : tags `emote_r_c` | 1 tag = 1 case |
| `pnj_campus` | `2026-12-15_Spritesheet_rétro_de_PNJ_universitaires-6_fde74723.png` | 256×256, 6×4 | 4 PNJ campus face × 6 frames : `pnj_etudiante`, `pnj_savant`, `pnj_hacker`, `pnj_robot` | 1 tag = 1 rangée |
| `spectateurs_salon` | `2026-12-15_Sprites_pixel_art_de_spectateurs_en_liesse-1_05c1b50f.png` | 256×256, 6×4 | 4 spectateurs en liesse × 6 frames : `spec_vert/orange/bleu/violet` (foule arène/salon) | 1 tag = 1 rangée |
| `machines_salon` | `2026-12-15_Planche_de_sprites_rétro___portes_et_machines-4_a1f728f4.png` | 256×256, 6×4 | 24 machines taguées : 2 rangées de portes d’ascenseur (6 phases d’ouverture), 6 distributeurs, 6 machines à café | 1 tag = 1 case |

### Lot 3 — HUD, annonces, chiffres, VFX (planches 15/12, `tools/make_hud_vfx_exports.py`)

| id proposé | source (recup 15/12) | cases | contenu | ordre / ancre |
|---|---|---|---|---|
| `annonces_combat` | `Annonces_de_combat_rétro_en_pixel_art-2_6a9aae3b.png` | 384×256, 4×4 | `ko` / `double_ko` / `time_over` / `perfect`, **4 frames par rangée** (tailles croissantes) | 1 tag = 1 rangée, ancre centre |
| `annonces_match` | `Annonces_de_match_16-bit_en_pixel_art-1_a3035602.png` | 384×256, 4×4 | `you_win` / `you_lose` / `draw` / `new_record`, 4 frames | 1 tag = 1 rangée, centre |
| `annonces_round` | `Animations_d annonces_de_combat_pixel_art-5_335408c8.png` (planche irrégulière 1774×887, recoupe par composantes connexes) | 480×240, 4×4 | `round1` / `round2` / `final` / `fight`, 4 frames, contenu **centré** dans la case | 1 tag = 1 rangée, centre |
| `chiffres_retro` | `Chiffres_rétro_en_pixel_art-4_f702306c.png` | 256×256, 10×2 | `d0`…`d9` (argent, rangée 0) + `d0_rouge`…`d9_rouge` (rangée 1) | **1 tag = 1 case**, centre |
| `hud_elements` | `Planche_HUD_rétro_KERNEL_KOMBAT_II-3_0520f388.png` (composantes connexes, 5 rangées) | 896×160, 5×4 | 18 éléments, 1 frame chacun : `barre_cadre_jaune_g/d`, `barre_vert`, `barre_rouge`, `barre_vide`, `barre_cadre_bleu_g`, `barre_cyan`, `max`, `max_flash`, `barre_cadre_orange_g`, `barre_orange`, `flamme`, `flamme_flash`, `icone_rond`, `icone_piece`, `icone_etoile`, `bouclier_vide`, `bouclier_plein` (ordre rangée-major conforme à la planche source) | 1 tag = 1 case, centre (sidecar `.meta.json`) |
| `vfx_flammes` | `Effets_de_flammes_pixel_art_en_grille-13_bd12396e.png` | 256×256, 6×4 | `poing_feu` / `pilier_feu` / `anneau_feu` / `feu_sol`, 6 frames | 1 tag = 1 rangée, centre |
| `vfx_projectiles` | `Planche_de_sprites_de_projectiles_16_bits-2_a9f7c5da.png` | 256×256, 6×4 | `mail` / `boule_feu` / `shuriken` / `onde`, 6 frames | 1 tag = 1 rangée, centre |
| `vfx_meteo` | `Effets_météo_arcade___pluie,_éclairs_et_confettis-2_54810c5f.png` | 256×256, 6×4 | `pluie` / `splash` / `eclair_bleu` / `confettis`, 6 frames | 1 tag = 1 rangée, centre |
| `vfx_runes` | `Runes,_rayons_et_boucliers_dorés_en_pixel-art-12_5949ef88.png` | 256×256, 6×4 | `rune_cercle` / `rayon_chip` / `rune_bouclier` / `portail_glace`, 6 frames | 1 tag = 1 rangée, centre |
| `vfx_eclairs` | `Planche_de_sprites_d'éclairs_cyan_16_bits-7_ceee3793.png` | 362×362, 6×2 | `eclair_cyan` / `flash_etoile`, 6 frames | 1 tag = 1 rangée, centre |
| `vfx_glitch` | `Planche_de_sprites_glitch_cyber_rétro-5_fcee90be.png` | 362×362, 6×2 | `glitch` / `visee`, 6 frames | 1 tag = 1 rangée, centre |
| `vfx_eclair_vs` | `Éclairs_électriques_et_VS_rétro-6_d23dd2b7.png` (bandes 2×887/2, composantes) | 384×512, 6×2 | `eclair_hero` (6 frames) / `vs` (6 médaillons argent→bronze), 6 frames | 1 tag = 1 rangée, centre |

PNJ de récupération : les feuilles `*_world` de Tux, Linus, Clippy (et des 9 autres) restent réutilisables telles quelles comme PNJ — aucun deuxième atlas nécessaire.

Note : `Planche_de_12_portraits…-10_ef789190.png` = **12 expressions d’un seul personnage**, pas un roster de portraits — non livré comme grille de portraits.

## 2. Inventaire avant midi (tri)

- **Visible en jeu** : 12 avatars salon (4 dir + assise fixe), tileset salon réel, 4 arènes, écrans title/lobby/select/vs/résultats, logo + bannières.
- **Prêt à brancher (ce lot)** : `avatar_chibi`, `pnj_salon`, `objets_arcade`, `mobilier_salon`, `borne_arcade`, `avatar_chibi_emotes`, `pnj_campus`, `spectateurs_salon`, `machines_salon` + lot 3 HUD/annonces/VFX (12 exports, §1) — planches 15/12 déjà dans Git.
- **Dessin manquant** (à récupérer dans la Bibliothèque, absents de GAMMA au scan 16/12 07h45 — SHA-256 vs Git, 0 fichier frais depuis 15/12 21h) : Root Archmage — attaques magiques (36), marche RPG (24), réactions RPG (24), portraits (12), effets magiques (24) ; Root Tux secret — pose K.O. allongé. Aucun redessin. `Douze pingouins chibi en pixel art-17.png` existe mais est de l'identité Root Tux secret : réservé, non livré comme avatar générique.

## 3. Écarts visibles repérés (accueil / HUD / arènes)

- Accueil : fond `title.jpg` (Hall campus) visible mais assombri à 70 % derrière le panneau AuthScreen — à gouverner côté Vibe 2 (opacité), pas de dessin manquant.
- HUD : 100 % HTML/CSS (`BattleHud.tsx`) ; `Planche_HUD_rétro_KERNEL_KOMBAT_II-3` dispo pour un habillage image (code visuel Vibe 2).
- Arènes : 4 stages servis, tous joués ; 7 autres scènes d’arène dispo en réserve.
- Salon monde : tileset réel OK ; mobilier/bornes/PNJ prêts (ce lot) pour habiller `hall`/`linux_lab` (placement = Vibe 2, les object layers des `.tmj` ne changent pas ici).

## 3bis. Dossier source GAMMA trié + audit d'utilisation (16/12 07h58)

- Le dossier du jeu sur GAMMA est renommé **`Fond ecran/KERNEL-KOMBAT-II`** (ex `krnel combat`) et trié : `personnages/<identite>/` (14 identités + chibi-avatars + pnj-spectateurs), `decors-salles/`, `arenes/`, `objets-mobilier/`, `interface-HUD/`, `effets-VFX/`, `a-trier/` (exec-* et doublons de racine). Index : `KERNEL-KOMBAT-II/INDEX-TRI-2026-12-16.md`. Sous-dossiers historiques (`aistudio/ chars/ maps/ screens/ sprites/ stages/`) conservés ; papiers peints et fichiers Mother laissés hors du dossier jeu. **Aucun original supprimé** — copies versionnées dans le dépôt (`public/assets/recup/` + `assets-src/`), originaux rangés localement.
- **Audit d'utilisation du stock 15/12** : 12 combattants = atlas arène + feuille salon **câblés et joués** ; 2 secrets = assets prêts non câblés ; lot décors = 5 swaps **en jeu** ; ce lot salon = 21 exports prêts à brancher (lots 1+2+3) ; le reste (HUD, annonces, portraits 12, VFX ×8, salles ×~11) est listé « prêt à brancher » dans `docs/FINITIONS-2026-12-16.md` §3. Aucun dessin redessiné.

## 4. Contrôles effectués

- `npm run check` : **262 tests OK** (blocs « salon 16/12 » + « lot 3 HUD/annonces/VFX » : manifestes valides, tags nommés, 4 frames par annonce, 20 chiffres, 18 éléments HUD, 6 frames par rangée VFX, emprise borne via sidecar).
- Captures de contrôle clair/sombre : `C:\Users\azoth\captures/exp_<id>_{clair,sombre}.jpg` pour les 21 exports (lots 1+2+3) — fond transparent vérifié (détourage magenta ~250,2,250, violet des sujets préservé), aucun débordement de case (assert `tools/make_hud_vfx_exports.py`), contenu centré.
- **Non vérifié : le rendu en jeu** (branchement salon = lot Vibe 2). Aucun carré de secours n'est livré comme avatar fini.
