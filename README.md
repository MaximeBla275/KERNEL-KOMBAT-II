<div align="center">

<img src="docs/assets/banniere.svg" alt="KERNEL KOMBAT II — Sysadmin Edition" width="100%">

# KERNEL KOMBAT II
### Sysadmin Edition

**Le jeu de combat où ton clavier est ton arme.**
Linux contre Windows, en pixel art 16 bits : chaque commande que tu tapes devient une attaque.

[Comment on joue](#comment-on-joue) · [Les combattants](#les-combattants) · [Lancer le jeu](#lancer-le-jeu) · [Où on va](#où-on-va) · [Documentation](#documentation)

</div>

---

**[▶ Jouer en ligne](https://www.kernel-kombat-ii.duckdns.org)**, sans rien installer. Le solo ne demande pas de compte.

## L'idée

Tu connais les jeux de combat d'arcade : deux personnages face à face, des barres de vie, des
coups spéciaux, « ROUND 1 — FIGHT! ». Ici, pas de manette : **tu tapes des commandes**.

`ls` fait une pichenette. `sudo nmap -sV -p 22,80 10.0.0.1 | grep open` envoie ton adversaire
au tapis. Plus ta commande est riche (options, cibles, pipes), plus le coup fait mal.
Le jeu connaît les commandes **Linux**, **Windows (PowerShell / cmd)** et **Cisco IOS**.

C'est né d'une envie simple : réviser ses commandes d'admin système sans s'ennuyer, et se
chambrer entre camarades de formation.

## Comment on joue

<img src="docs/images/combat.jpg" alt="Capture d'un combat : Linus contre Ballmer dans la salle serveurs" width="100%">

<sub>Capture réelle du jeu : Linus (camp Linux) contre Ballmer (camp Windows), dans la salle serveurs.</sub>

Chaque joueur a son **terminal**. Pendant que tu tapes, chaque mot reconnu donne un petit coup
rapide ; quand tu appuies sur **Entrée**, la commande entière part en attaque. Sur la capture
ci-dessus, la commande en cours se décompose comme ça :

| Morceau | `sudo` | `nmap` | `-sV` | `-p` | `22,80` | `10.0.0.1` | `\|` | `grep` | `open` | 2 commandes différentes |
|---|---|---|---|---|---|---|---|---|---|---|
| Points | +8 | +25 | +5 | +5 | +3 | +8 | +14 | +20 | +3 | +8 |

**99 points → 49 dégâts, 4 étoiles, attaque de type réseau.** Le détail du calcul est dans [`docs/GAMEPLAY.md`](docs/GAMEPLAY.md).

Le reste des règles en bref :

- **Deux commandes d'affilée et ton terminal surchauffe** : quelques secondes sans pouvoir attaquer.
  Il faut donc choisir ses coups plutôt que mitrailler.
- **Une jauge de super** se remplit à chaque attaque ; pleine, une commande de 3 étoiles ou plus
  déclenche le super coup de ton personnage.
- **Les boucliers** amortissent les coups, **les commandes répétées** frappent moins fort,
  **chaque perso a son domaine fétiche** (réseau, système, texte ou supervision) qui le rend plus fort.
- **99 secondes par round, 2 rounds gagnants.**

<img src="docs/images/selection.jpg" alt="Écran de sélection des personnages" width="100%">

<sub>L'écran de sélection en jeu : 12 combattants, et le choix des commandes (Linux, Windows, Cisco ou un mélange).</sub>

## Les combattants

Douze caricatures affectueuses de l'informatique, en deux camps.

<img src="docs/images/combattants.png" alt="Les 12 combattants tels qu'ils apparaissent en jeu" width="100%">

| Camp Linux | Style | Camp Windows | Style |
|---|---|---|---|
| **Linus** | Kernel Rage — poings de feu | **Ballmer** | « DEVELOPERS! » — crie et lance des chaises |
| **Tux** | Mage du réseau | **Clippy** | Trombone mécha à lames |
| **Stallman** | Éclairs de la GPL | **BSOD** | Entité écran bleu |
| **Red Hat** | Agent SELinux de l'ombre | **Explorer** | Paladin au sablier |
| **Arch** | Ninja minimaliste (« btw ») | **Cortana** | Hologramme au laser |
| **Debian** | Moine de la stabilité | **Bill Gates** | Le boss final, en exosquelette |

Et quatre arènes pour se battre : la cathédrale de Redmond, l'open space, la salle serveurs et
le rack Windows (niveau bonus).

<img src="docs/images/decors.jpg" alt="Les quatre arènes" width="100%">

## Deux façons de jouer

| | **Solo** | **En ligne** |
|---|---|---|
| Compte | aucun | pseudo + mot de passe |
| Adversaire | l'IA (3 niveaux) ou un ami sur le même clavier | d'autres joueurs, ou l'IA |
| Où | tout se passe dans ton navigateur | sur le serveur du jeu |
| En plus | — | salon avec chat, on s'assoit à la table pour combattre, les autres peuvent regarder |

En ligne, **c'est le serveur qui calcule les dégâts** : impossible de tricher en trafiquant son navigateur.

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) (version 22 ou plus récente).

```bash
git clone https://github.com/propann/KERNEL-KOMBAT-II.git
cd KERNEL-KOMBAT-II
npm install
npm run dev
```

Puis ouvrir **http://localhost:3000**. Pour jouer à plusieurs sur le même réseau, les autres
ouvrent `http://<adresse-de-ton-PC>:3000`.

| Commande | Ce qu'elle fait |
|---|---|
| `npm run dev` | lance le jeu en mode développement |
| `npm run build` | prépare la version de production dans `dist/` |
| `npm start` | lance le serveur (en production : `NODE_ENV=production`) |
| `npm run lint` | vérifie le code TypeScript |

**En ligne**, le jeu tourne en un seul petit service sur Coolify (le `Dockerfile` est prêt).
Les réglages sont expliqués dans [`COOLIFY.md`](COOLIFY.md) et [`docs/RESEAU.md`](docs/RESEAU.md).

## Où on va

Le jeu fonctionne déjà en solo et en ligne. La suite, c'est de transformer le salon en **un vrai
petit monde vu de dessus**, façon RPG 16/32 bits : on se connecte, on sort de l'ascenseur dans le
hall d'un campus informatique, on se promène entre plusieurs salles (salle Linux, open space
Redmond, salle réseau, salle d'arcade, cafétéria…), et **quand deux joueurs s'assoient à une table,
le combat commence**.

<img src="public/assets/screens/lobby.jpg" alt="Maquette du salon vu de dessus" width="100%">

<sub>Maquette d'ambiance du salon (image de travail, pas encore le jeu).</sub>

Au programme aussi : une vraie intro, une entrée en scène et un super coup uniques pour chaque
personnage, des sprites refaits proprement, un mode Arcade complet jusqu'au boss, un classement.

Tout est détaillé dans la [feuille de route](docs/FEUILLE_DE_ROUTE.md).

## Où en est le projet

Honnêtement :

- ✅ le combat, l'analyse des commandes, le solo et le multijoueur fonctionnent ;
- 🟠 les sprites sont une première version, de qualité inégale, et certains personnages changent
  d'apparence d'une image à l'autre : ils vont être refaits ;
- 🟠 il reste des réglages de sécurité à faire avant une ouverture large ;
- ✅ plus de 600 tests automatiques, lancés à chaque PR ;
- 🟠 le monde en ligne est jouable (Root Café, parc, routes, duels à table) et continue de s'enrichir.

La liste complète est dans [`docs/CORRECTIONS.md`](docs/CORRECTIONS.md).

## Documentation

| Document | Contenu |
|---|---|
| [Vision](docs/VISION.md) | ce qu'on veut construire, le parcours du joueur, les salles |
| [Règles du jeu](docs/GAMEPLAY.md) | le calcul exact des points, des étoiles et des dégâts, les personnages |
| [Feuille de route](docs/FEUILLE_DE_ROUTE.md) | les grandes étapes |
| [Tâches](docs/TACHES.md) | le travail découpé, avec ce qui doit marcher à la fin de chaque tâche |
| [Architecture](docs/ARCHITECTURE.md) | comment le code est (et sera) organisé |
| [Réseau](docs/RESEAU.md) · [Protocole v2](docs/PROTOCOLE_V2.md) | le multijoueur, le déploiement |
| [Cartes](docs/CARTES.md) | comment dessiner les salles du monde (Tiled) |
| [Charte graphique](docs/CHARTE_GRAPHIQUE.md) · [Sprites](docs/SPRITES.md) · [Prompts](docs/PROMPTS.md) | le style, la liste des images à faire, les prompts pour les générer |
| [Sons](docs/SONS.md) | musiques, bruitages et voix à produire |
| [Arcade](docs/ARCADE.md) · [Textes](docs/TEXTES.md) | le mode Arcade et ses fins, tous les textes du jeu |
| [Contrôles](docs/CONTROLES.md) | clavier AZERTY / QWERTY, téléphone, accessibilité |
| [Modération](docs/MODERATION.md) · [Données personnelles](docs/DONNEES_PERSONNELLES.md) | règles de conduite, sanctions, ce qu'on garde sur les joueurs |
| [Corrections](docs/CORRECTIONS.md) | tout ce qui reste à corriger |

Tu veux contribuer (humain ou IA de code) ? Commence par [`CLAUDE.md`](CLAUDE.md) : il explique
les règles de travail du dépôt.

## Avertissement

KERNEL KOMBAT II est une **parodie** faite par et pour des passionnés d'informatique.
Les personnages sont des caricatures ; le jeu n'est affilié à aucune des personnes, entreprises
ou projets évoqués (Linux, Debian, Red Hat, Arch Linux, Microsoft, Windows…), dont les noms et
marques appartiennent à leurs propriétaires.

<div align="center">
<sub>Fait avec des commandes, du café et beaucoup de <code>sudo</code>.</sub>
</div>
