# KERNEL KOMBAT II — Modération et administration

> Dès qu'il y a des comptes et un chat ouverts sur Internet, il faut pouvoir **calmer, faire taire
> ou exclure** quelqu'un, et le faire **vite**, depuis le jeu, sans toucher au serveur.
> Aujourd'hui (v1) : **aucun outil**. Le chat est seulement limité en longueur (140 caractères) et
> en débit (1 message toutes les 450 ms). Ce document décrit ce qu'il faut construire.

## 1. Les rôles

| Rôle | Qui | Peut |
|---|---|---|
| `player` | tout le monde | jouer, discuter, signaler, ignorer quelqu'un |
| `moderator` | personnes de confiance (camarades, formateur) | tout ce qui suit sauf gérer les rôles |
| `admin` | toi | tout, y compris nommer des modérateurs et annoncer une maintenance |

Le rôle est stocké sur le compte (`role`), jamais envoyé par le client. Le premier admin est
défini par une variable d'environnement `ADMIN_USERNAMES=pseudo1,pseudo2` (lue au démarrage).

## 2. Ce que chaque joueur peut faire seul

| Action | Comment | Effet |
|---|---|---|
| **Ignorer** | clic sur le joueur → « Ignorer » | ses messages et bulles disparaissent **pour moi seulement** ; liste gardée sur mon compte |
| **Signaler** | clic sur le joueur → « Signaler » + motif (insultes, triche, pseudo choquant, spam, autre) | le serveur enregistre le signalement avec les **20 derniers messages** de la salle ; les modérateurs connectés sont prévenus |
| **Couper le chat** | menu Options → « Chat : désactivé / amis seulement / tout le monde » | confort personnel |
| **Masquer les bulles** | menu Options | idem |

## 3. Les sanctions

| Sanction | Durée | Effet | Qui |
|---|---|---|---|
| **Avertissement** | — | message privé en rouge « Avertissement de la modération : … » | modérateur |
| **Muet** | 5 min / 1 h / 24 h / définitif | ne peut plus écrire ni faire d'émotes ; voit un bandeau « Vous êtes muet jusqu'à 14:32 » | modérateur |
| **Expulsion** | immédiate | déconnecté, peut revenir | modérateur |
| **Bannissement** | 1 j / 7 j / définitif | connexion refusée avec le motif et la date de fin | modérateur (définitif : admin) |
| **Renommage forcé** | — | pseudo remplacé par `joueur_1234`, doit en choisir un autre à la connexion | modérateur |
| **Annulation d'un match** | — | le match ne compte pas dans le classement (triche, abandon arrangé) | admin |

Chaque sanction est **enregistrée** (qui, quoi, quand, pourquoi) dans le journal de modération.

## 4. Commandes de modération (tapées dans le chat)

Thème oblige, la modération se fait **en ligne de commande** dans le chat :

| Commande | Rôle requis | Exemple |
|---|---|---|
| `/help` | tous | liste des commandes autorisées pour mon rôle |
| `/ignore <pseudo>` · `/unignore <pseudo>` | tous | `/ignore troll42` |
| `/report <pseudo> <motif>` | tous | `/report troll42 insultes` |
| `/warn <pseudo> <message>` | modérateur | `/warn troll42 on reste correct` |
| `/mute <pseudo> <durée> [motif]` · `/unmute <pseudo>` | modérateur | `/mute troll42 1h spam` |
| `/kick <pseudo> [motif]` | modérateur | `/kick troll42 afk à la table` |
| `/ban <pseudo> <durée> <motif>` · `/unban <pseudo>` | modérateur (définitif : admin) | `/ban troll42 7d triche` |
| `/rename <pseudo>` | modérateur | `/rename n4zi_lol` |
| `/reports` | modérateur | liste des signalements non traités |
| `/whois <pseudo>` | modérateur | date de création, nombre de sanctions, dernière connexion |
| `/announce <message>` | admin | bandeau pour tout le monde : « Maintenance dans 10 min » |
| `/role <pseudo> <player\|moderator>` | admin | nommer un modérateur |
| `/void <matchId>` | admin | annuler un match |

Durées : `5m`, `1h`, `24h`, `7d`, `perm`. Une commande refusée répond seulement à son auteur
(« Commande inconnue ou non autorisée »).

## 5. Filtres automatiques

| Filtre | Règle | Réaction |
|---|---|---|
| **Pseudos** | liste de mots interdits (insultes, haine, sexuel) + variantes (l33t : `4→a`, `0→o`, `1→i`, `3→e`, `$→s`) | inscription refusée « Ce pseudo n'est pas autorisé » |
| **Messages** | même liste | mot remplacé par `****` ; au 3ᵉ message filtré en 1 min → muet 5 min automatique |
| **Spam** | même message 3 fois en 30 s, ou > 5 messages en 5 s | message ignoré, puis muet 5 min |
| **Liens** | toute adresse web (`http`, `www.`, `.com`…) | bloquée (pas d'hameçonnage dans le chat) |
| **Majuscules** | message > 20 caractères à plus de 70 % en capitales | mis en minuscules |
| **Comptes en série** | > 3 inscriptions depuis la même IP en 1 h | inscription refusée temporairement |

La liste de mots est un fichier modifiable sans redéployer le code : `DATA_DIR/moderation/words.txt`
(un mot par ligne), rechargé toutes les 5 minutes.

## 6. Anti-triche

| Triche possible | Parade |
|---|---|
| Envoyer des dégâts inventés | impossible : le serveur calcule tout (déjà le cas) |
| Envoyer une fausse durée de frappe | le serveur mesure lui-même (tâche B2) |
| Coller une commande toute prête (copier-coller) | autorisé en solo ; **en ligne**, un collage (> 8 caractères ajoutés d'un coup) est détecté par le serveur : pas de bonus de vitesse et le message « COLLÉ » s'affiche aux spectateurs |
| Script qui tape à une vitesse inhumaine | > 25 caractères/s soutenus sur 3 commandes → bonus de vitesse annulé + signalement automatique aux modérateurs |
| Se faire perdre exprès avec un 2ᵉ compte (classement) | une même paire de joueurs ne rapporte des points de classement que 3 fois par jour ; matchs suspects signalés |

## 7. Le journal

Fichier (ou table SQLite) `moderation_log` : date, auteur, cible, action, durée, motif, extrait
des messages concernés. Conservation **1 an**, puis suppression (voir `DONNEES_PERSONNELLES.md`).
Les signalements traités sont marqués « classé » ou « sanctionné ».

## 8. Règles de conduite (affichées à l'inscription et dans le menu)

> **Le terminal est une arène, pas un défouloir.**
> 1. On chambre, on n'insulte pas. Les caricatures visent des logiciels, pas les joueurs.
> 2. Pas de haine, de harcèlement, de contenu sexuel, ni de pseudo choquant.
> 3. Pas de triche, de script ou d'exploitation de bug (signale-le plutôt, tu seras remercié).
> 4. Pas de liens, pas de pub, pas de spam.
> 5. Les modérateurs ont le dernier mot ; en cas de désaccord, on en parle calmement en message privé.

Case à cocher obligatoire à l'inscription : « J'ai lu les règles de conduite ».

## 9. Tâches correspondantes

Voir `TACHES.md`, bloc I (I1 à I3).
