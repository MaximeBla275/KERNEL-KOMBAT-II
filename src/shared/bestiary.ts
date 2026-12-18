import type { FighterId } from '../types/game';

/** Première famille de créatures du Champ de Bugs : graphismes existants, pas de nouveau roster. */
export const BESTIARY = [
  { id: 'fantome-bsod', fighterId: 'bsod', name: 'Fantôme BSOD', location: 'Champ de Bugs', description: 'Un écran bleu égaré qui hante les journaux du système.', tactic: 'Cherche d’abord des indices dans un journal. Alterne deux commandes de lecture pour ne pas faire surchauffer le terminal.', commands: ['grep', 'cat'] },
  { id: 'automate-trombone', fighterId: 'clippy', name: 'Automate Trombone', location: 'Champ de Bugs', description: 'Un assistant oublié qui prend toute demande pour une urgence.', tactic: 'Commence par vérifier ta position et le contenu du dossier. Espace tes attaques au lieu de répéter la même commande.', commands: ['pwd', 'ls'] },
  { id: 'golem-rouille', fighterId: 'explorer', name: 'Golem Rouillé', location: 'Champ de Bugs', description: 'Un vieux gardien de dossiers qui traîne son sablier entre les herbes.', tactic: 'Fais un inventaire court. Change de commande d’une attaque à l’autre et garde un œil sur la surchauffe.', commands: ['ls', 'df'] },
] as const satisfies readonly { id: string; fighterId: FighterId; name: string; location: string; description: string; tactic: string; commands: readonly string[] }[];

export const BESTIARY_FIGHTERS: readonly FighterId[] = BESTIARY.map(entry => entry.fighterId);

export function findCreature(fighterId: FighterId) {
  return BESTIARY.find(entry => entry.fighterId === fighterId);
}
