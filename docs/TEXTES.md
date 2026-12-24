# KERNEL KOMBAT II — Textes du jeu

> Tous les textes que le joueur lit : tutoriel, personnages du monde, astuces, répliques des
> combattants, messages système. Les fins du mode Arcade sont dans `ARCADE.md`.
> Dans le code, ces textes vivent dans **un seul fichier** `src/shared/content/fr.json`
> (clé → texte), jamais en dur dans les composants : on pourra traduire plus tard.

## 1. Règles d'écriture

- **Tutoiement** partout, ton complice, humour geek **bienveillant**.
- On se moque des **logiciels et des clichés**, jamais des joueurs, ni des personnes réelles
  au-delà de la caricature affectueuse.
- **Court** : une bulle de dialogue = 2 lignes de 40 caractères maximum ; une astuce = 1 phrase.
- Les commandes citées doivent **vraiment marcher** dans le jeu (pack indiqué si besoin).
- Les clés de texte : `domaine.sous_domaine.nom` (ex. `npc.guide.hello_1`).
- `{pseudo}`, `{perso}`, `{n}` : variables remplacées par le jeu.

---

## 2. Tutoriel du premier combat

Proposé automatiquement à la **première partie** (solo ou en ligne), passable avec « Passer ».
Lieu : arène `openspace`. Adversaire : **le Mannequin** (un mannequin de crash-test en
t-shirt « HELLO WORLD », ne riposte pas, 60 PV). Guide : la voix de l'accueil (`npc.guide`).

| Étape | Texte affiché | Condition pour passer à la suite |
|---|---|---|
| 1 | « Bienvenue dans l'arène, {pseudo} ! Ici, pas de manette : **ton clavier est ton arme**. » | clic / Entrée |
| 2 | « Tape `ls` puis appuie sur **Entrée**. » | commande `ls` exécutée |
| 3 | « Pas mal ! Une commande simple, un petit coup. Maintenant, ajoute des **options** : `ls -la /var/log` » | commande avec option + cible |
| 4 | « Tu vois les étiquettes sous ton terminal ? Chaque morceau rapporte des points. Plus il y en a, plus ça cogne. » | clic |
| 5 | « Le secret des pros : le **pipe** `\|`. Essaie `ls -la /var/log \| grep auth` » | commande avec pipe |
| 6 | « Quatre étoiles ! 73 points d'un coup : les pipes et les commandes enchaînées valent cher. » | clic |
| 7 | « Remarque : pendant que tu tapes, chaque mot reconnu donne déjà un **petit coup**. Les rapides sont récompensés. » | clic |
| 8 | « Attention à la **surchauffe** : deux commandes d'affilée et ton terminal fume. Attends qu'il refroidisse. » | provoquer une surchauffe |
| 9 | « Besoin de souffler ? Les commandes de **supervision** (`top`, `free -h`, `df -h`) te soignent et te protègent. » | commande monitoring |
| 10 | « Ta jauge de **SUPER** est pleine ? Lance une commande à 3 étoiles ou plus pour déclencher ton coup spécial ! » | jauge remplie (le tuto la remplit) + commande ≥ 3★ |
| 11 | « Termine-le ! » | K.O. du mannequin |
| 12 | « Bravo, {pseudo}. Tu es prêt. Le vrai combat t'attend : en solo contre l'IA, ou en ligne contre de vrais admins. » | fin |

Variantes Windows (si le pack est Windows) : `dir`, `dir /s C:\Logs`, `dir /s C:\Logs \| findstr error`,
`systeminfo` (supervision).

---

## 3. Personnages du monde (PNJ)

Tous originaux, pas de personnes réelles.

### 3.1 Inès, l'hôtesse d'accueil (hall) — `npc.guide`
Stagiaire au badge « VISITEUR » épinglé à l'envers, très enthousiaste.

| Moment | Répliques (une au hasard) |
|---|---|
| Première visite | « Bienvenue au campus KERNEL ! Moi c'est Inès, de l'accueil. Enfin… stagiaire à l'accueil. » · « Les combats se passent aux tables, dans les salles autour. Assieds-toi et attends un adversaire ! » |
| Visites suivantes | « Re-bonjour {pseudo} ! Il y a {n} combats en cours, regarde l'écran derrière moi. » · « Tu cherches la salle d'arcade ? Couloir du bas, tu ne peux pas la rater, ça clignote. » · « On m'a dit de ne jamais taper `sudo` sans réfléchir. Je n'ai pas compris pourquoi, mais je retiens. » |
| Après une victoire | « J'ai vu ton combat sur l'écran ! Trop fort ! » |
| Après une défaite | « Pas grave, même les serveurs redémarrent parfois. » |
| Menu de l'aide | « Que veux-tu savoir ? » → *Comment on combat ?* · *Où sont les tables ?* · *C'est quoi le classement ?* · *Les règles de conduite* |

