# Atelier de commandes

Depuis l’accueil, atelier invité sans compte. Depuis **Ma fiche**, cocher une ou plusieurs affinités puis enregistrer ; l’atelier démarre sur ces systèmes si la liste n’est pas vide. Les autres systèmes restent praticables. Les affinités sont persistées dans le profil, distinctes du combattant, du pack de commandes et du score des duels.

Premier catalogue : 45 exercices, cinq systèmes (Linux, Windows, macOS, Omarchy, Cisco IOS), deux parcours (TSSR et sécurité défensive) et quatre niveaux (débutant, intermédiaire, admin, expert). Les niveaux ordonnent des compétences dans ce catalogue ; ils ne changent pas la difficulté du combat.

## Contrat et extensions

- L’atelier compare uniquement une chaîne saisie à une réponse statique. Aucun shell, serveur d’exécution, scan réseau ni appel à un service depuis une commande tapée. Les exemples « sécurité » enseignent les droits, l’intégrité, les journaux et l’inventaire. Les équipements d’exercice sont fictifs.
- Ajouter les fiches par compétence dans `src/data/training.ts` : identifiant stable, système, parcours, niveau, objectif, réponse, explication. Recette sur la version du système ciblée avant d’élargir une fiche ; traiter variantes et options équivalentes par cas lorsqu’elles sont réellement acceptables.
- Sources de vérification : [CLI Omarchy](https://learn.omacom.io/2/the-omarchy-manual/115/omarchy-cli) ; manuels de la version cible pour les outils généraux. Pour la suite : épisodes de dépannage simulé, réponses équivalentes validées et révision des erreurs d’une session à l’autre.
- Les commandes d’atelier ne sont pas ajoutées au moteur de combat : pas de modification de l’équilibrage ni du protocole WebSocket.
