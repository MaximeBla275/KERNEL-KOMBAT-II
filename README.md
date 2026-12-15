<p align="center">
  <img src="docs/assets/banniere.svg" alt="KERNEL KOMBAT II — le jeu de combat où ton clavier est ton arme" width="100%">
</p>

# 🥊 KERNEL KOMBAT II — Sysadmin Edition

**Le jeu de combat où ton clavier est ton arme.** Linux contre Windows, en pixel art 16 bits : chaque commande que tu tapes devient une attaque.

`ls` fait une pichenette. `sudo nmap -sV -p 22,80 10.0.0.1 | grep open` envoie ton adversaire au tapis. Plus ta commande est riche (options, cibles, tuyaux `|`), plus le coup fait mal. Le jeu connaît les commandes **Linux**, **Windows (PowerShell / cmd)** et **Cisco IOS**.

C'est né d'une envie simple : **réviser ses commandes d'admin système sans s'ennuyer**, et se chambrer entre camarades de formation. Il paraît qu'on retient mieux `ip route` quand ça fait tomber Clippy.

> 🛠️ La version la plus récente se construit sur la branche [`integration/demo-en-ligne`](https://github.com/propann/KERNEL-KOMBAT-II/tree/integration/demo-en-ligne), avec les captures du jeu et toute la documentation.

## 🎮 Les règles en bref

- **Tape, valide, frappe** : chaque mot reconnu compte, la commande entière part en attaque quand tu appuies sur Entrée.
- **Deux commandes d'affilée et ton terminal surchauffe.** Il faut choisir ses coups plutôt que mitrailler (comme en vrai, d'ailleurs).
- **Une jauge de super** se remplit à chaque attaque ; pleine, une belle commande déclenche le coup spécial de ton personnage.
- **99 secondes par round, 2 rounds gagnants.**

## 🐧 Les combattants

Douze caricatures affectueuses de l'informatique, en deux camps.

| Camp Linux | Style | Camp Windows | Style |
|---|---|---|---|
| **Linus** | Kernel Rage, poings de feu | **Ballmer** | « DEVELOPERS! », crie et lance des chaises |
| **Tux** | Mage du réseau | **Clippy** | Trombone mécha à lames |
| **Stallman** | Éclairs de la GPL | **BSOD** | Entité écran bleu |
| **Red Hat** | Agent SELinux de l'ombre | **Explorer** | Paladin au sablier |
| **Arch** | Ninja minimaliste (« btw ») | **Cortana** | Hologramme au laser |
| **Debian** | Moine de la stabilité | **Bill Gates** | Le boss final, en exosquelette |

## 🧰 Dans les coulisses

| Sujet | Concrètement |
|---|---|
| **Un vrai jeu en réseau** | Un seul serveur sert le jeu, l'API et le WebSocket du multijoueur, sur **un seul port** |
| **Anti-triche** | En ligne, **c'est le serveur qui calcule les dégâts**, pas le navigateur du joueur |
| **Conteneur et déploiement** | `Dockerfile` prêt, déploiement sur **Coolify** derrière un proxy HTTPS, vérification de santé (`/api/health`), volume persistant pour les comptes ([COOLIFY.md](COOLIFY.md)) |
| **Un analyseur de commandes** | Il découpe chaque commande (programme, options, cibles, tuyaux) et la note, pour trois systèmes différents |

## 🚀 Le lancer chez soi

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```bash
git clone https://github.com/propann/KERNEL-KOMBAT-II.git
cd KERNEL-KOMBAT-II
npm install
npm run dev          # puis ouvrir http://localhost:3000
```

Pour jouer à plusieurs sur le même réseau, les autres ouvrent `http://<adresse-de-ton-PC>:3000`.

## 📍 Où en est le projet

Honnêtement :

- ✅ le combat, l'analyse des commandes, le solo et le multijoueur fonctionnent ;
- 🟠 les sprites sont une première version, ils vont être refaits ;
- 🟠 il reste des réglages de sécurité avant une ouverture large ;
- ❌ pas encore de tests automatiques.

## ⚠️ Avertissement

KERNEL KOMBAT II est une **parodie** faite par et pour des passionnés d'informatique. Les personnages sont des caricatures ; le jeu n'est affilié à aucune des personnes, entreprises ou projets évoqués (Linux, Debian, Red Hat, Arch Linux, Microsoft, Windows…), dont les noms et marques appartiennent à leurs propriétaires.

<div align="center"><sub>Fait avec des commandes, du café et beaucoup de <code>sudo</code>.</sub></div>