### 3.2 Gégé, l'agent d'entretien (couloir) — `npc.janitor`
Se promène avec sa serpillière, philosophe.

« Les câbles par terre, c'est pas moi qui les mets. » ·
« Trente ans que je nettoie des salles serveurs. J'en ai vu passer, des `rm -rf`. » ·
« Le carrelage, c'est comme un disque : faut le défragmenter de temps en temps. » ·
« Fais attention, c'est glissant. Comme une mise à jour un vendredi soir. »

### 3.3 Expresso-9000, le robot barista (cafétéria) — `npc.barista`
« Commande reçue. Café en cours de compilation… 12 %… » ·
« Erreur 418 : je suis une théière. Non, je plaisante, voilà ton café. » ·
« Le café, c'est le carburant de tout admin système. Le mien est en version stable. » ·
« Sucre ? Je n'ai pas les droits root sur le sucrier. »

### 3.4 Karim et Jo, les collègues de la cafétéria — `npc.tips_a`, `npc.tips_b`
Ils donnent les **astuces** de la § 4, une à chaque fois qu'on leur parle, en se coupant la parole :
« — Tu savais que… — Laisse-le, il sait déjà. — Bon, écoute quand même : {astuce} »

### 3.5 Sam, technicien de supervision (NOC) — `npc.noc`
« Chut, je surveille. » ·
« Ici c'est la table **classée**. Chaque victoire compte pour le classement. Pas de pression. » ·
« Tous les voyants sont verts. C'est ça qui m'inquiète. » ·
« Le pack Turbo Cisco ? Alterne commandes de ton camp et commandes Cisco : +25 %. »

### 3.6 M. Archive, gardien des trophées — `npc.trophies`
« Silence, s'il vous plaît. Ici reposent les légendes. » ·
« Le premier du classement en ce moment : {pseudo_top}. Respect. » ·
« Ta meilleure attaque : {n} dégâts. Pas encore de vitrine pour toi… mais ça viendra. »

### 3.7 Kernel, le chat de la salle Linux — `npc.cat`
Interaction : « Kernel dort sur la baie n°3. » · « Kernel ouvre un œil, puis le referme. » ·
« Kernel ronronne à la fréquence exacte du ventilateur. » ·
(rare) « Kernel a marché sur le clavier : `sssssssssssss`. »

### 3.8 Panneaux (`sign`)
| Où | Texte |
|---|---|
| Couloir, vers l'arcade | « SALLE D'ARCADE → Entraînement, mode Arcade, défi contre l'IA » |
| Couloir, vers le NOC | « NOC — TABLE CLASSÉE. Accès autorisé aux sysadmins confirmés (et aux autres aussi). » |
| Salle Linux | « Merci de ne pas nourrir le chat avec des câbles RJ45. » |
| Open space | « Pensez à verrouiller votre session (Windows + L). » |
| Cafétéria | « Machine à café en maintenance programmée. Programmée par qui ? Personne ne sait. » |
| Trophées | « Hall of Fame — les meilleurs admins du campus » |

---

## 4. Astuces (écrans de chargement, collègues, VS)

