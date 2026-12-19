import type { FighterId } from '../types/game';

/** Première famille de créatures du Champ de Bugs : graphismes existants, pas de nouveau roster. */
const CLASSIC_CREATURES = [
  { id: 'fantome-bsod', fighterId: 'bsod', name: 'Fantôme BSOD', location: 'Champ de Bugs', description: 'Un écran bleu égaré qui hante les journaux du système.', tactic: 'Cherche d’abord des indices dans un journal. Alterne deux commandes de lecture pour ne pas faire surchauffer le terminal.', commands: ['grep', 'cat'] },
  { id: 'automate-trombone', fighterId: 'clippy', name: 'Automate Trombone', location: 'Champ de Bugs', description: 'Un assistant oublié qui prend toute demande pour une urgence.', tactic: 'Commence par vérifier ta position et le contenu du dossier. Espace tes attaques au lieu de répéter la même commande.', commands: ['pwd', 'ls'] },
  { id: 'golem-rouille', fighterId: 'explorer', name: 'Golem Rouillé', location: 'Champ de Bugs', description: 'Un vieux gardien de dossiers qui traîne son sablier entre les herbes.', tactic: 'Fais un inventaire court. Change de commande d’une attaque à l’autre et garde un œil sur la surchauffe.', commands: ['ls', 'df'] },
] as const satisfies readonly Creature[];

export interface Creature {
  id: string;
  fighterId: FighterId;
  name: string;
  location: string;
  description: string;
  tactic: string;
  commands: readonly string[];
  /** Identité visuelle indépendante du modèle de combat. */
  artTag?: string;
}

export const ROUTE_CREATURES = [
  { id: 'buffer-overflow', fighterId: 'explorer', artTag: 'buffer_overflow', name: 'Buffer Overflow', location: 'Route 01', description: 'Un amas de blocs instables qui déborde sur le chemin.', tactic: 'Observe ses mouvements, puis alterne tes commandes quand il laisse une ouverture.', commands: ['ls', 'df'] },
  { id: 'rootkit-stealth', fighterId: 'bsod', artTag: 'rootkit_stealth', name: 'Rootkit furtif', location: 'Route 01', description: 'Une silhouette sombre qui se fond dans l’herbe.', tactic: 'Commence par te repérer et garde une commande courte en réserve.', commands: ['pwd', 'ls'] },
  { id: 'fork-bomb', fighterId: 'clippy', artTag: 'fork_bomb', name: 'Bombe Fork', location: 'Parc du monde', description: 'Une petite nuée qui change de forme sans arrêt.', tactic: 'Alterner deux commandes t’évite de surchauffer pendant ses rafales.', commands: ['pwd', 'cat'] },
  { id: 'spyware', fighterId: 'clippy', artTag: 'malware_spyware', name: 'Espion des données', location: 'Parc du monde', description: 'Un œil curieux qui suit chaque geste du joueur.', tactic: 'Attends la fin de son attaque avant de riposter.', commands: ['grep', 'ls'] },
  { id: 'botnet', fighterId: 'explorer', artTag: 'boss_botnet', name: 'Botnet', location: 'Temple Linux', description: 'Une escouade de vieux terminaux qui agissent comme un seul monstre.', tactic: 'Ne cherche pas à tout faire en une fois : alterne des commandes simples.', commands: ['df', 'ls'] },
  { id: 'cron-demon', fighterId: 'bsod', artTag: 'cron_demon', name: 'Démon Cron', location: 'Temple Linux', description: 'Un gardien de l’horloge qui patrouille à heures fixes.', tactic: 'Regarde son rythme et garde ton terminal disponible entre deux attaques.', commands: ['cat', 'grep'] },
] as const satisfies readonly Creature[];

export const BESTIARY: readonly Creature[] = [...CLASSIC_CREATURES, ...ROUTE_CREATURES];
/** Les trois rencontres classiques restent dans les hautes herbes ; les autres ont leurs propres repères. */
export const BESTIARY_FIGHTERS: readonly FighterId[] = CLASSIC_CREATURES.map(entry => entry.fighterId);

export function findCreature(fighterId: FighterId): Creature | undefined {
  return CLASSIC_CREATURES.find(entry => entry.fighterId === fighterId);
}

export function findCreatureById(id: string): Creature | undefined {
  return BESTIARY.find(entry => entry.id === id);
}

export type RouteCreature = typeof ROUTE_CREATURES[number];

export function findRouteCreature(id: unknown): RouteCreature | undefined {
  return ROUTE_CREATURES.find(entry => entry.id === id);
}
