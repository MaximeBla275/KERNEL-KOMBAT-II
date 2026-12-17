import type { TrainingSystem } from '../shared/trainingAffinities';

export const TRAINING_LEVELS = ['Débutant', 'Intermédiaire', 'Admin', 'Expert'] as const;
export type TrainingLevel = typeof TRAINING_LEVELS[number];
export type TrainingMode = 'tssr' | 'defense';

type Card = {
  id: string;
  system: TrainingSystem;
  mode: TrainingMode;
  level: TrainingLevel;
  question: string;
  command: string;
  explanation: string;
};

function cards(system: TrainingSystem, mode: TrainingMode, entries: readonly (readonly [string, TrainingLevel, string, string, string])[]): Card[] {
  return entries.map(([id, level, question, command, explanation]) =>
    ({ id: system + '-' + id, system, mode, level, question, command, explanation }));
}

// Texte pédagogique uniquement. Aucune commande n'est transmise à un terminal.
export const TRAINING_CARDS: readonly Card[] = [
  ...cards('linux', 'tssr', [
    ['pwd', 'Débutant', 'Affiche le chemin du répertoire courant.', 'pwd', 'pwd indique où tu te trouves.'],
    ['ls', 'Débutant', 'Liste les fichiers, y compris les fichiers cachés, en format détaillé.', 'ls -la', '-l détaille les entrées, -a inclut les entrées cachées.'],
    ['df', 'Intermédiaire', 'Affiche l’espace libre par système de fichiers en unités lisibles.', 'df -h', 'À distinguer de du, qui mesure l’espace occupé par des fichiers.'],
    ['ip', 'Intermédiaire', 'Affiche brièvement les adresses de toutes les interfaces.', 'ip -br addr', 'Cherche le statut et l’adresse de chaque carte.'],
    ['systemctl', 'Admin', 'Consulte l’état du service nginx.', 'systemctl status nginx', 'Vérifie s’il tourne et lis ses derniers messages.'],
    ['journal', 'Expert', 'Dans le journal de nginx, lis les dix dernières entrées sans pager.', 'journalctl -u nginx -n 10 --no-pager', '-u limite le journal au service et -n limite le nombre de lignes.'],
  ]),
  ...cards('linux', 'defense', [
    ['id', 'Débutant', 'Vérifie ton UID et tes groupes.', 'id', 'Les groupes aident à comprendre d’où viennent les droits.'],
    ['perm', 'Intermédiaire', 'Affiche les permissions du fichier de scénario audit.log.', 'stat audit.log', 'Le mode et le propriétaire permettent de vérifier l’accès attendu.'],
    ['hash', 'Admin', 'Calcule le SHA-256 de la sauvegarde fictive backup.tar.', 'sha256sum backup.tar', 'Compare à une empreinte de référence obtenue par un canal fiable.'],
    ['warning', 'Expert', 'Lis les dix derniers avertissements et erreurs du journal simulé.', 'journalctl -p warning -n 10 --no-pager', 'Les messages servent à investiguer, ils ne suffisent pas à attribuer un incident.'],
  ]),
  ...cards('windows', 'tssr', [
    ['location', 'Débutant', 'Dans PowerShell, affiche le répertoire courant.', 'Get-Location', 'Le chemin affiché indique le contexte courant.'],
    ['child', 'Débutant', 'Liste le contenu du dossier courant avec le nom complet de la commande.', 'Get-ChildItem', 'Retourne les éléments du dossier.'],
    ['ipconfig', 'Intermédiaire', 'Affiche la configuration IP détaillée des cartes réseau.', 'ipconfig /all', 'On y trouve notamment DHCP, DNS et adresses IP.'],
    ['service', 'Admin', 'Consulte le service Spouleur d’impression par son nom système.', 'Get-Service -Name Spooler', 'Le statut indique si le service est démarré.'],
    ['volume', 'Expert', 'Liste les volumes PowerShell et leurs informations de stockage.', 'Get-Volume', 'On distingue les lecteurs, volumes et leur espace restant.'],
  ]),
  ...cards('windows', 'defense', [
    ['whoami', 'Débutant', 'Identifie le compte de la session.', 'whoami', 'Confirme l’identité avant un diagnostic de droits.'],
    ['acl', 'Intermédiaire', 'Consulte les droits du fichier fictif audit.log.', 'Get-Acl audit.log', 'Compare la liste de contrôle d’accès à la politique attendue.'],
    ['hash', 'Admin', 'Calcule l’empreinte SHA-256 du fichier de scénario backup.zip.', 'Get-FileHash backup.zip -Algorithm SHA256', 'Vérifie l’intégrité avant restauration.'],
    ['events', 'Expert', 'Lis les cinq événements les plus récents du journal Système.', 'Get-WinEvent -LogName System -MaxEvents 5', 'Note heure, source et identifiant de l’événement.'],
  ]),
  ...cards('macos', 'tssr', [
    ['version', 'Débutant', 'Affiche le numéro de version de macOS avec sw_vers.', 'sw_vers -productVersion', 'Ce numéro est utile pour vérifier la compatibilité.'],
    ['files', 'Débutant', 'Affiche les entrées cachées et détaillées du dossier.', 'ls -la', 'Sur macOS aussi, -l détaille et -a inclut les entrées masquées.'],
    ['disk', 'Intermédiaire', 'Liste les disques et partitions sans les modifier.', 'diskutil list', 'Repère les volumes sans les formater ni les monter.'],
    ['interfaces', 'Admin', 'Affiche les ports matériels et leur nom d’interface.', 'networksetup -listallhardwareports', 'Le nom d’une interface n’est pas toujours en0.'],
    ['hardware', 'Expert', 'Affiche uniquement la catégorie matériel du rapport système.', 'system_profiler SPHardwareDataType', 'Identifie modèle et puce ; ne publie pas les identifiants de machine.'],
  ]),
  ...cards('macos', 'defense', [
    ['groups', 'Débutant', 'Consulte ton identité et tes groupes.', 'id', 'Le groupe admin et les autres groupes sont des éléments du diagnostic.'],
    ['acl', 'Intermédiaire', 'Affiche les ACL de audit.log en plus des permissions classiques.', 'ls -le audit.log', 'L’option -e affiche les entrées ACL sur macOS.'],
    ['hash', 'Admin', 'Utilise shasum pour le SHA-256 du fichier fictif backup.zip.', 'shasum -a 256 backup.zip', '-a 256 choisit SHA-256.'],
    ['sip', 'Expert', 'Consulte l’état de System Integrity Protection, sans le modifier.', 'csrutil status', 'SIP est une protection système ; cet exercice ne la désactive pas.'],
  ]),
  ...cards('omarchy', 'tssr', [
    ['help', 'Débutant', 'Affiche la liste des commandes de la CLI Omarchy.', 'omarchy commands', 'Utilise ce répertoire pour découvrir les actions disponibles.'],
    ['themes', 'Débutant', 'Liste les thèmes disponibles sans changer de thème.', 'omarchy theme list', 'list affiche les thèmes, contrairement à set qui applique un changement.'],
    ['pacman', 'Intermédiaire', 'Consulte les métadonnées du paquet bash installé.', 'pacman -Qi bash', '-Q interroge la base locale, -i affiche les détails.'],
    ['failed', 'Admin', 'Liste les unités systemd dans l’état failed.', 'systemctl --failed', 'Identifie l’unité concernée avant de la relancer.'],
    ['debug', 'Expert', 'Affiche les informations de diagnostic proposées par Omarchy.', 'omarchy debug', 'Lis et expurge les informations locales avant un éventuel partage.'],
  ]),
  ...cards('omarchy', 'defense', [
    ['identity', 'Débutant', 'Vérifie ton identité et les groupes de la session.', 'id', 'Les droits viennent notamment des groupes.'],
    ['owner', 'Intermédiaire', 'Vérifie quel paquet installé fournit le fichier /usr/bin/bash.', 'pacman -Qo /usr/bin/bash', '-Qo demande à la base locale à quel paquet appartient un fichier.'],
    ['hash', 'Admin', 'Calcule le SHA-256 d’un fichier de scénario backup.tar.', 'sha256sum backup.tar', 'L’empreinte est utile si la référence est fiable.'],
    ['journal', 'Expert', 'Consulte les dix derniers avertissements du démarrage courant sans pager.', 'journalctl -b -p warning -n 10 --no-pager', '-b limite la recherche à la session de démarrage courante.'],
  ]),
  ...cards('cisco', 'tssr', [
    ['version', 'Débutant', 'Affiche la version et les informations du routeur simulé.', 'show version', 'Permet d’identifier la plate-forme et la version IOS.'],
    ['ip', 'Intermédiaire', 'Affiche le résumé des interfaces IPv4.', 'show ip interface brief', 'Repère les adresses ainsi que les états de liaison et de protocole.'],
    ['route', 'Admin', 'Affiche la table de routage IPv4 du routeur simulé.', 'show ip route', 'Lis les réseaux, la source des routes et leur prochain saut.'],
    ['vlan', 'Expert', 'Affiche le résumé des VLAN du commutateur simulé.', 'show vlan brief', 'Lis les associations entre ports et VLAN côté commutateur.'],
  ]),
  ...cards('cisco', 'defense', [
    ['users', 'Débutant', 'Liste les sessions présentes sur l’équipement simulé.', 'show users', 'Vérifie que les sessions correspondent à l’exploitation prévue.'],
    ['ntp', 'Intermédiaire', 'Contrôle l’état de la synchronisation horaire.', 'show ntp status', 'Une heure fiable aide à rapprocher les événements.'],
    ['acl', 'Admin', 'Affiche les listes d’accès configurées sur l’équipement simulé.', 'show access-lists', 'Compare l’ordre et le contenu des règles à la politique attendue.'],
    ['logs', 'Expert', 'Consulte les journaux disponibles sur l’équipement simulé.', 'show logging', 'Observe les événements et les paramètres de journalisation.'],
  ]),
];

export function matchesTrainingAnswer(card: Card, raw: string): boolean {
  const clean = (text: string) => text.trim().replace(/[ \t]+/g, ' ');
  const actual = clean(raw), expected = clean(card.command);
  return card.system === 'windows' || card.system === 'cisco'
    ? actual.toLowerCase() === expected.toLowerCase()
    : actual === expected;
}
