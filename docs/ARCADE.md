# KERNEL KOMBAT II — Le mode Arcade

> Le cœur du solo : enchaîner les adversaires du camp opposé jusqu'au boss, comme dans une
> borne d'arcade. Disponible hors ligne (menu titre) et depuis les bornes de la salle d'arcade
> (records enregistrés sur le compte). Règles de combat : `GAMEPLAY.md`.

## 1. Déroulé d'une partie

```mermaid
flowchart LR
  A[Choix du perso<br/>+ pack de commandes] --> M1[Combat 1] --> M2[Combat 2] --> M3[Combat 3]
  M3 --> B[Niveau bonus<br/>Rack 42U]
  B --> M4[Combat 4] --> M5[Combat 5] --> R[Rival] --> BOSS[Boss final]
  BOSS --> F[Fin du perso<br/>+ crédits]
  M1 & M2 & M3 & M4 & M5 & R & BOSS -.défaite.-> C{Continuer ?<br/>10..0}
  C -->|oui| M1b[on rejoue le même combat]
  C -->|non| GO[Game Over<br/>score enregistré]
```

7 combats + 1 niveau bonus. Chaque combat : 2 rounds gagnants, chrono 99 s.

## 2. Ordre des adversaires

### Joueur du camp Linux (Linus, Tux, Stallman, Red Hat, Arch, Debian)

| # | Adversaire | Arène | Pourquoi là |
|---|---|---|---|
| 1 | Clippy | Open space | facile, apprend à gérer les petits coups rapides |
| 2 | Explorer | Open space | lent et résistant : apprend à faire mal |
| 3 | Cortana | Salle serveurs | rapide, réseau |
| — | **Bonus : Rack Windows 42U** | Rack | |
| 4 | BSOD | Salle Cisco *(nouvelle arène)* | remplit vite sa jauge de super |
| 5 | Ballmer | Cathédrale de Redmond | agressif, gros coups pendant la frappe |
| 6 | **Rival** (voir § 3) | Cathédrale de Redmond | |
| 7 | **Bill G8s** (boss) | Toit du campus *(nouvelle arène)*, nuit d'orage | phase 2 à 50 % de vie |

### Joueur du camp Windows (Ballmer, Clippy, BSOD, Explorer, Cortana, Bill G8s)

| # | Adversaire | Arène |
|---|---|---|
| 1 | Debian | Open space |
| 2 | Red Hat | Open space |
| 3 | Tux | Salle serveurs |
| — | **Bonus : Rack Linux 42U** (même règle, habillage Linux) | Rack |
| 4 | Arch | Salle Cisco |
| 5 | Stallman | Salle serveurs |
| 6 | **Rival** | Salle serveurs |
| 7 | **Linus « Kernel Panic »** (boss) : version boss de Linus, plus grande, en flammes, bonus ×1,12 sur tout comme Bill G8s | Toit du campus |

Les adversaires étant toujours dans le camp d'en face, on ne s'affronte jamais soi-même.
Bill G8s jouable suit le parcours Windows : son boss final est donc Linus « Kernel Panic ».

## 3. Les rivaux (combat 6)

Les combats 1 à 5 épuisent déjà les 5 adversaires non-boss du camp d'en face. Le rival vient donc
**de son propre camp** : la guerre fratricide avant le boss. Réplique spéciale sur l'écran VS
(`TEXTES.md` § 5).

| Perso joué | Rival | Le fond de l'affaire |
|---|---|---|
| Linus | Stallman | « Linux » ou « GNU/Linux » ? |
| Stallman | Linus | idem, dans l'autre sens |
| Arch | Debian | mise à jour continue contre version stable |
| Debian | Arch | idem |
| Red Hat | Tux | l'entreprise contre la mascotte libre |
| Tux | Red Hat | idem |
| Clippy | Cortana | l'ancien assistant contre le nouveau |
| Cortana | Clippy | idem |
| BSOD | Explorer | qui a planté le premier ? |
| Explorer | BSOD | idem |
| Ballmer | Bill G8s (version normale, pas le boss) | qui est le vrai patron ? |
| Bill G8s | Ballmer | idem |

## 4. Montée de la difficulté

