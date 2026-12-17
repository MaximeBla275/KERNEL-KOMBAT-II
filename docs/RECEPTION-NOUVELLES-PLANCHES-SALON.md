# Réception des nouvelles planches du salon

## Avant l'import

- Lot séparé de la mise en ligne du hall et du chat. Rien n'est importé avant la demande de récupération et l'arrivée des fichiers. Utiliser uniquement le dossier GAMMA du jeu confirmé pour la mission ; conserver les originaux intacts.
- Identifier les doublons par SHA-256 et noter la planche, sa provenance, son personnage, ses dimensions et sa destination dans l'index. Ranger les sources et intermédiaires dans `assets-src/`, hors image de production. Seuls les exports réellement utilisés (PNG transparent et manifeste) vont dans `public/`.
- **Avatars joueurs originaux** : nouveaux petits personnages du salon, distincts des combattants d'arène et des PNJ. Ne pas réutiliser un combattant comme substitut créatif et ne pas débloquer de secret dans ce lot.

## Ordre de validation

1. **Un joueur témoin** : portrait d'interface, repos et marche dans les quatre directions, pieds ancrés, raccord avec les portes, la caméra et la chaise dessinée à part.
2. **Assise et borne** : pose assise neutre fixe à gauche et à droite. Prévoir des petits gestes optionnels de jeu à la borne (mains sur les commandes, bouton/manette) dans un état séparé ; aucune animation de marche ou de respiration imposée en position assise. Échap rend les commandes du salon.
3. **Contrôle visuel** : fond violet détouré pour les sprites isolés, contours propres sur fond sombre et clair, aucun trou dans le personnage ; capture devant la borne et à une table. Arrière-plans opaques non détourés.
4. **Contrôle à deux fenêtres** : avatar, orientation, siège et activité arcade cohérents côté observateur ; aucun mouvement pendant le chat ou le mini-jeu. Le combattant d'arène, les règles et le protocole restent inchangés sans mission dédiée.
5. Quand ce premier avatar est validé, passer aux suivants un par un. Les compléments de Root Archmage et le K.O. allongé de Root Tux passent par l'inventaire des combattants, sans les rendre sélectionnables.

Vibe 1 prépare l'atlas et le manifeste ; Vibe 2 branche et rejoue les parcours sur le SHA assemblé. Livrer la liste des fichiers reçus, absents, doublons, exports utilisés et captures. Aucune promotion vers `deploy/coolify` dans le lot d'import.
