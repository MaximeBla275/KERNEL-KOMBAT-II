# KERNEL KOMBAT II — Comptes et données personnelles

> Ce que le jeu garde sur les joueurs, pourquoi, combien de temps, et comment chacun garde la main
> sur son compte. Un petit service hébergé en France reste soumis au **RGPD** : on applique le
> minimum, simplement.
> ⚠ Ce document n'est pas un avis juridique ; il vise le bon sens pour un projet personnel.

## 1. Principe : garder le moins possible

Le jeu **ne demande pas d'adresse e-mail**, ni de nom réel, ni d'âge. Un compte = un pseudo, un mot
de passe et des statistiques de jeu. Moins on garde, moins il y a à protéger.

## 2. Ce qui est enregistré

| Donnée | Pourquoi | Où | Durée |
|---|---|---|---|
| Pseudo | s'identifier dans le jeu | `users` | tant que le compte existe |
| Mot de passe | se connecter | `users`, **chiffré** (scrypt + sel), jamais lisible, même par l'admin | idem |
| Perso, titre, bio, couleur, pack de commandes | personnaliser le profil | `users` | idem |
| Statistiques (victoires, défaites, commandes, classement) | jeu et classement | `users`, `matches` | idem |
| Historique des matchs (adversaire, date, score) | historique, classement | `matches` | 1 an, puis résumé anonyme |
| Messages du chat | affichage en direct | **mémoire seulement** (perdus au redémarrage) | quelques minutes |
| Extraits de chat joints à un signalement | modération | `moderation_log` | jusqu'à la décision de la modération, 1 an au plus |
| Sanctions, signalements et leurs auteurs | modération | `moderation_log` | 1 an ; une sanction en cours reste jusqu'à sa fin |
| Date de dernière connexion, rôle, date d'acceptation des règles, joueurs ignorés | modération et confort | `users` | tant que le compte existe |
| Adresse IP | limiter les abus (inscriptions en série, attaques) | mémoire ; journal de sécurité | 7 jours max |
| Codes de secours (hachés) | récupérer son compte | `users` | tant que le compte existe |
| Jeton de session | rester connecté | navigateur (`sessionStorage`) | 7 jours max |

**Aucun cookie publicitaire, aucun traceur, aucune statistique externe** (pas de Google Analytics).
Pas de bannière cookies nécessaire tant que c'est le cas.

## 3. Mot de passe oublié (sans e-mail)

Comme on ne garde pas d'e-mail, la récupération se fait par **codes de secours** :

1. À l'inscription, le jeu affiche **8 codes de secours** (ex. `KK-7F3A-92QD`), une seule fois,
   avec un bouton « Télécharger » (fichier texte) et le message :
   « Garde-les précieusement : c'est le seul moyen de récupérer ton compte si tu oublies ton mot de passe. »
2. Le serveur ne garde que leur empreinte (hachée), comme pour un mot de passe.
3. **« Mot de passe oublié ? »** → pseudo + un code de secours + nouveau mot de passe.
   Le code utilisé ne marche plus ensuite.
4. Dans le profil : « Régénérer mes codes » (demande le mot de passe actuel) → les anciens deviennent invalides.
5. **Plus de codes et plus de mot de passe ?** Un admin peut réinitialiser le compte avec la commande
   `/resetpass <pseudo>` après avoir vérifié l'identité de la personne (en vrai, par un moyen convenu).
   Il obtient un mot de passe provisoire à changer à la première connexion.

Option future : e-mail **facultatif** pour la récupération, seulement si les joueurs le demandent.

> **État** : codes, régénération, export, mot de passe et suppression sont livrés (`server/http/account.ts`).
> `/resetpass` attend les rôles de modération. Les échecs de connexion et les codes refusés partagent la même
> limite : 10 échecs par compte → 15 minutes d'attente. Pendant ce blocage, un code de secours valide et une
> session déjà ouverte restent utilisables : un inconnu ne peut pas priver le propriétaire de son compte.

## 4. Les droits de chaque joueur (dans le menu Profil → « Mon compte »)

| Droit | Bouton | Effet |
|---|---|---|
| Voir ses données | « Télécharger mes données » | fichier JSON : profil, stats, historique des matchs, sanctions éventuelles |
| Corriger | « Modifier le profil » | pseudo (1 changement / 30 jours), titre, bio, perso, couleur |
| Changer de mot de passe | « Changer le mot de passe » | demande l'ancien |
| **Supprimer son compte** | « Supprimer mon compte » | demande le mot de passe + taper `sudo rm -rf mon-compte` pour confirmer (clin d'œil, et évite les erreurs) |

**Suppression** : le compte est désactivé tout de suite, puis **effacé définitivement après 7 jours**
(délai pour changer d'avis en se reconnectant). Dans l'historique des adversaires, le pseudo est
remplacé par « joueur supprimé ». Les entrées de modération le concernant sont gardées jusqu'à leur
fin normale (1 an) pour éviter qu'un banni efface son passé en recréant un compte.

## 5. Sécurité

- Mots de passe : 8 caractères minimum, hachés avec scrypt + sel (déjà le cas), jamais dans les journaux.
- Connexion uniquement en **HTTPS** (`www.kernel-kombat-ii.duckdns.org`, certificat Let's Encrypt via Coolify).
- Limitation des tentatives de connexion par IP **et** par compte (10 échecs → attente de 15 minutes).
- `SESSION_SECRET` long et secret ; le changer déconnecte tout le monde (à faire en cas de doute).
- Sauvegarde du volume `/data` : chiffrée si elle sort de la machine, gardée 30 jours.
- En cas de fuite : changer `SESSION_SECRET`, prévenir les joueurs par `/announce` et sur la page
  d'accueil, demander de changer de mot de passe s'ils l'utilisent ailleurs.

## 6. Les mineurs

Le jeu peut attirer des collégiens/lycéens. Comme on ne demande ni âge ni e-mail, on reste
dans le minimum : pas de messages privés entre inconnus dans la V1 (chat de salle uniquement,
visible de tous et modéré), règles de conduite strictes, bouton « Signaler » partout.

## 7. Page « Confidentialité » (texte à afficher dans le jeu et sur le site)

> **Ce que KERNEL KOMBAT II garde sur toi**
>
> Ton pseudo, ton mot de passe (chiffré : personne ne peut le lire), ton personnage et tes
> statistiques de jeu. C'est tout. On ne demande ni e-mail, ni nom, ni âge, et il n'y a aucune
> publicité ni aucun traceur.
>
> Les messages du chat ne sont pas enregistrés, sauf quand un joueur est signalé : les derniers
> messages de la salle sont alors gardés un an pour la modération. Ton adresse IP sert seulement à
> bloquer les abus et n'est pas gardée plus de 7 jours.
>
> Tu peux à tout moment télécharger tes données ou supprimer ton compte depuis
> **Profil → Mon compte**. La suppression devient définitive après 7 jours.
>
> Le jeu est un projet personnel, hébergé en France. Une question ? Contacte l'administrateur
> depuis la page du projet sur GitHub.

## 8. Tâches correspondantes

Voir `TACHES.md`, bloc I (I4 à I6).