| Combat | Niveau IA | Vitesse de frappe IA | Pause entre 2 commandes | PV de l'IA | Commandes de l'IA |
|---|---|---|---|---|---|
| 1 | `intern` | 1 caractère / 220 ms | 2,4 s | 100 % | 1-2★, se trompe 1 fois sur 5 |
| 2 | `intern` | 200 ms | 2,2 s | 100 % | 1-2★, se trompe 1 fois sur 6 |
| 3 | `sysadmin` | 170 ms | 1,9 s | 100 % | 2-3★ |
| 4 | `sysadmin` | 150 ms | 1,7 s | 105 % | 2-3★, utilise la supervision quand elle a < 40 % de vie |
| 5 | `sysadmin` | 140 ms | 1,6 s | 110 % | 2-4★ |
| 6 (rival) | `guru` | 125 ms | 1,5 s | 115 % | 3-4★, garde son super pour le finir |
| 7 (boss) | `guru` | 110 ms | 1,3 s | 130 % | 3-4★ ; **phase 2** à 50 % : frappe 15 % plus vite, attaque spéciale de boss toutes les 20 s |

Le réglage de difficulté du menu (Facile / Normal / Difficile) décale tout le tableau :
Facile = −20 % de vitesse et de PV pour l'IA, Difficile = +15 %.

## 5. Le niveau bonus : « Rack 42U »

Repris du mode existant `bonus_rack`. Un rack de serveurs géant à faire tomber en **30 secondes** :

- chaque commande valide endommage le rack selon ses dégâts ;
- les commandes **4★** font sauter un serveur entier (animation + son) ;
- la surchauffe est désactivée : on tape aussi vite qu'on peut ;
- résultat : **pourcentage détruit** → bonus de score (100 % = « RACK DOWN! » + 20 000 points).

## 6. Le score

| Action | Points |
|---|---|
| Dégâts infligés | × 10 |
| Temps restant à la fin du round gagné | × 50 par seconde |
| Round sans prendre de dégâts | **PERFECT** + 5 000 |
| Coup 4★ | + 500 chacun |
| Super combo réussi | + 1 000 |
| Combat gagné sans surchauffe | + 1 000 |
| Aucune erreur de syntaxe pendant le combat | + 1 500 |
| Niveau bonus | % détruit × 200 |
| Boss battu sans continuer | + 50 000 |

