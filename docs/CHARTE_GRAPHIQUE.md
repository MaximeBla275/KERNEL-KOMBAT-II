# KERNEL KOMBAT II — Charte graphique (« la trame »)

> Toute image du jeu ou du site doit respecter cette page. Les prompts de génération
> (`PROMPTS.md`) reprennent ces règles mot pour mot.
> Références visuelles qui font foi : `public/assets/screens/title.jpg` (site / titre) et
> `public/assets/screens/lobby.jpg` (monde vu de dessus).

## 1. L'identité en 5 mots

**Arcade 16 bits · néon · terminal · Linux contre Windows · humour geek.**

- Pixel art net (pas de flou, pas de dégradé lisse), contours sombres, éclairage néon.
- Deux camps toujours **lisibles par la couleur** : Linux = vert/ambre, Windows = bleu/rouge.
- Fond d'interface : **bleu nuit avec une grille** façon écran de supervision.
- Partout des clins d'œil informatiques : invites `>_`, commandes, LED, câbles, écrans.

## 2. Couleurs

### 2.1 Interface (site, menus, HUD)

| Rôle | Couleur | Hex |
|---|---|---|
| Fond principal | bleu nuit | `#0B1420` |
| Fond des panneaux | bleu ardoise | `#13233A` |
| Lignes de grille | bleu acier sombre | `#1E3450` |
| Bordures de panneaux | acier | `#3E5C7E` |
| Texte principal | blanc cassé | `#E8EEF5` |
| Texte secondaire | gris bleuté | `#9FB3C8` |
| **Bouton principal** (créer un compte, combattre) | orange-rouge néon | `#F0532A` (lueur `#FF8A4C`) |
| **Bouton secondaire** (se connecter, regarder) | cyan néon | `#1FB6E8` (lueur `#7FE0FF`) |
| Action « jouer / valider » | vert terminal | `#4ADE80` |
| Mise en avant (INSERT COIN, titres, or) | jaune arcade | `#FACC15` |
| Danger / erreur | rouge | `#EF4444` |

### 2.2 Les deux camps

| Camp | Couleurs dominantes | Matières / ambiance |
|---|---|---|
| **Linux** | vert `#22C55E` / `#4ADE80`, ambre `#F59E0B`, bois chaud `#8B5A2B`, brique `#7A3B2E` | bois, brique, plantes, néons verts, terminaux verts, open source « fait main » |
| **Windows** | bleu `#2563EB` / `#38BDF8`, rouge `#DC2626`, marbre `#E5E7EB`, moquette bleue `#1E3A8A` | marbre, verre, moquette bleue, cuir, open space corporate, lumière froide |
| Neutre / arène | acier `#3E5C7E`, néon cyan + orange | métal, LED, salle serveurs |

### 2.3 Couleurs des domaines de commande (déjà dans le code)

| Domaine | Couleur |
|---|---|
| network (réseau) | cyan `#22D3EE` |
| system (système) | orange `#FB923C` |
| text (texte) | violet `#C084FC` |
| monitoring | vert `#4ADE80` |

## 3. Typographies

| Usage | Police (gratuite, Google Fonts) | Remarque |
|---|---|---|
| Logo, gros titres, bannières de combat | **Press Start 2P** | déjà utilisée ; en capitales |
| Boutons, menus, étiquettes | **Pixelify Sans** (ou Silkscreen) | capitales, gras |
| Terminal, commandes tapées, chat | **VT323** | monospace |
| Texte long (règles, profil) | **Pixelify Sans** normal | ≥ 16 px à l'écran |

Le **logo « KERNEL KOMBAT II »** : lettres pixel épaisses, « KERNEL » en dégradé vert chromé,
« KOMBAT II » en dégradé rouge-orange chromé, contour sombre, étincelles. C'est une **image**, pas du texte.

## 4. Pixel art — règles

| Règle | Valeur |
|---|---|
| Style | 16 bits arcade (combat) / RPG 16-32 bits vu de dessus (monde) |
| Contour | 1 px, couleur sombre de la teinte (pas de noir pur partout) |
| Lumière | en haut à gauche ; reflets néon colorés selon le camp |
| Ombrage | 3 à 4 tons par matière, pas de dégradé lisse, pas de flou |
| Anti-aliasing | aucun sur les bords extérieurs |
| Palette | 32 couleurs max par perso, 64 par tileset |
| Agrandissement | toujours par multiple entier (×2, ×3, ×4), jamais de lissage |
| Fond des sprites | transparent dans le jeu ; **magenta `#FF00FF`** pendant la génération (facile à enlever) |

## 5. Les personnages — fiche modèle obligatoire

Chaque perso a **une fiche de référence** (`public/assets/ref/<perso>_ref.png`) : vue de face, de
profil, de dos, 3 expressions, palette de 16-32 couleurs. **Aucun sprite n'est fait avant que la
fiche soit validée.** Toutes les générations s'appuient dessus (image de référence + description fixe
de `PROMPTS.md` § 3).

Ton : **caricatures affectueuses**, jamais méchantes ni réalistes. Pas de logo officiel exact :
on évoque (pingouin, fenêtre à 4 carreaux, spirale) sans copier.

⚠ Incohérence actuelle : Linus a deux looks (écran titre : t-shirt vert, lunettes, cheveux ;
planche de sprites : crâne rasé, survêtement noir). **Décision à prendre** — conseil : garder
le look de l'écran titre (plus reconnaissable) et réserver les flammes à ses attaques.

## 6. Interface et site

- **Panneaux** : fond `#13233A` semi-opaque, bordure acier 2 px, coins coupés à 45° (2 px),
  fine lueur intérieure.
- **Boutons** : rectangle à coins coupés, bordure claire 2 px, lueur néon extérieure, texte en
  capitales Pixelify Sans, sous-titre entre crochets `[ ... ]` en petit. 4 états : normal, survol
  (plus lumineux, lueur plus large), appuyé (décalé de 2 px vers le bas, lueur réduite), désactivé (gris, sans lueur).
- **Étiquettes** (`INSERT COIN`, `ARCADE EDITION`, `RANKED`) : cadre fin, texte coloré, fond sombre.
- **Fond de page** : bleu nuit + grille de 64 px, légère perspective au centre (sol d'arène).
- **Icônes** : 16 × 16 ou 24 × 24, pixel art, 2-3 couleurs.
- **Fenêtres RPG** (dans le monde : dialogues, menu Échap) : même famille que les panneaux, avec
  le curseur « main » pixel pour la sélection.

## 7. Monde vu de dessus

- Vue ¾ du dessus, tuiles 32 × 32, persos chibi (~32 × 48) à grosse tête.
- Côté Linux chaleureux (bois, brique, vert), côté Windows froid et brillant (marbre, bleu).
- Beaucoup de détails « vivants » : LED qui clignotent, écrans animés, plantes, câbles, tasses.
- Voir `lobby.jpg` : c'est l'ambiance visée (en plusieurs salles séparées).

## 8. À ne jamais faire

- Copier un sprite, une tuile, un logo ou un personnage d'un jeu existant.
- Mélanger les styles (pas de 3D, pas de rendu peinture, pas de photo).
- Du texte dans les sprites de personnages (le texte est ajouté par le jeu).
- Du flou, des ombres portées douces, des dégradés lisses.
- Le JPG pour un sprite (uniquement pour les grands fonds sans transparence).
