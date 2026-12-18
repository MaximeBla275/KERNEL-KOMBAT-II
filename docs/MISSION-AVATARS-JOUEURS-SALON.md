# Mission Vibe 1 / GAMMA — Création des joueurs du salon

## Base

Partir du SHA de `deploy/coolify` après `git fetch` (référence du premier lot : `83933a2d85893fb1cd933ae9b429e980afd22d06`). Lire `AGENTS.md` et [la procédure de réception des planches](RECEPTION-NOUVELLES-PLANCHES-SALON.md). Branche proposée : `tache/avatars-joueurs-salon`, worktree séparé. Coordonner avec Vibe 2 avant de modifier un fichier où il travaille encore ; aucun push vers la branche officielle.

## Produit attendu

- **Inscription et fiche personnage** : remplacer la grille et les portraits des combattants par un catalogue des **joueurs originaux du salon** tirés des nouvelles planches déjà nommées. Examiner les planches arrivées sur GAMMA, inventaire et SHA-256, conformément à la procédure d'import. Conserver leurs noms dans le catalogue et leurs identifiants stables ; le nom du modèle ne verrouille pas le nom du personnage du joueur. Sources et intermédiaires hors `public/` ; exports optimisés réellement utilisés dans `public/`.
- **Deux champs, deux rôles** : l'identifiant de connexion actuel (`username`) et le mot de passe accompagnent le compte ; le **nom affiché du personnage** est libre à la création et modifiable ensuite, sans changer l'identifiant de connexion. Il accepte les accents, espaces et traits d'union. Borner la longueur, rejeter vide ou caractères de contrôle côté serveur, afficher en texte. Le nom affiché n'est ni unique ni utilisé pour authentifier, modérer ou identifier techniquement un compte.
- **Avatar de salon distinct du combattant** : ajouter des champs dédiés, par exemple `playerAvatarId` et `displayName`. Ne pas redéfinir `avatarId` tant que le code combat, profil et duel v1 s'en sert comme `FighterId`. Ne présenter aucun choix de combattant dans la fiche de compte ; garder la sélection dans le parcours d'arène existant. Si un parcours dépend aujourd'hui de la fiche pour choisir son combattant, le signaler et proposer un choix au départ du combat, pas un changement silencieux de personnage ou de règles.
- **Salon synchronisé** : le serveur valide l'identifiant d'avatar contre le catalogue, persiste avant réponse de succès et diffuse aux autres clients le nom et l'avatar du salon. Afficher le nom au-dessus du personnage et dans le chat du salon sans changer l'attribution des messages par identifiant de compte ni mélanger les salles. Les comptes existants fonctionnent sans migration destructive : nom affiché de secours = ancien `username`, avatar de secours = chibi actuel, combattant d'arène conservé. Un échec de sauvegarde ne doit pas faire apparaître un changement non enregistré.
- **Animations** : portrait, repos et marche dans les quatre directions ; chaise séparée et assise neutre fixe. Si la planche contient des gestes de jeu à la borne, les réserver à un état arcade distinct. Échap rend les contrôles. Ne pas modifier les PNJ, les règles de combat, les collisions ou les cartes dans ce lot.

## Ordre et recette

1. Vérifier les nouvelles planches, comparer par empreinte et choisir **un seul avatar témoin** complet. Montrer le rendu et documenter les poses manquantes avant de traiter les suivants un par un.
2. Tester l'inscription avec identifiant et nom affiché différents ; se connecter avec le même identifiant et mot de passe après un renommage ; vérifier l'ancien compte sans les nouveaux champs et la persistance après redémarrage isolé. Tester le refus d'un ID d'avatar inconnu et un échec de sauvegarde.
3. Deux navigateurs : chacun voit l'avatar et le nom de l'autre, le nom change après confirmation, le chat reste par salle, marche/siège/borne gardent leurs contrôles. Vérifier l'accès solo, le choix d'arène et les duels v1/v2. `npm run check` obligatoire.
4. Livrer le SHA exact, le catalogue et les sources utilisés, les captures, la liste des éventuels manques et le périmètre passable à Vibe 2. Aucune fusion ou action Coolify sans GO.
