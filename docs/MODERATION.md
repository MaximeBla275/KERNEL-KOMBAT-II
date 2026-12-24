# KERNEL KOMBAT II — Modération et administration

> Dès qu'il y a des comptes et un chat ouverts sur Internet, il faut pouvoir **calmer, faire taire
> ou exclure** quelqu'un, et le faire **vite**, depuis le jeu, sans toucher au serveur.
> **État (24/12/2026)** : les § 1 à 5, 7 et 8 sont en place dans le salon v1 et le monde v2, sauf les
> points listés au § 10. Le § 6 (anti-triche) ne fait pas partie de ce lot.

## 1. Les rôles

| Rôle | Qui | Peut |
|---|---|---|
| `player` | tout le monde | jouer, discuter, signaler, ignorer quelqu'un |
| `moderator` | personnes de confiance (camarades, formateur) | tout ce qui suit sauf gérer les rôles |
| `admin` | toi | tout, y compris nommer des modérateurs et annoncer une maintenance |

Le rôle est stocké sur le compte (`role`), jamais envoyé par le client. Le premier admin est
défini par une variable d'environnement `ADMIN_USERNAMES=pseudo1,pseudo2` (lue au démarrage).

**Ordre à suivre** : 1) créer le compte dans le jeu, 2) ajouter son pseudo à `ADMIN_USERNAMES`,
3) redémarrer. Le serveur écrit alors « … est admin (compte créé le …) » : vérifier que la date est la bonne.

- Un pseudo listé **sans compte** ne donne aucun droit et reste **réservé** : l'inscription avec ce
  pseudo est refusée, même avec d'autres majuscules ou séparateurs. Sinon, le premier venu qui le
  devinerait deviendrait admin.
- `ADMIN_USERNAMES` est la seule source du rôle admin : retirer un pseudo retire le rôle au
  redémarrage suivant, et `/role` ne sait nommer que `player` ou `moderator`.
- Personne ne peut sanctionner quelqu'un de rang égal ou supérieur, ni soi-même.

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

Précisions sur ce qui est en place :
- Muet et bannissement sont vérifiés par le serveur sur les deux protocoles WebSocket. Un banni est
  aussi refusé par `POST /api/auth/login` (après le mot de passe, pour ne rien révéler aux autres), et
  son ancien jeton ne donne plus accès à l'API.
- Un modérateur bannit 30 jours au plus. Il ne peut ni lever ni remplacer une sanction posée par un admin.
- Un avertissement donné à un joueur absent lui est remis à sa prochaine connexion.
- Après `/rename`, l'ancien pseudo sert encore à se connecter, mais le chat reste fermé jusqu'au choix
  d'un nouveau pseudo. L'ancien ne peut plus être pris par personne pendant un an, ni comme pseudo, ni comme nom affiché.
- Un muet ou un joueur renommé ne peut changer ni son nom affiché, ni son titre, ni sa présentation :
  tous s'affichent chez les autres. Pour tout le monde : 3 changements de nom par 10 minutes et 15
  enregistrements de fiche par minute.
- Un muet garde `/help`, `/ignore`, `/unignore` et `/report`.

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
| `/reports` · `/reports <n>` · `/reports <n> classer` | modérateur | liste des signalements non traités, détail avec les messages, classement sans suite |
| `/whois <pseudo>` | modérateur | date de création, nombre de sanctions, dernière connexion |
| `/announce <message>` | admin | bandeau pour tout le monde : « Maintenance dans 10 min » |
| `/role <pseudo> <player\|moderator>` | admin | nommer un modérateur |
| `/void <matchId>` | admin | annuler un match — **pas encore disponible** : attend le classement |

Durées : `5m`, `1h`, `24h`, `7d`, `perm`. Une commande refusée répond seulement à son auteur
(« Commande inconnue ou non autorisée ») et n'est jamais diffusée.

`<pseudo>` accepte le pseudo de connexion, le nom affiché (entre guillemets s'il contient une espace)
ou l'identifiant `usr_…` donné par `/whois`. Si plusieurs comptes répondent au même nom, le serveur
refuse de deviner et liste les identifiants. `/var/log est plein` n'est pas une commande.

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

- Sans ce fichier, une courte liste par défaut s'applique (`server/moderation/defaultWords.ts`).
  **Présent, il la remplace** : recopier d'abord les mots à garder. Un fichier vide coupe le filtre.
- `#` en début de ligne : commentaire. `mot` : le mot entier, son pluriel et ses variantes.
  `*mot*` : aussi à l'intérieur d'un autre mot. Accents, l33t, lettres répétées, points ou espaces
  entre les lettres sont gérés. « dispute », « technique » ou « retard » ne sont pas touchés.
- La même liste vaut pour le pseudo, le nom affiché, le titre et la présentation. Un nom affiché ne peut
  pas non plus reprendre le pseudo d'un autre compte.
- Liens : `exemple.com`, `exemple[.]com` ou `bit.ly/abc` sont bloqués ; `ls /var/log`, `systemd.service`,
  `main.py` et une adresse IP seule passent.
- Spam : premier abus, message ignoré ; second dans la minute, muet 5 minutes. La modération est
  soumise aux filtres, mais jamais rendue muette automatiquement.
- Comptes en série : seules les inscriptions réussies comptent. En IPv6, la limite vaut par réseau /64.
  Le compteur est en mémoire : un redémarrage le remet à zéro.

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
Les signalements traités sont marqués « classé » ou « sanctionné », et leurs messages sont alors effacés.
Un joueur n'a qu'un signalement ouvert par cible, 5 par 10 minutes et 20 par jour. Le journal en garde 500 :
au-delà, un signalement traité laisse sa place ; si tous sont en attente, les nouveaux sont refusés.

En place : `DATA_DIR/moderation/moderation_log.json`, écrit de façon atomique comme `users.json`. Il
contient aussi les sanctions en cours, qui survivent donc à un redémarrage et à la purge annuelle.
Un journal illisible **arrête le démarrage** sans être modifié : le remplacer par un vide lèverait tous
les bannissements. Jamais d'adresse IP, de mot de passe ni de jeton dans ce fichier.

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

## 10. Ce qui manque encore

- `/void` et « Annulation d'un match » : il n'y a pas encore de classement.
- Options « Chat : désactivé / amis seulement » et « Masquer les bulles » : ni liste d'amis, ni bulles dans le monde v2.
- Émotes : le serveur les refuse toutes pour l'instant ; le muet devra les couvrir quand elles existeront.
- Le texte tapé pendant un combat est montré aux spectateurs sans filtre ; un muet peut toujours combattre.
- Le salon v1 (`?mode=net`) n'a pas de menu : on y ignore et signale avec `/ignore` et `/report`. Un joueur
  renommé de force ne peut pas y choisir son pseudo : le chat lui dit d'ouvrir le monde, sans `?mode=net`.
- § 6 : le collage, la frappe inhumaine et les paires arrangées ne sont pas détectés.
