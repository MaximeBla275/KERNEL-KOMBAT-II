# KERNEL KOMBAT II — Règles du jeu (gameplay)

> Les règles **telles qu'elles sont codées aujourd'hui** (`src/engine/commandParser.ts`,
> `server.ts`, `BattleArena.tsx`), relevées le 15/12/2026. Quand une règle change dans le code,
> elle change ici. Les écarts entre solo et en ligne sont signalés par ⚠.

## 1. Le principe

Chaque joueur a un **terminal**. Il tape une commande :
- **pendant la frappe**, chaque nouveau mot reconnu donne un petit coup (« jab ») ;
- en appuyant sur **Entrée**, la commande entière est analysée et devient une **attaque**.

La force de l'attaque dépend de **la richesse de la commande** (points de tokens), du
**personnage**, de la **vitesse de frappe** et de quelques bonus/malus.

## 2. Les packs de commandes (« shell »)

| Pack | Commandes acceptées | Invite affichée |
|---|---|---|
| `linux` | Bash / outils Linux (~360 entrées) | `root@linux:~$` |
| `linux_turbo` | Linux + Cisco IOS (~55 entrées) | `root@linux-ios#` |
| `windows` | CMD + PowerShell (~110 entrées, + commandes communes comme `ping`, `ssh`, `git`) | `PS C:\>` |
| `windows_turbo` | Windows + Cisco IOS | `PS C:\ios#` |

Chaque commande connue a : un **OS** (linux, windows, cisco), un **domaine** (network, system,
text, monitoring) et un **niveau** de 1 à 4 (`tier`). Les listes sont dans
`src/data/linuxCommands.ts` et `src/data/multiOsCommands.ts`.

⚠ Les descriptions des packs affichées en jeu annoncent « 270+ » et « 140+ » commandes : chiffres
à mettre à jour (voir `CORRECTIONS.md`).

## 3. Les points de chaque morceau (tokens)

La commande est découpée comme le ferait un vrai shell (guillemets, `$( )`, opérateurs gardés entiers).

