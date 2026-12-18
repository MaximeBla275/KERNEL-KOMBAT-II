# Vie du RPG et réglages privés
- Le fichier /data/users.json contient déjà profils, inventaires, crédits, grades et résultats. Le volume Coolify /data explicite doit rester identique aux redéploiements. Ne pas monter un volume neuf avant sauvegarde et copie de l'ancien /data. Ne jamais afficher users.json ni les secrets.
- Les réglages du jeu, audio et raccourcis sont désormais enregistrés dans le compte (API privée, validation stricte, écriture atomique), et réappliqués à la connexion. Le mode invité reste local.
- Le serveur conserve la vie du RPG sur 52 PV ; une défaite KO remet 12 PV pour éviter un blocage sans nourriture. Les aliments restaurent 5 à 28 PV hors combat ; aucun gaspillage si vie pleine. L'achat/vente/consommation utilisent le même registre atomique.
- Les combats de route démarrent avec les PV persistés, sans toucher à la logique de calcul de combat ni aux duels PvP. Les PV modifiés sont sauvés à chaque évolution ; un rechargement ne rend pas les PV.
- La position exacte, la session de combat en cours et l'historique local du solo ne sont pas encore synchronisés entre appareils. Les données perdues par un ancien volume ne peuvent pas être recréées automatiquement.

- HUD : vie RPG en haut au centre, réglages en haut à droite ; aucun doublon dans le menu de chat.
