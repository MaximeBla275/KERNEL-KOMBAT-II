# Point génération d'images — 17/12/2026

Scan par empreinte SHA-256 (blob git) du dossier de transfert
`Desktop\Fond ecran\` vs **toutes** les branches distantes + worktrees.

## ✅ Déjà intégré dans le jeu (deploy/coolify @ c6f6c78 + branche salon 17/12)

- Tilesets 32 px : `hall`, `park`, `central_building`, `cathedrale`, `eau_quai` (48×32 tuiles chacun, PNG opaque + .tsj)
- Props : `props_monde`, `props_parc` (16/12) + **`salon_architecture` / `salon_accessoires` / `salon_atelier`** (24 tags nommés chacune) + **façade `batiment_salon`** (24 pièces) — wiring salon `central_hall` + façade sur `park` (branche `tache/salon-batiment-17dec`)
- 12 combattants (atlas arène 128 px + salon), 7 avatars joueurs chibi, PNJ, borne arcade, HUD, écrans, stages, VFX, pingouin barbu
- 4 musiques MP3 × 2 variantes (A/B) + volume réglable
- Cartes : hall, linux_lab, park, central_hall (salon), arena, temple/cathedrale Linux+Windows, aventure ×3

## 📥 Arrivé mais PAS encore importé (fichiers INEDIT dans le dossier de transfert, racine `KERNEL-KOMBAT-II/`)

| Fichier | Piste |
|---|---|
| `Planche de sprites d'attaques pixel art-10.png` | attaques (boss/secret ?) |
| `Réactions pixel art de Kernel Kombat II-6.png` | réactions RPG (Root Archmage ?) |
| `Effets magiques pixel art en quatre séquences-12.png` | effets magiques (Root Archmage) |
| `Douze expressions d'un combattant pixel art-4.png` | portraits 12 (Root Archmage ?) |
| `Sprites de marche pixel art 6×4-8.png` | marche RPG 24 (Root Archmage ?) |
| `Animation KO du pingouin pixel art-2.png` | **K.O. allongé Root Tux / pingouin** |
| `Planche de sprites d'une cathédrale gothique-7.png` | cathédrale (tuiles ou props) |
| `Sprites d'un intérieur gothique en pixel art-5.png` | intérieur cathédrale |
| `Sanctuaire Linux _ planche de sprites-11.png` | temple linux |
| `Planche de sprites d'une mine cybernétique-2.png` + `24 sprites de mines transparents-3.png` | donjon mine (nouveau ?) |
| `Planche de sprites pixel art du parc-1.png` | parc (props ou tuiles) |
| `Sprites forestiers rétro pour RPG-1.png` | forêt RPG (aventure) |
| `Sprites pixel art d'une arène néon-9.png` | arène néon |
| `Planche de sprites RPG bleu argent-13.png` | perso RPG bleu/argent |
| `Gemini_Generated_Image_fd7c0b055d53bc86.jpeg` + (1)(2)(3) | 4 variantes d'une même scène |
| `Gemini_Generated_Image_53ca91fbb277b19a.jpeg`, `Gemini_Generated_Image_6a5635f5c7a43e30.png` + (1) | scènes diverses |

→ À trier par SHA-256 à l'import (`tools/import_planches.py`), originaux conservés, sources dans `assets-src/`.

## 🎯 Encore à générer (voir `docs/ORDRE-PLANCHES-MONDE-2026-12-17.md`)

1. **Parc** : tileset riche 48×32 (herbe ×2, herbe haute, allées pavées, eau animée, pont, clôtures/portail bloquants, arbres 2×2, rochers, fontaine) + props (fontaine 2×2, arbre complet 2×3, portail 3×2, statues, bancs, réverbères)
2. **Bâtiment central** : tileset riche (moquette, parquet, tapis, murs pierre, fenêtres, porte, estrade 3 niveaux, gradins, néons animés, enseigne ARENA) + props (table de duel 6×3, estrade arène 8×5)
3. **Temples Linux/Windows** : 1 planche opaque chacun (dalles, colonnes, vitraux, icône camp) + props autel/statue
4. **Cathédrales** : 1 planche opaque chacune (nef, piliers gothiques, orgue, vitraux animés, rosace) + props orgue/autel majeur — *reporté, planches gothiques déjà arrivées ci-dessus*
5. **Root Archmage** (secret, non sélectionnable) : attaques 36, marche 24, réactions 24, portraits 12, effets 24 — *des planches "attaques/réactions/effets/expressions/marche" viennent d'arriver (tableau ci-dessus), à vérifier au contenu*
6. **Root Tux secret** : K.O. allongé — *`Animation KO du pingouin-2.png` arrivé, à vérifier*
7. **Avatars joueurs** supplémentaires (optionnel) : fiche 4×2@384×512 + marche 6×4@256 + assise 6×2@362 + borne 6×2@362

## Rappel des conventions (ordre 17/12)

PNG 1536×1024 · **transparent alpha préféré**, magenta pur rgb(255,0,255) accepté (keyé à l'import) · props = 6×4 cases 256×256 ancre bas-centre (128,236) · tilesets = PNG opaque 32×32 (48×32 par planche) · 1 planche = 1 fichier nommé, déposé dans le sous-dossier du thème.
