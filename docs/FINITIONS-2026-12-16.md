# KERNEL KOMBAT II — Finitions graphiques du 16 décembre 2026 (Vibe 1 / GAMMA)

Branche : `tache/visuels-finitions-16dec`, base `tache/H2H3-casting @ a2a62b6`.
Périmètre : visuels uniquement — aucune règle, aucun réseau, aucun siège, aucune fusion, aucun déploiement.

## 1. Vérifié en jeu sur ce SHA (captures `C:\Users\azoth\captures\fin*`, 0 pageerror)

- **4 assises fixes** (Clippy, Linus, Red Hat, Arch) : recette 2 navigateurs, les deux sièges de `linux_lab:1` occupés, pose identique à 4 s d’écart sur les deux écrans (`assis fixe 4s: A true | B true`), chaise dessinée à part du sprite, lever → marche animée immédiate, siège libéré (`seat: null`). Cadrage OK, aucune animation assise.
- **Lot décors (commit 2fee812)** : `prov.png` = vraies tuiles (mêmes 4 cases 32×32, gid inchangés, collisions inchangées — hall et linux_lab rendus propres) ; `title.jpg` = Hall pixelisé campus (visible derrière AuthScreen) ; `lobby.jpg` = Salon Redmond (visible autour du KERNEL LOUNGE) ; `openspace.jpg` = Arène néon du laboratoire réseau et `windows_rack.jpg` = Arène néon du serveur géant, toutes deux jouées en match solo (STAGE: OPEN SPACE / BONUS RACK WINDOWS 42U). Sources + SHA-256 : `tools/finitions_16dec_log.json`, script `tools/prepare_finitions_16dec.py`.

## 2. Présent et jouable

| Élément | Visuel servi |
|---|---|
| 12 combattants arène | atlas 128 px manifeste (7 poses), secours 96 px conservé |
| 12 avatars salon | 4 directions + assise fixe 1 image/côté, chaise séparée |
| Accueil / connexion | `logo.png` + `title.jpg` (Hall campus) |
| Sélection | `select.jpg` + portraits (grille 4×3 recadrée) |
| Pré-match / résultat | `vs.jpg`, `victory_cyber.jpg`, `defeat_cyber.jpg`, `banner_win/lose/draw.png` |
| Salon réseau v1 | `lobby.jpg` (Salon Redmond) + canvas 640×400 |
| Salon monde v2 | `hall.tmj` + `linux_lab.tmj` + tileset réel `prov.png` |
| 4 arènes | redmond_cathedral, openspace (néon labo réseau), datacenter, windows_rack (serveur géant) |

## 3. À intégrer (sources déjà dans Git, pas encore servies)

- **HUD** : `Planche_HUD_rétro_KERNEL_KOMBAT_II-3` (HUD actuel = HTML/CSS dans `BattleHud.tsx` — intégration = code visuel uniquement).
- **Annonces de combat** : `Annonces_de_combat_rétro_en_pixel_art-2`, `Annonces_de_match_16-bit`, `Animations_d'annonces_de_combat_pixel_art-5`, `Chiffres_rétro_en_pixel_art-4`.
- **Portraits** : `Planche_de_12_portraits_pixel_art-10` = **12 expressions d’un seul personnage** ( chauve à sweat ), PAS un roster — ne pas l’utiliser comme grille de sélection. Les portraits par perso (`chars/*.jpg`, feuilles GNU Prophet-10 / zen Debian-13 / espion-12) restent la source ; `ROSTER_PORTRAIT_BOXES` inchangé.
- **Effets VFX** (8 planches) : flammes en grille, météo (pluie/éclairs/confettis), projectiles 16 bits, éclairs cyan, runes/boucliers dorés, effets de combat rétro, effets rétro arcade, 24 phases de magie dorée — à brancher dans le rendu d’effets de `pixelArtRenderer.ts` (code visuel, zéro gameplay).
- **PNJ / spectateurs / mobilier** (12 planches) : employés du datacenter, réactions de spectateurs, PNJ universitaires, kit mobilier de bureau, machines industrielles, sprites du hall des trophées, portes et machines, bordures/disquette, écrans et borne d’arcade, station gaming.
- **Inventaires de salles** (6) : labo Linux rétro, café, duel néon, arcade rétro, centre réseau, équipement informatique.
- **Scènes / fonds libres** (~11) : arcade cyber 4 cartes, borne d’arcade, centre de commande néon, promenade néon, réception nocturne, toit campus sous l’orage, tunnel serveur néon (portail vers l’arène), 4 scènes arcade cyber, galerie des trophées, grande salle de duels, salle de jeu est, arène néon datacenter, arène rétro-tech après défaite, fond arcade de duel circuits, cafétéria campus, centre réseau écrans cyan.
- **Logos / icônes** : `Planche de logos rétro KERNEL KOMBAT II-2`, `Logo_rétro_KERNEL_KOMBAT_II_en_pixels-4`, kit UI pixel cyber, kit d’interface terminal 16 bits, icônes de combat, icônes de progression, icônes sociales.

## 4. À dessiner / à récupérer — rien de nouveau sur GAMMA au scan du 16/12 matin (SHA-256 vs Git, 0 fichier frais depuis le 15/12 21h)

- **Root Archmage — 5 planches manquantes, non présentes localement** (à récupérer dans la Bibliothèque, ne pas redessiner) : attaques magiques (36 sprites), marche RPG (24), réactions RPG (24), portraits (12), effets magiques (24). Tant qu’elles ne sont pas là, `root_archmage_atlas` / `root_archmage_world` restent des assets prêts non câblés (pas de `fighterId`, pas de déblocage inventé).
- **Root Tux secret** : pose **K.O. allongé** absente du stock local (repli actuel = affalé), à produire ou à récupérer.
- Identités distinctes préservées : Tux sorcier (mage violet) ≠ Root Tux secret (pingouin à auréole) ≠ Root Archmage (pingouin mage boss) ≠ pingouin barbu (bonus).
