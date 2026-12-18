# KERNEL KOMBAT II — Format des cartes du monde (Tiled)

> Les salles se dessinent dans **Tiled** (gratuit, mapeditor.org) et s'enregistrent en JSON (`.tmj`).
> Le client les affiche, le serveur les lit pour les collisions, portes et tables.
> **Respecter exactement les noms ci-dessous** : le code les cherche par leur nom.

## 1. Réglages de chaque carte

| Réglage | Valeur |
|---|---|
| Orientation | orthogonale |
| Taille des tuiles | **32 × 32 px** |
| Format de calque | CSV ou Base64 non compressé |
| Fichier | `public/assets/maps/<roomId>.tmj` (ex. `linux_lab.tmj`) |
| Tilesets | **externes** (`.tsj`) dans `public/assets/maps/tilesets/`, image PNG à côté |
| Propriétés de la carte | `roomId` (texte), `displayName` (texte, ex. « Salle Linux »), `music` (texte, ex. `linux_lab`) |

Taille indicative d'une salle : 30 × 20 tuiles (960 × 640 px). Le hall peut être plus grand.

## 2. Calques (de bas en haut)

| Nom du calque | Type | Contenu |
|---|---|---|
| `ground` | tuiles | sol |
| `ground_detail` | tuiles | tapis, câbles, taches |
| `walls` | tuiles | murs, bas des meubles |
| `furniture` | tuiles | meubles dessinés **derrière** les joueurs |
| `above` | tuiles | ce qui passe **devant** les joueurs (haut des murs, plafonniers, haut des baies) |
| `collision` | tuiles | **une seule tuile « bloquée »** (n'importe laquelle) posée partout où on ne passe pas ; calque masqué dans le jeu |
| `objects` | objets | portes, tables, sièges, spawns, PNJ, objets utilisables (§ 3) |

Alternative acceptée : au lieu du calque `collision`, la propriété booléenne `collides = true` sur les
tuiles du tileset (le serveur accepte les deux).

## 3. Objets du calque `objects`

Chaque objet a un **Type** (champ « Class » dans Tiled récent) et des **propriétés personnalisées**.

| Type | Forme | Propriétés obligatoires | Rôle |
|---|---|---|---|
| `spawn` | point | `spawnId` (texte) | point d'arrivée ; `spawnId = "default"` obligatoire dans `hall` |
| `door` | rectangle | `doorId`, `targetRoom`, `targetSpawn` | zone qui fait changer de salle |
| `table` | rectangle | `tableId` (ex. `linux_lab:1`), `kind` (`free`/`ranked`/`bot`), `stageId` (facultatif : décor imposé) | emprise de la table |
| `seat` | point | `tableId`, `side` (1 ou 2), `facing` (`left`/`right`) | siège ; exactement 2 par table (1 pour `bot`) |
| `table_screen` | rectangle | `tableId` | écran au-dessus de la table (état, score) |
| `npc` | point | `npcId`, `sprite`, `dialog` (clé de texte), `facing` | personnage non joueur |
| `arcade` | rectangle | `mode` (`arcade`/`versus`/`training`) | borne qui lance le solo |
| `board` | rectangle | `board` (`leaderboard`/`live_matches`) | panneau d'affichage |
| `sign` | rectangle | `text` | panneau à lire (Action) |
| `ambient` | point | `sound` | son d'ambiance localisé (ventilateurs, café) |

Règles vérifiées automatiquement (tâche D3) :
- chaque `door.targetRoom` existe et contient un `spawn` avec `spawnId = door.targetSpawn` ;
- chaque `table` a ses `seat` (2, ou 1 pour `bot`) et un `table_screen` ;
- aucun `spawn` ni `seat` sur une case de collision ;
- tous les `tableId` sont uniques dans tout le monde.

## 4. Les 7 salles à produire

| `roomId` | Taille indicative (tuiles) | Portes vers | Tables | Objets particuliers |
|---|---|---|---|---|
| `hall` | 36 × 24 | linux_lab, redmond_office, trophies, couloir (`corridor`) | — | spawn `default` (devant l'ascenseur), PNJ guide, `board live_matches` |
| `linux_lab` | 30 × 20 | hall | `linux_lab:1`, `linux_lab:2` (free) | baies serveur animées |
| `redmond_office` | 30 × 20 | hall | `redmond_office:1`, `redmond_office:2` (free) | bureaux, fenêtres |
| `corridor` | 40 × 8 | hall, cafeteria, noc, arcade | — | panneaux `sign` |
| `noc` | 28 × 18 | corridor | `noc:1` (ranked) | murs d'écrans |
| `arcade` | 28 × 18 | corridor | `arcade:1` (bot) | 3 bornes `arcade` (arcade, versus, training) |
| `cafeteria` | 26 × 16 | corridor | — | 2 PNJ astuces, machine à café `ambient` |
| `trophies` | 24 × 16 | hall | — | `board leaderboard`, vitrines |

## 5. Tilesets à dessiner (32 × 32, voir aussi `SPRITES.md` § 7)

| Tileset | Contenu |
|---|---|
| `base_interior` | sols (moquette, carrelage, lino), murs, plinthes, portes, fenêtres, escaliers |
| `tech` | baies serveurs (LED animées), câbles, bureaux, écrans, claviers, imprimantes |
| `linux_theme` | posters pingouins, néons verts, tapis terminal |
| `windows_theme` | moquette bleue, cloisons d'open space, plantes en pot, fenêtres à 4 carreaux |
| `noc_theme` | murs d'écrans de supervision, consoles, baies Cisco |
| `arcade_theme` | bornes, moquette à motifs, néons |
| `cafeteria_theme` | comptoir, machine à café, distributeur, tables, canapés |
| `trophies_theme` | vitrines, statues, tapis rouge, coupes |
| `combat_table` | table de combat (6 × 3 tuiles), sièges gamer, écran de table |

Tuiles animées (LED, écrans, néons) : utiliser l'éditeur d'animation de tuiles de Tiled ; Phaser les lit.

---

## 8. Monde étendu « Parc » (16/12)

Voir **`docs/FORMAT-MONDE-PARC-2026-12-16.md`** : parc extérieur, bâtiment central (salon `central_hall` + arène `arena`), temple Linux / temple Windows et leurs cathédrales. 7 nouveaux `roomId` ajoutés à l'enum `RoomId` (protocole) ; salles = simples fichiers `.tmj` + tilesets 32 px (`collides=true` préféré au calque collision). Outils : `tools/make_tileset.py` (planche → PNG+TSJ+revue), `tools/validate_world.py` (graphe des salles), `tools/import_planches.py` (import GAMMA par SHA-256 → `assets-src/`). Tests : `tests/worldFormat.test.ts`.

### Objets de nourriture en ligne

`food_shop` : point de comptoir, propriété texte `foodId`.
`food_pickup` : point de ramassage, propriétés texte `foodId` et `item` (ID du catalogue dans `src/shared/world/food.ts`).
Chaque `foodId` est unique dans le monde et ne doit pas être recyclé : il sert à mémoriser le ramassage sur le compte. Placer les points sur des cases praticables.
