# RECETTE — chat du salon repliable + PWA #19 (2026-12-16, Vibe 2)

Branche : `recette/chat-repliable-767fdab` — part de `deploy/coolify @ 767fdab` (worktree dédié
`wt-recette`), **sans repartir de l’ancien candidat** `6e31860`. `deploy/coolify` non modifié, aucun push
vers cette branche, aucun Deploy/Coolify.

## Commits du lot

| SHA | Contenu |
|---|---|
| `82e09fc` | cherry-pick **PR #19 `7b87659`** (sw.js : cartes/accueil à jour après déploiement) — intégré **une seule fois**, parent = 767fdab |
| `e631ba0` | chat repliable + reset par salle + indicateur chibi/arène + tests |

## Présent / exclu

- **Présent** : chat repliable (bouton d’en-tête `CHAT — <salle>`), badge de non-lus quand replié,
  remise à zéro à la réouverture, **Entrée** rouvre + focus la saisie, **Échap** rend le focus et les
  contrôles, aucun déplacement pendant la saisie (touche maintenue testée), **aucun message du hall
  affiché dans le labo** (reset au changement de salle + chatLog serveur par salle), chat isolé par
  salle (message du labo invisible dans le hall), indicateur `salon : chibi · arène : <fighter>`,
  dialogues PNJ **séparés** du chat (overlay NpcDialog inchangé), répliques **locales** actives
  (Mistral désactivé, aucune clé touchée), PR #19.
- **Exclu / en attente** : **tileset de Vibe 1 non raccordé** — aucun SHA reçu à cette heure
  (collisions, spawn, portes, sièges, borne, PNJ à préserver au raccordement). Docker/PWA install
  réelle : non vérifié en headless GAMMA. Deux claviers USB : matériel non testé.

## Preuves

- `npm run check` sur le SHA du lot : **25 fichiers, 362/362 tests OK + build OK**
  (dont 7 nouveaux tests `tests/world-chat-panel.test.ts` : repli, non-lus, reset salle).
- Harnais chat (2 navigateurs) : **19/19 OK** — envoi/réception hall, nom de salle, repli + badge = 2,
  réouverture sans badge, Entrée → focus, saisie sans déplacement, envoi « zz » reçu par A, Échap →
  focus rendu → l’avatar rebouge, hall → labo sans aucun message du hall + `CHAT — linux_lab`,
  message labo invisible côté hall, indicateur chibi/arène visible.
- Harnais monde complet sur le même SHA : **TOUT OK (exit 0)** — salon 2 joueurs (chibi, borne
  (160,96) → mini-jeu, Échap, PNJ Tux réplique locale FR, immobile en saisie), duel v2
  (sièges → countdown → duel unique → résultat avec noms + tableId → revanche → forfait),
  solo invité → MATCH TERMINÉ → revanche, versus local (Tab → focus P2, commande J2,
  **K.O. gagné par J2**, revanche).
- Captures : `captures/chat-avant/chat-avant-hall.png` (767fdab : **0 bouton replier, 0 badge**)
  et `captures/chat-apres/chat-1-hall.png`, `chat-2-replie-badge.png`, `chat-3-lab.png`
  (nouveau SHA : bouton, badge « 2 », salle `linux_lab`).
