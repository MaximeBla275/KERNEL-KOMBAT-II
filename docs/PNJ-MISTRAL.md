# PNJ du salon et Mistral

Tux, Linus et Clippy ont chacun une fiche versionnée dans `src/shared/world/personas/`.
Le joueur parle à un PNJ à proximité ; le serveur contrôle la présence et la distance
dans la salle avant d'accepter le dialogue. La personnalité, ses exemples de ton et le
contexte public du jeu forment le message système. Seul le texte adressé au PNJ
(jusqu'à 200 caractères) est envoyé à Mistral, sans chat général, identifiant du compte
ou outils. La réponse est du texte et passe par le seul WebSocket du demandeur.

## Coolify — sur un build contenant le lot C et le durcissement

- Ajouter `MISTRAL_API_KEY` à l'application KERNEL KOMBAT II, dans ses variables
  secrètes **d'exécution uniquement**. Ne pas l'ajouter au build, à Git ni à une
  variable `VITE_*`. Une clé dédiée au jeu permet de l'isoler et de la révoquer.
- Laisser `NPC_LLM_ENABLED=false` jusqu'au test autorisé. La clé seule n'active rien.
  Pour le test isolé, passer à `true` et fixer par exemple `NPC_DAILY_QUOTA=10`.
- Le service appelle uniquement l'URL Mistral officielle sans suivre les redirections,
  utilise `ministral-3b-2512`, et attend au plus quatre secondes. Il applique par
  défaut 5 s entre messages, 12/h par joueur et 100 tentatives/jour par processus.
  Les tentatives concurrentes ou en échec consomment leur place. Le quota local se
  réinitialise au redémarrage : ce n'est pas un plafond de facturation Mistral.
- Sans clé, si désactivé, si l'appel expire ou si le plafond global est atteint,
  réponse locale ; les limites anti-spam par joueur restent appliquées.
- Sur la recette, adresser une phrase simple à chaque PNJ à proximité et vérifier
  trois réponses françaises marquées « généré », sans révéler ni journaliser la clé.
  Remettre `NPC_LLM_ENABLED=false` pour retrouver les répliques locales sans retirer
  la clé, ou la révoquer côté Mistral si nécessaire. Ne pas toucher à `/data`.

Référence : [Mistral Chat Completions](https://docs.mistral.ai/fr/inference/conversations/chat-completion).
