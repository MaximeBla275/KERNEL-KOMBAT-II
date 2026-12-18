# Atelier de commandes

Depuis l’accueil, atelier invité sans compte. Depuis **Ma fiche**, cocher une ou plusieurs affinités puis enregistrer ; l’atelier démarre sur ces systèmes si la liste n’est pas vide. Les autres systèmes restent praticables. Les affinités sont persistées dans le profil, distinctes du combattant, du pack de commandes et du score des duels.

Premier catalogue : 45 exercices, cinq systèmes (Linux, Windows, macOS, Omarchy, Cisco IOS), deux parcours (TSSR et sécurité défensive) et quatre niveaux (débutant, intermédiaire, admin, expert). Les niveaux ordonnent des compétences dans ce catalogue ; ils ne changent pas la difficulté du combat.

## Contrat et extensions

- L’atelier compare uniquement une chaîne saisie à une réponse statique. Aucun shell, serveur d’exécution, scan réseau ni appel à un service depuis une commande tapée. Les exemples « sécurité » enseignent les droits, l’intégrité, les journaux et l’inventaire. Les équipements d’exercice sont fictifs.
- Ajouter les fiches par compétence dans `src/data/training.ts` : identifiant stable, système, parcours, niveau, objectif, réponse, explication. Recette sur la version du système ciblée avant d’élargir une fiche ; traiter variantes et options équivalentes par cas lorsqu’elles sont réellement acceptables.
- Sources de vérification : [CLI Omarchy](https://learn.omacom.io/2/the-omarchy-manual/115/omarchy-cli) ; manuels de la version cible pour les outils généraux. Pour la suite : épisodes de dépannage simulé, réponses équivalentes validées et révision des erreurs d’une session à l’autre.
- Les commandes d’atelier ne sont pas ajoutées au moteur de combat : pas de modification de l’équilibrage ni du protocole WebSocket.

## KernelDex

Le carnet découvre une entrée après un exercice réussi ou une commande de la liste de combat validée par le moteur local pour le joueur 1. Pas d’entrée accordée sur une erreur, une correction affichée ou une action de l’IA. Seuls les identifiants du catalogue sont enregistrés dans le navigateur, jamais la saisie brute ou les arguments du combat. La découverte d’un carnet ne change ni les dégâts ni le profil de duel.

Dans le monde : Root Café → route balisée → rencontres contre des créatures originales → duel de commandes → nouvelle entrée dans le carnet. Le premier tronçon à qualifier est le Champ de Bugs ; ensuite, l’exploration peut introduire des familles de créatures et des défis de diagnostic selon la zone. Il ne faut pas réutiliser les personnages ou l’interface de Pokémon. Le Root Café ouvre désormais l’expédition solo du Champ de Bugs. Les trois rencontres du premier secteur (Fantôme BSOD, Automate Trombone, Golem Rouillé) réemploient nos graphismes et le moteur de combat. Terminer l’affrontement débloque la fiche du bestiaire, même en cas de défaite ; une fuite ne la débloque pas. Les conseils de combat ne modifient pas les dégâts. Les rencontres en multijoueur et les découvertes des duels réseau ne sont pas câblées par ce lot.

### Guide Mistral

Dans une fiche débloquée, le mini-chat propose quatre façons de demander de l’aide : explication, options, exemple, piège fréquent. La question libre est classée dans le navigateur, où elle reste ; seuls la carte et le type de question arrivent au serveur. Mistral reçoit uniquement la fiche pédagogique et cette demande prédéfinie. Le guide est en français, bref, sans outils ni exécution. En invité ou si l’API ne répond pas, la fiche locale répond.

Pour activer l’IA sur les comptes connectés, ajouter **DEX_LLM_ENABLED=true** au runtime Coolify si souhaité. Réutilise **MISTRAL_API_KEY**, le modèle Mistral configuré par le service des PNJ et leur plafond partagé. Indépendant de NPC_LLM_ENABLED. La clé reste côté serveur, aucun appel en ouvrant le carnet, aucun appel payant dans les tests.

Modèle configuré : [Ministral 3B](https://docs.mistral.ai/models/ministral-3-3b-25-12), au tarif standard publié par Mistral.

### Interface KernelDex

Un écran dans le jeu, avec deux vues exclusives : Bestiaire et Commandes.
La liste, la fiche et le Prof du Dex partagent la même disposition ; sur petit écran,
les panneaux s'empilent sans changer de page. Le bestiaire réutilise la première
pose de repos dans les atlas du jeu (BSOD, Clippy, Explorer). Une rencontre
verrouillée ne montre ni sprite ni nom. Dans le bestiaire le Prof affiche les
conseils écrits pour la créature ; les questions au guide restent dans Commandes.
