# Root Café — remaster du socle
- Référence : carte du monde existante ; bâtiment central, liaison Parc/Tournoi axiale. La miniature suggère un corps horizontal et un volume central arrondi ; l'empreinte architecturale détaillée reste à valider avant de créer des murs ou des ailes.
- Cette passe conserve les dimensions 48×32 et les deux portes. La caméra recule uniquement au café ; objets dimensionnés individuellement, emprises solides dessinées dans le calque collision, couloir central, sièges et points d'interaction dégagés.
- Le serveur reste autoritaire sur les déplacements ; la prédiction du client applique les mêmes cases bloquées.
- Les tables libres sont des duels à deux joueurs, avec une indication E affichée ; aucun changement du moteur de combat. Test à deux navigateurs encore nécessaire.
- La création de compte propose les avatars existants et le nom du personnage ; authentification et identité du combattant inchangées.
- La touche E d'interaction ne doit pas être insérée dans le dialogue PNJ, y compris si maintenue.
- Recette visuelle sur une instance candidate à effectuer avant promotion : échelles, intégration des sprites, accès aux trois tables, attente puis duel à deux clients, passage des deux portes, sélection d'avatar et dialogue PNJ.

## Architecture intérieure — deuxième passe
- Continuité nord/sud, parvis et portes conservées. Cloisons courtes et ouvertures larges : duels, comptoir, atelier et détente.
- Calque architecture : murs de pierre/couronnement issus du tileset existant, collision commune au client et serveur, tri de profondeur par cellule. Sols zonés à partir des tuiles intérieures du même atlas ; aucun nouvel asset.
- Test de parcours : toutes les cellules libres restent connectées, sièges / PNJ / comptoir libres. Les deux sorties latérales éventuelles ne sont pas créées : futures extensions.
- Revoir le cadrage et la lisibilité en conditions réelles ; la façade extérieure et son volume arrondi restent à produire.
