# KERNEL KOMBAT II — Bilan graphique du 15 décembre 2026

**Production recensée : 270 images, 512 Mio (bilan de l’atelier).** 201 planches de personnages et 69 images de décors, d’interface et d’ambiance. 13 lots de personnages sur 14 sont terminés **au dessin**. Ce bilan ne signifie ni import dans Git, ni intégration dans le jeu, ni déploiement.

## Personnages

| Personnage | Planches produites | Production graphique |
|---|---:|---|
| Linus — Kernel Rage | 14 | Terminée |
| Tux sorcier | 14 | Terminée |
| Root Tux — secret | 17 | Terminée |
| Stallman — GNU Prophet | 14 | Terminée |
| Red Hat | 14 | Terminée |
| Arch — Cyber Ninja | 14 | Terminée |
| Debian — Maître Zen | 14 | Terminée |
| Ballmer — Berserker | 14 | Terminée |
| Clippy | 15 | Terminée |
| BSOD — Fantôme numérique | 14 | Terminée |
| Explorer — Rusty Golem | 14 | Terminée |
| Cortana — IA holographique | 14 | Terminée |
| Bill Gates — Boss Windows | 17 | Terminée |
| Root Archmage — Boss Linux | 12 | 5 dessins à faire |
| **Total** | **201** | **13 lots sur 14 terminés** |

Les lots couvrent combat, attaques, défenses, K.O., victoires, assistance, portraits, effets et avatars de salon. **Tux sorcier, Root Tux secret et Root Archmage sont trois identités distinctes.** Pour Root Archmage, conserver le pingouin magique de référence et le même type de planches que le boss Bill Gates. Les cinq planches restantes, relevées dans le suivi dessin, sont : attaques magiques (36 sprites), marche RPG (24), réactions RPG (24), portraits (12) et effets magiques (24).

## Décors, interface et ambiance

| Famille | Images |
|---|---:|
| Mobilier, objets et architecture | 13 |
| Identité visuelle, logos et interface | 11 |
| Scènes, fonds et transitions | 11 |
| Salon et campus | 9 |
| Arènes de combat | 7 |
| Effets, météo et projectiles | 7 |
| HUD et annonces de combat | 6 |
| PNJ et spectateurs | 5 |
| **Total** | **69** |

## Comparaison avec Git au 15 décembre

