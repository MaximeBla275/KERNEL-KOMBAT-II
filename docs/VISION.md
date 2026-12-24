# KERNEL KOMBAT II — Vision du jeu (document de conception)

> Document de référence. En cas de doute sur « ce qu'on veut », c'est ce fichier qui fait foi.
> Les autres docs disent **comment** le faire.

## 1. Le jeu en une phrase

Un **monde en ligne vu de dessus, style RPG 16/32 bits**, où l'on se promène entre plusieurs salles
d'un campus informatique ; on s'assoit à une **table de combat** face à un autre joueur et le
combat démarre : un **jeu de combat arcade où chaque commande shell tapée est une attaque**.
On peut aussi jouer **seul** contre l'IA.

Inspiration visuelle : les RPG japonais 16/32 bits (vue de dessus, personnages en « chibi »,
tuiles colorées, menus en fenêtres bleues). **Tous les graphismes sont originaux** : on ne
reprend ni sprites, ni tuiles, ni musiques, ni personnages d'un jeu existant.

## 2. Parcours du joueur

```mermaid
flowchart TD
  A[Lancement] --> B[Intro<br/>BIOS → GRUB → camps → logo]
  B --> C[Écran titre<br/>PRESS START]
  C --> D{Menu}
  D -->|JOUER EN LIGNE| E[Connexion / inscription<br/>+ choix du perso]
  D -->|SOLO HORS LIGNE| S[Mode solo<br/>sans compte]
  E --> F[Arrivée dans le Hall<br/>le perso sort de l'ascenseur]
  F --> G[Se promener entre les salles<br/>chat, émotes, voir les combats]
  G -->|s'asseoir à une table| H{2 joueurs assis ?}
  H -->|oui| I[Compte à rebours 3-2-1]
  I --> J[Écran VS → combat]
  J --> K[Résultat → retour à la table]
  K --> G
  H -->|non, attendre| G
  G -->|borne d'arcade| S2[Solo / entraînement<br/>depuis le monde]
  S2 --> G
  G -->|regarder une table| W[Mode spectateur]
  W --> G
```

## 3. Le monde : le campus « KERNEL »

Un bâtiment de plusieurs salles reliées par des portes. Changer de salle = fondu au noir court
(comme dans les RPG). Chaque salle a son ambiance, sa musique et ses tables.

| Salle | Ambiance | Contenu | Tables |
|---|---|---|---|
| **Hall d'accueil** (`hall`) | ascenseur, accueil, grande baie vitrée | point d'arrivée, **PNJ guide** (explique le jeu), panneau des combats en cours, tableau des scores | 0 |
| **Salle Linux** (`linux_lab`) | serveurs, néons verts, posters de pingouins | tables de combat libres | 2 |
| **Open space Redmond** (`redmond_office`) | bureaux, moquette bleue, fenêtres | tables de combat libres | 2 |
| **NOC / salle Cisco** (`noc`) | baies réseau, écrans de supervision, câbles | table **classée** (compte dans le classement) | 1 |
| **Salle d'arcade** (`arcade`) | bornes, lumières, moquette à motifs | bornes **SOLO / ARCADE / ENTRAÎNEMENT** (lancent le solo sans quitter le monde), table « défi contre l'IA » | 1 (vs IA) |
| **Cafétéria** (`cafeteria`) | machine à café, distributeur, canapés | zone calme pour discuter, PNJ qui donnent des astuces de commandes | 0 |
| **Salle des trophées** (`trophies`) | vitrines, statues des persos | classement, profils, historique des matchs | 0 |

Plan d'ensemble (indicatif) :

```
            [ Salle des trophées ]
                     |
[ Salle Linux ] — [ HALL ] — [ Open space Redmond ]
                     |
   [ Cafétéria ] — [ Couloir ] — [ NOC / Cisco ]
                     |
             [ Salle d'arcade ]
```

### 3.1 Les tables de combat
- Une table = **2 sièges** (P1 à gauche, P2 à droite) + un écran au-dessus qui montre l'état
  (libre / en attente / combat en cours / résultat).