1. Le pipe `|` rapporte 14 points : c'est le meilleur ami de ton score.
2. `&&`, `||` et `;` enchaînent les commandes : 11 points chacun.
3. Deux commandes **différentes** dans une même ligne ? Bonus de 8 points.
4. Les options longues (`--force`) valent plus que les courtes (`-f`).
5. Une adresse IP, un port ou un chemin compte comme une **cible** : 8 points.
6. Les mots simples ne comptent que 4 fois maximum. Inutile de remplir ta ligne de bla-bla.
7. Répéter la même commande ? Elle frappe 35 % moins fort. Varie !
8. Deux commandes d'affilée = surchauffe. Tape bien, pas vite.
9. Si tu prends un coup, ta surchauffe est annulée : c'est le moment de contre-attaquer.
10. Les commandes de supervision (`top`, `free`, `df`, `Get-Process`) soignent et donnent un bouclier.
11. Chaque charge de bouclier réduit un coup de 30 %. Tu peux en stocker 3.
12. Jauge de super pleine + commande à 3 étoiles = super combo, +25 % de dégâts.
13. Chaque perso a un domaine fétiche : +15 % de dégâts dans ce domaine.
14. Linus adore les commandes système, Tux le réseau, Stallman le texte. Joue avec leurs forces.
15. Arch refroidit plus vite que les autres. Ninja, quoi.
16. Ballmer tape plus fort pendant la frappe : ses petits coups font 3 dégâts au lieu de 2.
17. Debian et Explorer soignent mieux que les autres avec la supervision.
18. Taper vite rapporte jusqu'à +22 % de dégâts.
19. Un guillemet pas fermé, et c'est l'erreur de syntaxe. Comme dans la vraie vie.
20. Une ligne qui finit par `|` est refusée : un pipe doit toujours mener quelque part.
21. En pack Turbo Cisco, alterne ton camp et Cisco : +25 % à chaque alternance.
22. `show ip interface brief` est une commande Cisco. Ici, c'est aussi une arme.
23. La flèche du haut rappelle ta commande précédente (en solo).
24. En solo, F1 appelle ton partenaire en renfort. Il revient au bout de 10 secondes.
25. Les petits coups pendant la frappe ne peuvent pas mettre K.O. : seule l'Entrée achève.
26. Une commande inconnue de ton camp ne fait rien. Vérifie ton pack de commandes !
27. `sudo` devant une commande ? +8 points. Avec de grands pouvoirs…
28. Une sous-commande `$(…)` vaut 14 points. Les experts adorent.
29. À la table classée du NOC, chaque victoire compte pour le classement.
30. Tu peux regarder un combat en cours : approche-toi de l'écran au-dessus d'une table.
31. Clavier AZERTY ? Le pipe s'obtient avec AltGr + 6.
32. Vraie vie : `rm -rf /` ne s'essaie JAMAIS sur une vraie machine. Ici, c'est pour de faux.

---

## 5. Répliques des combattants

Chaque perso a : une phrase d'**entrée**, trois phrases de **victoire** (une au hasard), une de
**défaite**, et des répliques spéciales contre certains rivaux.

| Perso | Entrée | Victoires | Défaite |
|---|---|---|---|
| **Linus** | « Parlez moins, montrez-moi le code. » | « NAK. » · « Ton code ne compile pas, et toi non plus. » · « Je ne garde que les patchs qui marchent. » | « …Je vais relire ça demain. » |
| **Tux** | « Que ton paquet atteigne sa cible sans perte. » | « Glissade réussie ! » · « Zéro paquet perdu. » · « Le froid conserve, l'open source aussi. » | « Mes plumes… en mode dégradé. » |
| **Stallman** | « Avant de commencer : on dit GNU/Linux. » | « La liberté a gagné. » · « Ce combat est désormais sous GPL. » · « Partage ta défaite, c'est la règle. » | « Même vaincu, mon code reste libre. » |
| **Red Hat** | « Politique Enforcing activée. » | « Accès refusé. Définitivement. » · « Tu n'avais pas le bon contexte SELinux. » · « Support entreprise inclus. » | « Passage en mode Permissive… » |
| **Arch** | « J'utilise Arch, au fait. » | « Mise à jour faite pendant ton tour. » · « Minimaliste. Efficace. » · « Le wiki avait la réponse. » | « Un paquet a cassé. Ça arrive. » |
| **Debian** | « La stabilité triomphe de la précipitation. » | « Version stable. » · « Testé pendant deux ans. Validé. » · « La patience est un paquet de base. » | « Je reviendrai… à la prochaine version stable. » |
| **Ballmer** | « DEVELOPERS! DEVELOPERS! DEVELOPERS! » | « JE! ADORE! CETTE! ENTREPRISE! » · « Une chaise de plus pour la collection ! » · « Woooo ! » | « …Quelqu'un a vu ma chaise ? » |
| **Clippy** | « On dirait que tu veux te battre. Besoin d'aide ? » | « Il semble que tu aies perdu. Voulez-vous un modèle de lettre d'excuse ? » · « Agrafé ! » · « Je reviens toujours. » | « Clippy a cessé de fonctionner. » |
| **BSOD** | « :( Ton combattant a rencontré un problème. » | « Collecte des informations d'erreur… 100 %. » · « Redémarrage de l'adversaire requis. » · « 0x0000007B. Tu peux chercher. » | « :) » |
| **Explorer** | « Chargement de la contre-attaque… 99 %… » | « Page chargée ! » · « Lent, mais toujours debout. » · « Compatible avec ta défaite depuis 1995. » | « Cette page ne peut pas être affichée. » |
| **Cortana** | « Analyse réseau terminée. » | « Je t'ai trouvé. Je trouve toujours. » · « Recherche : "comment gagner". Un résultat : moi. » · « Télémétrie envoyée. » | « Je n'ai pas compris. Peux-tu reformuler ? » |
| **Bill G8s** | « 640 Ko devraient suffire pour ce combat. » | « Tout ceci m'appartient désormais. » · « Licence de victoire : achetée. » · « Rien de personnel. Juste les affaires. » | « Impossible… Lancement de la mise à jour 2 sur 4 782… » |

