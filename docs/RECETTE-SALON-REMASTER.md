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

## Mobilier au gabarit du Root Café

- L’avatar est passé de 112 à 80 px par case d’animation dans **ce salon seulement**. Les meubles sont désormais mesurés sur leur silhouette visible (alpha), pas sur toute la case transparente. Les petites lampes, les bornes, le comptoir et les fauteuils ne s’agrandissent plus en fonction de leurs marges. La chaise des joueurs est un sprite séparé, visible aussi à vide.
- Une allée nord/sud est conservée. Les bornes sont alignées avec les écrans et leurs sièges, le comptoir regroupe machine et vitrine, l’atelier dégage son passage, l’espace détente est centré autour du canapé et du tapis.
- La décoration au sol et les objets posés sur des meubles ne bloquent pas le joueur. Les obstacles correspondent aux emprises basses calculées par tools/fit_root_cafe_furniture.py : le même calque collision sert au client et au serveur. Murs, portes, points d’apparition, identifiants des tables, six sièges et coordonnées de la boutique restent inchangés.
- Recette : achat au comptoir, marche jusqu’aux deux côtés d’une borne et démarrage du duel dans deux navigateurs ; tests cartographiques pour les six sièges et les deux sorties. Ne pas modifier le gameplay pour corriger l’échelle.

## Finition visuelle et collisions au pied des objets

- Tapis d’arcade dessinés sous les trois bornes, bordures cuivre le long de l’allée centrale, ombres de contact sous le mobilier, écrans d’état assortis aux bornes. Ces éléments ne bloquent pas le déplacement.
- Dans la seule carte du Root Café, le calque collision ne décrit plus que les murs. Les objets solides utilisent leurs rectangles de pied Tiled (solidWidth / solidDepth). Le même calcul cercle-rectangle est utilisé pour prédire la marche et la valider côté serveur. Les bords de cases ne font plus office de hitboxes autour du mobilier.
- Vérification aux coins : le rayon peut longer le pied du pot à 11 px, bloque sur un coin distant de moins de 10 px et ne peut pas traverser l’objet après une longue pause réseau. Les vraies emprises apparaissent aussi sur la carte de la salle. Les autres cartes conservent leurs collisions existantes.
