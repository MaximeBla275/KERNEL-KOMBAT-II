import { TRAINING_CARDS } from '../data/training';
import type { CommandOS } from '../types/game';

export const DEX_FAMILIES: Readonly<Record<CommandOS, readonly string[]>> = {
  linux: ['pwd', 'ls', 'cat', 'grep', 'df', 'du', 'ip', 'id', 'stat', 'systemctl', 'journalctl', 'sha256sum'],
  windows: ['ipconfig', 'whoami', 'get-location', 'get-childitem', 'get-service', 'get-volume', 'get-acl', 'get-filehash', 'get-winevent'],
  cisco: ['version', 'ip interface brief', 'ip route', 'vlan brief', 'users', 'ntp status', 'access-lists', 'logging'],
};
const extra: Readonly<Record<string, string>> = {
  cat: 'Affiche le contenu d’un fichier texte.',
  grep: 'Sélectionne les lignes de texte qui correspondent à un motif.',
  du: 'Estime la place occupée par un fichier ou un répertoire.',
};
const combatCards = Object.entries(DEX_FAMILIES).flatMap(([system, commands]) => commands.map(name => {
  const command = system === 'cisco' ? 'show ' + name : name;
  const card = TRAINING_CARDS.find(entry => entry.system === system && (entry.command.toLowerCase() === command || entry.command.toLowerCase().startsWith(command + ' ')));
  return {
    id: 'combat:' + system + ':' + name, system, command, source: 'Combat local',
    explanation: card ? card.question + ' ' + card.explanation : (extra[name] ?? 'Consulte le manuel de ce système pour la syntaxe.'),
    example: card?.command,
  };
}));
export const DEX_CARDS = [
  ...TRAINING_CARDS.map(card => ({ id: 'atelier:' + card.id, system: card.system, command: card.command, source: 'Atelier', explanation: card.question + ' ' + card.explanation, example: card.command })),
  ...combatCards,
];
