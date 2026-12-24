// KERNEL KOMBAT II — parcours du mode Arcade (docs/ARCADE.md § 2 et 3), code pur.
// À ne pas confondre avec src/shared/arcade/ : la borne « Command Arcade », un autre mini-jeu.
import type { FighterId, StageId } from '../../types/game.ts';
import { getFighterById } from '../fighters.ts';

/** Lieux de la spécification. Deux n'ont pas encore de dessin, voir ARENA_STAGE. */
export type ArenaId = 'openspace' | 'datacenter' | 'cisco_room' | 'redmond_cathedral' | 'campus_roof';

/** Arène réellement dessinée pour chaque lieu : la salle Cisco et le toit utilisent un décor existant. */
export const ARENA_STAGE: Record<ArenaId, StageId> = {
  openspace: 'openspace',
  datacenter: 'datacenter',
  redmond_cathedral: 'redmond_cathedral',
  cisco_room: 'datacenter',
  campus_roof: 'redmond_cathedral',
};

export type OpponentRole = 'regular' | 'rival' | 'boss';

export interface ArcadeOpponent {
  fighterId: FighterId;
  arena: ArenaId;
  stageId: StageId;
  role: OpponentRole;
}

export const FIGHT_COUNT = 7;
/** Le niveau bonus suit le combat 3 (index 2). */
export const BONUS_AFTER_STEP = 2;
export const BOSS_STEP = FIGHT_COUNT - 1;

export const RIVALS: Record<FighterId, FighterId> = {
  linus: 'stallman',
  stallman: 'linus',
  arch: 'debian',
  debian: 'arch',
  redhat: 'tux',
  tux: 'redhat',
  clippy: 'cortana',
  cortana: 'clippy',
  bsod: 'explorer',
  explorer: 'bsod',
  ballmer: 'gates',
  gates: 'ballmer',
};

type Leg = [FighterId, ArenaId];

const VS_WINDOWS: Leg[] = [
  ['clippy', 'openspace'],
  ['explorer', 'openspace'],
  ['cortana', 'datacenter'],
  ['bsod', 'cisco_room'],
  ['ballmer', 'redmond_cathedral'],
];

const VS_LINUX: Leg[] = [
  ['debian', 'openspace'],
  ['redhat', 'openspace'],
  ['tux', 'datacenter'],
  ['arch', 'cisco_room'],
  ['stallman', 'datacenter'],
];

/** Les 7 combats d'un perso : 5 adversaires du camp d'en face, son rival, puis le boss. */
export function buildArcadeRoute(fighterId: FighterId): ArcadeOpponent[] {
  const isLinux = getFighterById(fighterId).faction === 'linux';
  const legs: [FighterId, ArenaId, OpponentRole][] = [
    ...(isLinux ? VS_WINDOWS : VS_LINUX).map(([id, arena]): [FighterId, ArenaId, OpponentRole] => [id, arena, 'regular']),
    [RIVALS[fighterId], isLinux ? 'redmond_cathedral' : 'datacenter', 'rival'],
    [isLinux ? 'gates' : 'linus', 'campus_roof', 'boss'],
  ];
  return legs.map(([id, arena, role]) => ({ fighterId: id, arena, stageId: ARENA_STAGE[arena], role }));
}

/** Camp du rack bonus : celui d'en face. */
export function rackTheme(fighterId: FighterId): 'windows' | 'linux' {
  return getFighterById(fighterId).faction === 'linux' ? 'windows' : 'linux';
}

/** Linus « Kernel Panic » : la version boss de Linus, et seulement elle. */
export function isKernelPanic(opponent: ArcadeOpponent): boolean {
  return opponent.role === 'boss' && opponent.fighterId === 'linus';
}
