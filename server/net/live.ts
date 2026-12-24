// État en direct publié par /api/health : salon v1 ET monde v2.
import { getActiveBattleRuntime } from './battle.ts';
import { lobbyPlayers } from './state.ts';
import { worldLiveState } from './worldWs.ts';

export function readLiveState(): { onlinePlayers: number; matchActive: boolean } {
  const world = worldLiveState();
  // Un même compte peut avoir un onglet dans chaque version : il compte une seule fois.
  return {
    onlinePlayers: new Set([...lobbyPlayers.keys(), ...world.userIds]).size,
    matchActive: Boolean(getActiveBattleRuntime()) || world.matchActive,
  };
}