| Morceau | Exemple | Points |
|---|---|---|
| Commande reconnue (`bin`) | `ls` (niveau 1) … `iptables` (niveau 4) | **10 + 5 × niveau** → 15 / 20 / 25 / 30 |
| Commande inconnue | `zzz` | 0 |
| Préfixe de privilège | `sudo`, `doas`, `runas`, `nohup`, `time`, `no` (suivi d'une commande) | 8 |
| Pipe | `\|` | 14 |
| Enchaînement | `&&`, `\|\|`, `;` | 11 |
| Redirection | `>`, `>>`, `<`, `2>&1` | 8 |
| Sous-commande | `$(pgrep -f zombie)` | 14 |
| Option longue | `--force` | 7 |
| Option courte ou Windows | `-la`, `/all`, `-ComputerName` | 5 |
| Expression | `'regex'`, `"texte"`, `{ bloc }`, `$var` | 9 |
| Cible | IP `10.0.0.1`, port `:443`, chemin `/var/log` ou `C:\`, interface Cisco `Gi0/1` | 8 |
| Argument simple | `open`, `22,80` | 3 (**4 maximum comptés**, contre le remplissage) |
| Bonus « plusieurs commandes » | chaque commande **différente** en plus de la première | +8 |

**Commande refusée** (aucun dégât, « SYNTAX ERR ») si : aucune commande reconnue dans le pack,
guillemet non fermé, ou commande qui se termine par `|`, `&&` ou `||`.

## 4. Les étoiles (1 à 4)

| Étoiles | Condition (la première vraie l'emporte) |
|---|---|
| ★★★★ | total ≥ 68 points, **ou** au moins 2 pipes et 3 commandes différentes |
| ★★★ | total ≥ 44, **ou** au moins 1 pipe / enchaînement, **ou** 2 commandes différentes |
| ★★ | total ≥ 24 |
| ★ | sinon |

Le domaine de l'attaque = celui de la première commande, sauf si une commande suivante a un
niveau plus élevé (elle impose alors son domaine et son OS).

## 5. Des points aux dégâts

1. **Base** = arrondi(5 + total × 0,42), bornée entre **8 et 44**.
2. **Domaine monitoring** : l'attaque devient défensive — base × 0,58 (minimum 6),
   **+2 charges de bouclier** et **soin de 8 PV** (12 pour Debian et Explorer).
3. Multiplicateurs :

| Multiplicateur | Valeur |
|---|---|
| Attaque du perso | 0,8 + 0,032 × stat d'attaque (stat 7 → ×1,02 ; stat 10 → ×1,12) |
| Affinité (domaine fétiche du perso) | ×1,15 — le boss Gates a ×1,12 sur **tout** |
| Vitesse de frappe | ≥ 3,8 car./s : +7 % · ≥ 6 : +14 % · ≥ 9,5 : +22 % |
| Turbo Cisco (alterner OS du camp ↔ Cisco en pack turbo) | ×1,25 |
| Répétition (même commande qu'une des 2 dernières) | ×0,65 |
| Super prêt (jauge à 100) et commande ≥ 3★ | ×1,25 |

4. **Dégâts finaux** bornés entre **5 et 60**.

Le nom du coup dépend de l'OS, du domaine et des étoiles (ex. Linux + réseau + 4★ =
« HYPER BGP CANNON! », Windows + système + 4★ = « CRITICAL BSOD CRASH! »).
Liste complète : `MOVE_NAMES` dans `commandParser.ts`.

### Exemple détaillé (capture du README)

Linus (attaque 10, affinité système), pack Linux :
`sudo nmap -sV -p 22,80 10.0.0.1 | grep open`

| `sudo` | `nmap` (niv. 3) | `-sV` | `-p` | `22,80` | `10.0.0.1` | `\|` | `grep` (niv. 2) | `open` | 2 commandes différentes |
|---|---|---|---|---|---|---|---|---|---|
| 8 | 25 | 5 | 5 | 3 | 8 | 14 | 20 | 3 | +8 |

Total **99** → ★★★★ → base 5 + 99 × 0,42 = 46,6 → bornée à **44** → × 1,12 (attaque de Linus)
→ **49 dégâts**. Domaine réseau (celui de `nmap`) : pas d'affinité pour Linus.

## 6. Pendant la frappe : les jabs

- Chaque fois que la commande en cours gagne un **nouveau mot valide** (après un espace ou un `|`),
  l'adversaire perd **2 PV** (3 avec Ballmer).
- Un jab **ne peut pas mettre K.O.** (laisse au moins 1 PV) : seule l'Entrée achève.
- Pas de jab en surchauffe.

## 7. Rythme du combat

| Règle | En ligne (serveur) | Solo |
|---|---|---|
| PV de départ | 140 | réglable : 100 / 140 / 200 |
| Chrono | 99 s | réglable : 60 / 99 / infini |
| Rounds gagnants | 2 | 2 |
| Surchauffe | après **2** commandes d'affilée : bloqué 2,8 s (Arch : 2,1 s) ; réglable en solo (2 / 3 / illimité) | idem (même moteur `rules.ts`) |
| Contre | être touché remet à zéro sa propre série et sa surchauffe | idem |
| Bouclier | max 3 charges ; chaque charge réduit un coup de 30 % | idem |
| Super | +14 + 5 × étoiles par commande ; à 100 avec une commande ≥ 3★ → super combo, jauge remise à 0 | idem |
| Fin du chrono | le round va au joueur qui garde la plus grande **part** de ses PV (PV restants ÷ PV max) ; avec des PV max égaux, c'est celui qui a le plus de PV | idem ; seule l'IA du mode Arcade a des PV max différents |
| Égalité au chrono | round nul, match nul après 3 rounds sans 2 victoires (`winnerSide: 'draw'`) | idem |
| Assist (renfort) | — | **F1** : le partenaire attaque (14 dégâts), recharge 10 s ⚠ absent en ligne |
| Vitesse du jeu | ×1 | réglable ×1 / ×1,25 / ×1,5 |

Le moteur de règles commun (`src/shared/combat/rules.ts`, tâches C3 à C5) est en place : solo et en ligne donnent les mêmes dégâts. Reste ⚠ : l'assist F1 n'existe qu'en solo.

## 8. Les personnages

| Perso | Camp | Att. | Déf. | Vit. | Spé. | Domaine fétiche | Particularité | Partenaire d'assist |
|---|---|---|---|---|---|---|---|---|
| Linus | Linux | 10 | 7 | 8 | 9 | système | — | Tux |
| Tux | Linux | 8 | 7 | 8 | 10 | réseau | — | Linus |
| Stallman | Linux | 8 | 8 | 6 | 10 | texte | — | Debian |
| Red Hat | Linux | 9 | 8 | 8 | 8 | système | — | Arch |
| Arch | Linux | 8 | 5 | 10 | 9 | texte | surchauffe 2,1 s au lieu de 2,7 s (en ligne) | Red Hat |
| Debian | Linux | 7 | 10 | 6 | 8 | monitoring | soin 12 au lieu de 8 | Stallman |
| Ballmer | Windows | 10 | 6 | 9 | 8 | système | jabs à 3 dégâts | Gates |
| Clippy | Windows | 7 | 6 | 10 | 8 | texte | — | Explorer |
| BSOD | Windows | 9 | 6 | 8 | 10 | réseau | — | Cortana |
| Explorer | Windows | 7 | 10 | 5 | 7 | monitoring | soin 12 au lieu de 8 | Clippy |
| Cortana | Windows | 8 | 7 | 9 | 9 | réseau | — | BSOD |
| **Bill Gates** (boss) | Windows | 9 | 9 | 8 | 10 | réseau | bonus ×1,12 sur tous les domaines | Ballmer |

⚠ Seule la stat **Attaque** sert dans le calcul. Défense, Vitesse et Spécial sont affichées mais
**pas encore utilisées** ; les descriptions en jeu promettent des effets (« +10 % PV max » pour Debian,
« +15 % PV max » pour Explorer, « surcharge de jauge » pour BSOD…) qui **ne sont pas codés**.
À trancher : les coder ou corriger les textes (noté dans `CORRECTIONS.md`).

## 9. L'IA (bot)

- Choisit une commande dans une liste selon le pack et le niveau (`getCpuCommandPool`) :
  `intern` (commandes simples : `ls -la /var/log`, `ipconfig /all`…), `sysadmin`, `guru`
  (longues commandes à pipes).
- Tape caractère par caractère (on voit sa commande se construire), puis valide.
- En ligne : 1 caractère / 140 ms, pause 1,7 s entre deux commandes, niveau `sysadmin` fixe.
- En solo : vitesse et pause dépendent du niveau choisi.

## 10. Idées d'équilibrage à surveiller

- Le plafond de base (44) est atteint dès ~93 points : au-delà, une commande plus longue
  n'apporte que les étoiles/le super. C'est voulu (éviter les commandes interminables), à garder.
- Les arguments simples sont plafonnés à 4 : remplir une commande de mots inutiles ne paie pas.
- Le monitoring soigne et protège mais tape moins : bon pour Debian/Explorer, à tester en ligne.
- Le bonus de vitesse en ligne ne doit dépendre que de la mesure **du serveur** (tâche B2).
