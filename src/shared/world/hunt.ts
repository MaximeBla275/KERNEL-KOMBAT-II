import type { FighterId, ShellPack } from '../../types/game';

export const ROUTE_MONSTERS = {
  'fantome-bsod': { name: 'Fantôme BSOD', fighter: 'bsod', sheet: 'bsod_world', shell: 'windows', reward: 6 },
  'golem-rouille': { name: 'Golem Rouillé', fighter: 'explorer', sheet: 'explorer_world', shell: 'windows', reward: 8 },
} as const satisfies Record<string, { name: string; fighter: FighterId; sheet: string; shell: ShellPack; reward: number }>;

export type RouteMonster = keyof typeof ROUTE_MONSTERS;
export const HUNT_COOLDOWN_MS = 60_000;
export function isRouteMonster(value: unknown): value is RouteMonster {
  return typeof value === 'string' && Object.hasOwn(ROUTE_MONSTERS, value);
}