| Périmètre | Constat vérifié | Ce que cela ne prouve pas |
|---|---|---|
| Stock historique | `integration/demo-en-ligne` à `b0a92a2` contient **267 fichiers** sous `public/assets/recup/` (environ 556 Mio). | Ce périmètre contient aussi du stock historique : la différence avec les 270 images du jour ne veut pas dire « trois images manquantes ». Comparer par empreinte. |
| Import GAMMA | [PR #12](https://github.com/propann/KERNEL-KOMBAT-II/pull/12), `8662c7d` : 70 fichiers examinés dans le dossier du jeu, 69 déjà présents d’après le rapport d’import, un nouveau décor `datacenter.jpg` hors de `public/` ; index de 135 planches violettes ou magenta dans le stock existant. | Cette passe ne couvre que le dossier local ayant été scanné, pas toutes les productions de la journée. Aucun visuel en jeu remplacé. |
| Tux sorcier | Arène [PR #9](https://github.com/propann/KERNEL-KOMBAT-II/pull/9) à `8098539` ; salon [PR #11](https://github.com/propann/KERNEL-KOMBAT-II/pull/11) à `6c6fadb`, pose assise fixe des deux côtés. | Deux lots publiés séparément. Consigner le SHA et les preuves de la recette commune avant promotion. |
| Clippy | Branche `tache/H2H3-clippy` à `b55b221` : atlas d’arène et de salon présents, faits à partir d’une planche transparente déjà disponible. La documentation de la branche indique des poses directionnelles provisoires. | Le dossier scanné par la PR #12 ne contenait pas de Clippy à fond violet. Cela ne prouve pas qu’il n’existe pas dans les 15 planches du jour. Vérifier les nouvelles sources avant de valider ou de redessiner. Le pilote n’est pas le lot final. |
| Règles des agents | [PR #8](https://github.com/propann/KERNEL-KOMBAT-II/pull/8) : référence des planches violettes, récupération locale par Vibe sur demande, exports séparés. [PR #10](https://github.com/propann/KERNEL-KOMBAT-II/pull/10) : règle graphique et assise fixe. | PR ouvertes. La branche de déploiement `deploy/coolify` reste à `fcbe4f4`. |

## Reprise le 16 décembre : graphismes des joueurs

1. **Récupérer et rapprocher.** Sur ordre, Vibe compare le dossier du jeu de GAMMA et ses sous-dossiers avec le bilan des 270 images. Pour chaque lot, lister le fichier, l’empreinte, la présence locale et dans Git, et la présence d’un fond violet. Si le fichier n’est pas sur GAMMA, noter « à récupérer » et ne pas le déclarer absent de la production. Importer les nouvelles sources dédupliquées dans `assets-src/`, originaux intacts.
2. **Finir la recette commune Tux** avant d’étendre le gabarit : même build, salon à deux avec assises fixes, solo jusqu’à la revanche et duel v1 complet. Ne pas confondre les variantes de pingouin.
3. **Reprendre Clippy en premier.** Comparer les 15 planches du jour à l’atlas provisoire. Retenir la planche violette validée par usage ; préserver les détails violets au détourage. Contrôler les vraies vues de marche et de repos dans quatre directions, une image fixe à chaque siège (chaise séparée) et les animations de combat des deux côtés. Si une pose manque après comparaison, noter la pose exacte à produire.
4. **Continuer un personnage à la fois.** Pour chaque remplacement, consigner le nom et l’empreinte de la source, le chemin de l’export, la PR et son SHA, les captures et résultats de recette, puis les dessins restants. Ne pas remplacer un visuel fonctionnel par un substitut non vérifié. Aucun changement de gameplay, fusion ou déploiement dans ce bilan.

### Rapprochement ciblé : 15 sources Clippy du 15 décembre

L’index des dessins donne les noms originaux candidats et les tailles ci-dessous. Aucun nom ni aucune taille exacte ne correspond à un blob des trois arbres vérifiés (`b0a92a2`, `8662c7d`, `b55b221`). Cela n’exclut pas une version réencodée ni un fichier non suivi sur GAMMA. Au prochain import sur ordre : rechercher ces noms dans le dossier du jeu, comparer par SHA-256, puis vérifier le fond et les poses. Si un original manque sur GAMMA, reprendre le fichier correspondant dans le stock des dessins plutôt que le redessiner à l’aveugle.

| Nom original candidat | Octets |
|---|---:|
| `exec-3b6298a0-93e8-4257-8aa9-eff28a2c373a.png` | 2280534 |
| `exec-c5d990ab-8854-4fe4-8c7c-298511edcfe1.png` | 1982148 |
| `exec-d994f233-53af-4a45-b1d6-ae1bad16f870.png` | 2198075 |
| `exec-41fd30ec-78c8-4dc7-bc67-ccd2df2f1009.png` | 1785554 |
| `exec-f1f6f8f5-8195-4314-bc0e-4ae2b53e80a8.png` | 1767599 |
| `exec-6747cbe3-1995-4e86-b5a7-85eb6b0cc5e8.png` | 1895936 |
| `exec-db31c099-9fc0-412c-a63d-beab2a278a90.png` | 2174699 |
| `exec-cfdb9267-b0db-49ea-ae6b-9afdbe0c9127.png` | 2232568 |
| `exec-767fcd4b-894c-449f-8974-bdfbfb6de383.png` | 1761733 |
| `exec-d8e837e4-53a3-4d4c-ade4-e656f50193bf.png` | 1924223 |
| `exec-6699abe8-affc-4bb1-b9e2-aba7fb60db61.png` | 2166278 |
| `exec-303ca9b8-dd7d-4638-a48a-70bf06fee7e6.png` | 1736351 |
| `exec-88857a57-46dc-4cfa-b66e-5c4a6d756002.png` | 2146015 |
| `exec-8dedde96-0c32-4d8f-b1c2-8a6ca3492dd2.png` | 1674248 |
| `exec-4b46641f-c8da-4f9d-bbc6-67c69fdad302.png` | 1979188 |

### Contrôles techniques avant de réemployer le découpeur

- En recette Tux, préserver les deux groupes de tests dans `tests/spritesManifest.test.ts` ainsi que `--out-dir` de la PR #9 et les options de détourage/alignement de la PR #11. Ne pas prendre un côté en bloc si un conflit apparaît.
- Deux cas à tester à l’export avant de réemployer `tools/cut_sprites.py` : (1) `--key-magenta` sans alignement doit sauvegarder l’alpha, au lieu de recopier le PNG original ; (2) une case presque pleine doit rester dans sa cellule après alignement, sans débordement ni rognage. Ces écarts sont visibles dans le code de la PR #11 ; aucun défaut n’est établi sur les exports Tux existants.
- Le stock dans `assets-src/` n’est pas servi comme asset Vite, mais reste copié par le Dockerfile actuel (`COPY . .`). Mesurer l’image Docker et vérifier les références avant une éventuelle exclusion, dans un lot séparé.