**Continuer** : 3 crédits par partie. Continuer remet le score à 0 (règle d'arcade : le record
ne compte que d'une traite). Le score est enregistré à la fin (Game Over ou fin du mode).

## 7. Récompenses

| Exploit | Récompense |
|---|---|
| Finir le mode Arcade avec un perso | sa **fin** débloquée (visible dans la salle des trophées) + titre « Champion {perso} » pour le profil |
| Le finir avec les 12 | titre « Root », couleur de pseudo dorée |
| Le finir en Difficile sans continuer | titre « Kernel », statue de son perso dans la salle des trophées |
| Score dans le top 10 | nom sur le tableau des scores de la salle d'arcade |
| PERFECT contre le boss | titre « Zero Day » |

## 8. Les 12 fins

Une illustration (480 × 270, `SPRITES.md` § 10) + quelques lignes de texte qui défilent.

**Linus** — Le boss vaincu, Linus rentre chez lui, ouvre sa boîte mail et trouve 4 000 patchs en
attente. Il soupire, se fait un café et répond au premier : « Non. » Le noyau est entre de bonnes mains.

**Tux** — Tux plante un drapeau sur le toit du campus. Dans le monde entier, les serveurs se
mettent à ronronner. On dit que le pingouin n'a jamais aimé le chaud ; il ne le dira à personne,
mais ce soir, il a eu chaud.

**Stallman** — Stallman monte sur la tour, prend le micro et commence un discours sur la liberté
du logiciel. Il dure encore. Les spectateurs, émus, ont fini par apporter des sandwichs.

**Red Hat** — Le chapeau rouge se pose sur le bureau du boss. Un nouveau contrat de support est
signé : vingt ans, mises à jour comprises. L'agent disparaît dans l'ombre. Il reviendra pour la
version suivante.

**Arch** — Arch a gagné. Il le mentionne dans les dix secondes, puis met à jour son système.
Trois paquets cassent. Il les répare en sifflotant. C'était, au fond, le vrai combat.

**Debian** — Debian s'assoit sur le toit et médite jusqu'au lever du soleil. Il ne célèbre pas sa
victoire tout de suite : il la teste d'abord pendant deux ans, puis la déclare stable.

**Ballmer** — Ballmer saute sur la scène, il transpire, il crie, il danse. Le public crie avec lui.
Le lendemain, on ne retrouve plus aucune chaise dans tout le campus. Personne n'ose demander.

**Clippy** — Clippy est de retour. Sur tous les écrans du monde, une petite fenêtre s'ouvre :
« On dirait que vous avez été vaincu. Voulez-vous de l'aide ? » Cette fois, personne ne la ferme.

**BSOD** — L'écran bleu s'étend, d'écran en écran, jusqu'au dernier. Puis, pour la première fois
de son existence, BSOD affiche un smiley qui sourit. Le monde redémarre, un peu plus serein.

**Explorer** — Explorer brandit le sablier. La victoire s'affiche… lentement… 97 %… 98 %… 99 %…
Elle s'affichera. Il est patient. Il a toujours été patient.

**Cortana** — Cortana analyse le combat, l'adversaire, la planète. Conclusion : elle est la
meilleure. Elle envoie le rapport de télémétrie à tout le monde, en copie, et en majuscules.

**Bill G8s** — Le dernier pingouin tombé, Bill G8s contemple la ville depuis son exosquelette.
Tout lui appartient. Il ouvre un tableur pour compter. La tâche lui prend plusieurs vies.
Il trouve ça très satisfaisant.

**Linus « Kernel Panic »** (fin commune du boss Linux, montrée aux joueurs Windows après la leur) —
Les flammes s'éteignent. Linus se relève, essuie ses lunettes et dit : « Bon match. Mais ton code
est toujours mauvais. » Il tend la main. Cette fois, on la serre.

## 9. État du code (tâche J3)

Jouable depuis Solo rapide → **Mode Arcade**. Logique dans `src/shared/arcadeRun/`, écrans dans
`src/components/arcadeRun/`. À ne pas confondre avec `src/shared/arcade/`, la borne « Command Arcade ».

### Précisions prises là où ce document ne tranche pas

| Sujet | Règle codée |
|---|---|
| Règles du combat | fixes pendant une partie : 99 s, 140 PV pour le joueur, surchauffe après 2 commandes, vitesse × 1. Les réglages du combat libre ne s'appliquent pas |
| Pack de l'IA | celui de son camp, sans Cisco |
| « Se trompe 1 fois sur 5 » | une commande entière sur cinq est refusée par le parser |
| Facile et Difficile | la vitesse agit sur la frappe et sur les pauses |
| Pause de l'IA | la surchauffe s'ajoute : après 2 commandes sans être touchée, l'IA attend 2,8 s même si sa pause est plus courte |
| Supervision (combat 4) | sous 40 % de vie et sans bouclier actif ; avec un bouclier, elle attaque |
| Super du rival | jauge pleine, il joue des commandes de 1-2★ jusqu'à ce qu'un coup 4★ mette K.O. |
| Attaque spéciale du boss | jauge de super remplie, puis commande 4★ tapée : un super combo normal du moteur. La première part dès l'entrée en phase 2, qui se rejoue à chaque round |
| Dégâts comptés au score | PV réellement perdus par l'adversaire |
| Combat perdu | ses dégâts, 4★, supers et rounds gagnés comptent ; les bonus « sans surchauffe » et « sans erreur » exigent la victoire |
| Match nul | compte comme une défaite |
| Fin du chrono | le round va à celui qui garde la plus grande part de ses PV : 70/140 perd contre 100/182 |
| Partie quittée ou page rechargée | gardée sur l'appareil ; le combat ou le bonus interrompu se rejoue depuis son début |

### Écarts et manques

- **Arènes** : la salle Cisco utilise la salle serveurs, le toit du campus utilise la cathédrale de
  Redmond. L'écran VS et l'arène affichent le nom du décor réellement utilisé. Pas de nuit d'orage.
- **Linus « Kernel Panic »** : son nom, ses PV, sa phase 2 et son bonus × 1,12 sont là ; il garde les
  images de Linus, sans la taille ni les flammes.
- **Fins** : portrait du perso à la place des illustrations, texte fixe, pas de crédits (aucun texte fourni).
- **Rack Linux** : textes et couleurs du rack changés ; le décor derrière reste celui du rack Windows.
- **Récompenses (§ 7)** : seules les fins vues et les 10 meilleurs scores sont gardés, sur l'appareil.
  Titres, pseudo doré, statue, salle des trophées et tableau de la salle d'arcade ne sont pas livrés :
  ils demandent un compte.
- **Bornes du monde** : le parcours ne s'y lance pas encore (tâche F2).
