# KERNEL KOMBAT II — Choisir une licence

> **Décision à prendre par le propriétaire du dépôt.** Tant qu'il n'y a pas de fichier `LICENSE`,
> le dépôt est visible sur GitHub mais **personne n'a légalement le droit** de copier, modifier
> ou réutiliser le code ou les images. Ce n'est pas grave en soi, mais il vaut mieux le décider
> que le subir.

## 1. Il y a deux choses à licencier, séparément

| Quoi | Exemples | Pourquoi séparer |
|---|---|---|
| **Le code** | `src/`, `server/`, `tools/` | les licences logicielles sont faites pour ça |
| **Les contenus** | images, sprites, sons, textes, logo | les licences logicielles s'appliquent mal aux images ; on utilise plutôt Creative Commons |

## 2. Options pour le code

| Licence | En clair | Pour qui |
|---|---|---|
| **MIT** | « Fais-en ce que tu veux, garde juste mon nom. » Même une entreprise peut l'intégrer dans un produit fermé. | partage maximum, zéro contrainte |
| **GPL-3.0** | « Tu peux tout faire, mais si tu redistribues une version modifiée, elle doit rester libre sous GPL. » | esprit du logiciel libre — **cohérent avec le thème du jeu** (Stallman applaudit) |
| **AGPL-3.0** | comme la GPL, et en plus : quelqu'un qui fait tourner une version modifiée **en ligne** doit publier son code | le plus protecteur pour un jeu en ligne |
| Aucune licence (« tous droits réservés ») | le code est visible, pas réutilisable | si tu veux garder la main complètement |

**Conseil : AGPL-3.0** pour le code. Le jeu est un service en ligne : avec la GPL simple, quelqu'un
pourrait héberger une copie modifiée sans jamais partager ses modifications ; l'AGPL l'en empêche.
Et c'est raccord avec l'esprit « camp Linux ». Si tu préfères la simplicité : MIT.

## 3. Options pour les contenus (images, sons, textes)

| Licence | En clair |
|---|---|
| **CC BY-NC-SA 4.0** | réutilisable en citant l'auteur, **pas d'usage commercial**, et les dérivés gardent la même licence |
| CC BY-SA 4.0 | idem mais usage commercial autorisé |
| Tous droits réservés | personne ne réutilise les images |

**Conseil : CC BY-NC-SA 4.0** pour les contenus.

## 4. Les points délicats

- **Images générées par IA** : selon les pays, une image produite entièrement par une IA peut ne pas
  être protégeable par le droit d'auteur ; les images **retouchées à la main** (ce que prévoit
  `PROMPTS.md` § 0) le sont plus clairement. Vérifier aussi les conditions de l'outil utilisé
  (certains limitent l'usage commercial).
- **Personnes réelles et marques** : aucune licence ne donne le droit d'utiliser l'image de
  Linus Torvalds, Bill Gates, etc., ni les marques (Windows, Red Hat, Debian…). La licence couvre
  **notre** travail, pas leurs noms. D'où l'avertissement « parodie, non affilié » du README, à garder.
- **Polices** : Press Start 2P, Pixelify Sans, VT323 sont sous licence **SIL OFL** : libres d'usage,
  à citer dans les crédits.
- **Bibliothèques** : React, Phaser, Express, ws… sont sous MIT : compatibles avec toutes les options ci-dessus.

## 5. Une fois la décision prise (5 minutes)

1. Créer `LICENSE` à la racine avec le texte officiel de la licence du code
   (GitHub propose un modèle : « Add file » → « Create new file » → nommer `LICENSE` → « Choose a license template »).
2. Créer `LICENSE-CONTENT.md` : « Les images, sons et textes du dossier `public/assets/` sont sous
   licence CC BY-NC-SA 4.0 — © 2026 <ton pseudo>. »
3. Ajouter une section « Licence » en bas du `README.md`.
4. Ajouter un fichier `CREDITS.md` : polices (SIL OFL), bibliothèques principales, outils de
   génération utilisés, contributeurs.

## 6. Décision

| Élément | Choix | Date |
|---|---|---|
| Code | _à décider_ (conseil : AGPL-3.0) | |
| Contenus | _à décider_ (conseil : CC BY-NC-SA 4.0) | |
