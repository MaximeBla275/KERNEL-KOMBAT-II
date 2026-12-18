# Recette de navigation et vérification visuelle

Base de recette : 3e3247a676f571152bd9ab8a968a6e9720c92d2e (558 tests verts, Docker OK).

## Audit des cartes du monde connecté
Les 16 salles accessibles depuis le hall sont raccordées. Audit statique sur 45 points d'apparition (rayon de collision joueur 10 px), portes, points de chasse, maîtres, comptoir et objets accessibles. Une anomalie : le spawn par défaut du sanctuaire à (384,480) était dans la zone de déclenchement de la porte retour. Correction à (432,448), hors de la zone avec marge de 6 px, sans modifier la collision ni les règles de combat. Le panneau historique « boss final à venir » est actualisé.
 
## Checklist visuelle sur une instance isolée ou un compte de test autorisé
- Vérifier le SHA servi dans /api/health avant tout essai.
- Hall : entrée, caméra, avatar et chat; les raccourcis Inventaire, KernelDex, Carte, Grades, Réglages doivent rester accessibles.
- Root Café : comptoir, inventaire, retour du comptoir; navigation desktop et mobile.
- Parc et quatre routes : traverser la boucle, vérifier les arbres, les raccords du sol, les limites, la position des panneaux et les noms de zones.
- Cinq lieux des maîtres : vérifier que les sprites et les noms sont visibles, que les maîtres sont accessibles sans bloquer la circulation; quêtes et ordre des grades.
- Sanctuaire : rester immobile après entrée, vérifier l'absence de retour automatique, revenir volontairement par la porte.
- Combat de chasse : K.O., récompense et résultat, retour au monde; vérifier le solde au comptoir, le panneau Grades et la persistance après reconnexion.
- Combat réseau v1 et table v2 : ne pas modifier la mécanique; constater l'interface et les résultats.
- Liste des visuels manquants à établir après les captures. Ne pas retirer les sprites historiques sans comparaison avant/après.

Aucune modification de la production par ce lot. Le test de navigation utilise les cartes du serveur et les seuils du client; la recette visuelle en navigateur reste distincte.
