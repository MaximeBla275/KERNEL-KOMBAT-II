# Recette comptes avant la mise en ligne

- Le serveur ne confirme une inscription ou une modification de profil qu'après
  sauvegarde de `users.json`. En cas de panne d'écriture, il répond 503 et conserve
  le compte ou le profil précédent.
- Si un fichier existant est illisible ou invalide au démarrage, ne pas supprimer
  le fichier pour « réparer » l'application. Garder la copie défectueuse, vérifier
  le montage et les permissions, et restaurer une sauvegarde saine au besoin.
- En recette Docker, utiliser un volume de test. Inscrire un compte, modifier
  l'avatar, recréer le conteneur avec **le même volume `/data` et le même
  `SESSION_SECRET`**, puis se reconnecter. Vérifier avatar et identité identiques,
  refus d'un faux mot de passe et refus d'une inscription en double.
- En production, ne pas créer un volume vide à la place du volume existant.
  Conserver le secret actuel si les sessions doivent rester valides. Ne jamais
  publier le fichier des comptes, un mot de passe ou le secret dans le rapport.
