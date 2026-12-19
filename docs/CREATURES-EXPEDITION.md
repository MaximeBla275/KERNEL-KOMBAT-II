# Expédition · Les six monstres des routes

Deux créatures sont visibles sur chacune des trois cartes. S’approcher puis utiliser **E** ou « Affronter » démarre la rencontre. Les passages et collisions existants sont inchangés, tout comme les rencontres aléatoires de Fantôme BSOD, Automate Trombone et Golem Rouillé dans les hautes herbes.

| Carte | Créatures visibles |
|---|---|
| Route 01 | Buffer Overflow, Rootkit furtif |
| Parc du monde | Bombe Fork, Espion des données |
| Temple Linux | Botnet, Démon Cron |

Les silhouettes et poses viennent des 30 cases transparentes de l’atlas existant `mechants_route`. L’export compact `rpg_creatures` sert sur la carte, dans le combat et dans le KernelDex. Le point d’appui est à 120 px dans chaque case de 128 px. Refaire avec `python3 tools/make_rpg_creatures.py` ; aucun original réimporté.

Chaque espèce a son nom et son identifiant, et sa fiche du KernelDex s’ouvre après un combat terminé (gagné ou perdu, pas en fuyant). Les trois fiches historiques gardent leurs identifiants. Le moteur, les personnages de l’arène et les six défis de l’Expédition restent tels quels. Les nouveaux monstres ne valident pas de défi pour le boss ultime, et n’émettent ni crédits ni grades dans le monde connecté. Les chasses en ligne existantes ne sont pas modifiées.