- **S'asseoir** : marcher jusqu'au siège et appuyer sur Action (ou cliquer).
- **2 joueurs assis → compte à rebours 3 s → combat.** Se lever pendant le compte à rebours l'annule.
- **File d'attente** : un 3ᵉ joueur peut appuyer sur Action près de la table pour « prendre la suite » ;
  le gagnant reste, le perdant cède sa place (règle arcade, désactivable par table).
- **Spectateurs** : appuyer sur Action devant l'écran de la table → on regarde le combat.
  Les joueurs autour de la table voient des bulles « ⚔ » et entendent les coups (son atténué).
- Types de table : `free` (normale), `ranked` (classée), `bot` (contre l'IA, 1 siège).

### 3.2 Ce qu'on peut faire dans le monde
| Action | Touche (clavier) | Remarque |
|---|---|---|
| Marcher | flèches / ZQSD | 4 directions, collisions avec murs et meubles |
| Courir | Maj | |
| Action (s'asseoir, parler, regarder, borne) | Espace / Entrée | |
| Chat | T | bulle au-dessus du perso + fenêtre de chat de la salle |
| Émotes | 1 à 4 | salut, rage, rire, GG |
| Menu (profil, options, quitter) | Échap | fenêtre style RPG |
| Clic sur le sol | souris | déplacement jusqu'au point (chemin simple) |

Détail des touches (AZERTY / QWERTY), téléphones et accessibilité : `CONTROLES.md`.

### 3.3 Règles du monde
- Les joueurs **ne se bloquent pas** entre eux (on se traverse), seuls les murs et meubles bloquent.
- Le chat est **par salle** (+ messages système globaux : « X a gagné à la table Linux 1 »).
- Un joueur est dans **une seule salle** à la fois ; le serveur n'envoie que ce qui concerne sa salle.
- Capacité visée : 50 joueurs connectés, 20 par salle, 7 tables.

## 4. Le combat (inchangé dans l'esprit)

- 2 combattants côte à côte façon jeu de combat 2D (arène 480 × 240, vue de côté).
- Chaque joueur a son **terminal** : il tape une commande, chaque mot valide donne un petit coup
  (« jab »), **Entrée** lance l'attaque. Plus la commande est riche (options, pipes, cibles), plus
  le coup est fort (1 à 4 étoiles). Commandes Linux, Windows, Cisco.
- Jauge de super, surchauffe après 2 commandes d'affilée, boucliers, 2 rounds gagnants, 99 s.
- Le serveur calcule tout (le client ne fait qu'afficher).

## 5. Le solo

Deux portes d'entrée, **le même moteur** :
- **Hors ligne** depuis le menu titre : aucun compte, rien n'est envoyé au serveur.
- **Depuis le monde** via les bornes d'arcade : même jeu, mais les records sont enregistrés sur le compte.

Modes solo : **Arcade** (enchaîner les adversaires du camp opposé jusqu'au boss Bill Gates),
**Combat libre** (choix des 2 persos et du décor), **Entraînement** (mannequin, détail des points).

## 6. Personnages

12 combattants parodiques, 2 camps :
- **Linux** : Linus, Tux, Stallman, Red Hat, Arch, Debian
- **Windows** : Ballmer, Clippy, BSOD, Explorer, Cortana, **Bill Gates (boss)**

Le perso choisi à l'inscription est aussi **l'avatar dans le monde** (version chibi vue de dessus).

## 7. Ce qui rend le jeu « béton »

- Une **intro** qui en met plein la vue (voir `SPRITES.md` § 2).
- Chaque perso **entre en scène, attaque et gagne à sa façon**.
- Le monde est **vivant** : PNJ, objets animés, combats visibles de loin, musique par salle.
- **Zéro triche** possible sur les dégâts (serveur qui fait autorité).
- **Reconnexion** sans perdre son combat après une micro-coupure.
- Déployé en un seul service sur Coolify : `https://www.kernel-kombat-ii.duckdns.org`.