### Répliques de rivalité (avant le combat, sur l'écran VS)

| Duel | Réplique |
|---|---|
| Linus vs Bill G8s | Linus : « Toi. Enfin. » — G8s : « Monsieur Linux. Vous n'êtes qu'une passade. » |
| Stallman vs Ballmer | Stallman : « Le logiciel doit être libre ! » — Ballmer : « LES DÉVELOPPEURS DOIVENT ÊTRE PAYÉS ! » |
| Tux vs Clippy | Clippy : « On dirait que tu es un pingouin. Besoin d'aide ? » — Tux : « Non. » |
| Arch vs n'importe qui | Arch : « Tu savais que j'utilise Arch ? » — l'autre : « …Oui. Tout le monde sait. » |
| Debian vs BSOD | BSOD : « :( » — Debian : « Respire. Tout va bien se passer. » |
| Red Hat vs Explorer | Red Hat : « Ton certificat a expiré. » — Explorer : « Continuer quand même (non recommandé) ? » |
| Cortana vs Tux | Cortana : « Je peux t'aider à trouver le chemin. » — Tux : « J'ai `traceroute`, merci. » |
| Linus vs Stallman *(rivaux, Arcade)* | Stallman : « C'est GNU/Linux. » — Linus : « C'est Linux. » — Stallman : « GNU/… » — Linus : « FIGHT. » |
| Arch vs Debian *(rivaux)* | Arch : « Ta version a deux ans. » — Debian : « Et elle n'a jamais planté. » |
| Red Hat vs Tux *(rivaux)* | Red Hat : « Signe ce contrat de support. » — Tux : « Je suis une mascotte, je n'ai pas de mains. » |
| Clippy vs Cortana *(rivaux)* | Clippy : « J'étais là avant toi. » — Cortana : « Et tu as été désinstallé. » |
| BSOD vs Explorer *(rivaux)* | Explorer : « C'est toi qui m'as fait planter ! » — BSOD : « :( Non, c'est toi. » |
| Ballmer vs Bill G8s *(rivaux)* | Ballmer : « C'EST MOI LE PATRON ! » — G8s : « Relis ton contrat. » |
| Miroir (même perso) | « Encore une branche qui a divergé… » |

---

## 6. Messages système

| Clé | Texte |
|---|---|
| `table.free` | LIBRE — assieds-toi pour jouer |
| `table.waiting` | EN ATTENTE D'UN ADVERSAIRE |
| `table.countdown` | Combat dans {n}… |
| `table.fight` | COMBAT EN COURS — Action pour regarder |
| `table.result` | {gagnant} gagne {score} ! |
| `table.queue_join` | Tu es dans la file : position {n} |
| `table.queue_next` | C'est à toi ! Assieds-toi. |
| `battle.round` / `battle.final` | ROUND {n} — FIGHT! / FINAL ROUND — FIGHT! |
| `battle.ko` / `battle.time` / `battle.perfect` | K.O.! / TIME OVER! / PERFECT! |
| `battle.paused` | {pseudo} a perdu la connexion… reprise dans {n} s |
| `battle.forfeit` | {pseudo} ne revient pas : victoire par forfait. |
| `battle.syntax` | SYNTAX ERR — {raison} |
| `battle.overheat` | SURCHAUFFE ! Refroidissement… |
| `world.enter` | {pseudo} est arrivé dans le campus. |
| `world.win_notice` | {gagnant} a battu {perdant} à la table {table} ! |
| `net.reconnecting` | Connexion perdue… reconnexion en cours |
| `net.protocol` | Nouvelle version du jeu disponible : recharge la page. |
| `net.replaced` | Ton compte s'est connecté ailleurs. |
| `auth.bad_login` | Pseudo ou mot de passe incorrect. |
| `auth.too_many` | Trop de tentatives. Réessaie dans {n} minutes. |
| `auth.banned` | Compte suspendu jusqu'au {date}. Motif : {motif} |
| `mod.muted` | Tu es muet jusqu'à {heure}. Motif : {motif} |
| `mod.warned` | Avertissement de la modération : {message} |
| `mod.*`, `conduct.*`, autres `auth.*` | réponses des commandes, menu d'un joueur et règles de conduite (`MODERATION.md`) : textes complets dans `fr.json` |
| `maintenance` | Maintenance dans {n} minutes. Termine ton combat ! |
| `error.generic` | Oups, kernel panic. Réessaie dans un instant. |
