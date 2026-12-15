# AGENTS.md

Les règles de travail des agents de code (Codex, Gemini, Cursor, Claude…) sont dans **`CLAUDE.md`**
à la racine du dépôt : elles s'appliquent à tous les agents, sans exception.

Résumé :
- Lire `docs/VISION.md`, `docs/ARCHITECTURE.md`, puis prendre **une** tâche prête dans `docs/TACHES.md`.
- `npm run check` doit passer avant chaque commit.
- Le serveur fait autorité ; `src/shared/` reste du code pur ; un seul moteur de règles de combat.
- Une tâche = une branche `tache/<ID>-<mot-clé>` = une PR ; cocher la tâche et les corrections à la fin.
