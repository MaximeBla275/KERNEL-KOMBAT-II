# Expédition · Des combattants du scénario au combat ultime

- **Joueur** : le compte choisit son avatar de salon et d’exploration. Ce catalogue est indépendant des personnages de l’arène.
- **Combattants** : les personnages de l’arène restent jouables dans les modes de combat. En Expédition, les rencontres fixes sont des adversaires du scénario : Stallman et Red Hat sur la Route 01, Arch et Debian au Parc, Ballmer et Explorer au Temple Linux.
- **Combat ultime** : les six adversaires peuvent être battus dans n’importe quel ordre. Une victoire par défi est enregistrée sur le compte. À 6/6, Bill Gates, le boss actuel du Temple Linux, devient affrontable. Le carnet affiche les défis restants et leur carte, même lorsqu’on repart d’une sauvegarde. Fuite, nul et défaite ne valident pas de défi. Les anciennes parties déjà terminées gardent leur victoire.
- **Monstres** : les zones sauvages de l’Expédition ne tirent que Fantôme BSOD, Automate Trombone et Golem Rouillé (bestiaire). Un Golem sauvage et Explorer, le combattant du scénario, réutilisent le même modèle de combat mais ont des noms, des rencontres et une progression distincts. Aucune victoire sauvage ne compte pour les six défis.
- **Monde connecté** : les chasses, crédits, inventaire et grades du monde connecté au Root Café gardent leur progression serveur propre ; le Scripteur Ultime de ce parcours exige déjà les grades précédents. Ce lot ne mélange pas ces données et ne modifie aucun combat réseau ni son moteur.

## Recette

Vérifier la liste de défis, le refus devant le boss à 0/6 et 5/6 (même après beaucoup de victoires sauvages), la persistance du compteur et le lancement du combat à 6/6. Vérifier également l'ancien écran de victoire. Utiliser uniquement des comptes et des sauvegardes jetables.

### Recette commune du 19 décembre

La branche `recette/root-cafe-casting-scenario-19dec` réunit le scénario de la PR #65 et les avatars du salon de la PR #63, à partir de la recette Root Café #55. La recette a utilisé Chromium, le build de production en local et un compte neuf dans un répertoire de données temporaire.

1. Sélection de Yann-Loïc à l’inscription. Le navigateur a dessiné l’atlas dédié du salon, puis l’atlas d’exploration dans l’Expédition, à 0/6.
2. Déplacement au clavier sur la Route 01 et dans le Parc. Victoires sur Stallman, Red Hat, Arch et Debian par saisie de commandes dans le terminal du jeu. Quitter et rouvrir l’Expédition a restauré le Parc à 4/6.
3. Traversée de la porte du Temple Linux. Victoires sur Ballmer et Explorer, carnet à 6/6, puis victoire sur Bill Gates. La réponse de sauvegarde confirme les six défis, le boss vaincu, sept victoires et zéro défaite.
4. Connexion au même compte depuis un navigateur vierge. L’Expédition affiche « AVENTURE TERMINÉE ! » et restaure le résultat. Zéro erreur JavaScript sur le parcours.

`npm run check` couvre 612 tests. `python3 tools/validate_world.py` valide les 19 cartes. Le test HTTP de bout en bout de `world-food.test.ts` dispose de 20 secondes pour parcourir les cinq grades et vérifier les écritures disque sous charge en CI. La qualification Docker et la vérification du SHA servi par Coolify restent à effectuer avant une promotion du candidat.
