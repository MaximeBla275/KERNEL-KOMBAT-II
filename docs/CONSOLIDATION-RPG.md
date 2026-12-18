# KERNEL KOMBAT II — consolidation RPG

## Base et invariants

- Base officielle : `ffc5a4cc46fd6e828fbf82bc42ee5f1439d38f8d` (deploy/coolify).
- État fonctionnel importé : `dbd4e4ed20591de75aa8b4c0f2e0b8bfeb2a7118` (Root Café, HUD, KernelDex et livraison quotidienne).
- Le jeu devient un RPG d'exploration original : Root Café, campus, Parc des Daemons, routes, temples, cathédrales, sanctuaire. Inspiration du genre uniquement ; aucune carte, personnage ou interface reprise d'un jeu existant.
- Le combat par commandes reste le système distinctif. Ne pas modifier le moteur partagé, les dégâts, les hitboxes, la difficulté, les temps de combat ou les règles PvP pendant les lots RPG. Les commandes sont des actions de jeu et ne sont jamais exécutées par un shell.
- Maintenir solo invité, duel v1 et table v2. Les données de compte et les exports graphiques existants restent protégés.

## Lots dans l'ordre

1. **Consolidation** : préserver le candidat Root Café et la livraison du jour ; reprendre les suppressions graphiques déjà indexées sur deploy (223 sources, aucune suppression de public/). Compiler, tester, vérifier la carte et les ressources. Aucun merge ni déploiement avant GO.
2. **Fiabilité** : reconnexion avec codes de fermeture (session remplacée/expirée), restauration de l'inventaire après reconnexion ou réponse incertaine, sauvegarde des scores v1 avec notification d'échec. Tests ciblés multi-onglet, perte de réseau, refus disque, ancien compte et reprise.
3. **Monde jouable** : parcours continu depuis Root Café, portes bidirectionnelles, collisions cohérentes, rencontre et retour de combat, progression, PNJ, missions, inventaire et économie. Prioriser les assets existants (bibliothèque V2) ; enrichir les mécanismes seulement après tests. Inventaire de compte distinct de l'aventure solo jusqu'à une migration explicite.
4. **Cohérence visuelle** : harmoniser pixel art, échelle, ancrages, profondeur, plans de salle, portrait/dialogue, menu repliable, inventaire, boutique, réglages et carte. Aucune maquette utilisée comme sprite runtime. Vérifier mobile/clavier, lisibilité, images transparentes, chemins et chargement.
5. **Recette RPG** : parcourir chaque salle et sortie, missions, achat/revente, livraison, sauvegarde/reconnexion, deux joueurs réellement connectés, performances et captures. Comparer les résultats au SHA exact.
6. **Combat — phase distincte** : intégrer les images homologuées par combattant (repos, attaque, garde, déplacement, impact, K.O., victoire, VFX), conserver les mêmes règles et points d'appui, puis lister les ajustements fonctionnels souhaités et les valider séparément. Tester solo, v1, v2, K.O., résultat, revanche.

## Statut initial

Ce plan ne constitue pas une preuve de qualification. CI, navigateur, Docker et SHA réellement servi restent à vérifier séparément. Le changement de règles de combat est hors périmètre des lots 1 à 5. Les anciennes PR restent ouvertes : aucune fusion, suppression de branche ou déploiement automatique.
