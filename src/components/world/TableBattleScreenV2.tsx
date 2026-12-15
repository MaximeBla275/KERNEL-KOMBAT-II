// D5/E5 — arène v2 au-dessus du monde : convertit le BattleState v2 reçu par le
// WebSocket et réutilise MinimalBattleScreen (rendu arène v1, inchangé).
// Le monde reste chargé derrière (overlay plein écran, comme ARCHITECTURE.md § 6).
import React, { useEffect, useMemo, useState } from 'react';
import { MinimalBattleScreen } from '../MinimalBattleScreen';
import type { UserProfile } from '../../types/multiplayer.ts';
import { v2BattleToNet, v2EventToNet, type V2Battle, type V2Event } from './tableBattleV2.ts';

interface TableBattleScreenV2Props {
  me: UserProfile;
  battle: V2Battle;
  lastEvent: V2Event | null;
  eventSeq: number;
  /** décalage horloge serveur (serverTime - Date.now() au welcome) */
  serverOffsetMs: number;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onTyping: (text: string) => void;
  onExecute: (text: string) => void;
  onLeave: () => void;
}

export function TableBattleScreenV2({
  me,
  battle,
  lastEvent,
  eventSeq,
  serverOffsetMs,
  audioEnabled,
  onToggleAudio,
  onTyping,
  onExecute,
  onLeave,
}: TableBattleScreenV2Props) {
  // gagnant du round en cours (pour la pose victory en ROUND_END / MATCH_OVER)
  const [winnerSide, setWinnerSide] = useState<'p1' | 'p2' | 'draw' | undefined>(undefined);
  useEffect(() => {
    if (lastEvent && lastEvent.k === 'round') {
      setWinnerSide(lastEvent.winner === 0 ? 'draw' : lastEvent.winner === 1 ? 'p1' : 'p2');
    }
  }, [lastEvent, eventSeq]);

  const netBattle = useMemo(
    () => v2BattleToNet(battle, { winnerSide, spectatorCount: 0, serverOffsetMs }),
    [battle, winnerSide, serverOffsetMs]
  );
  const netEvent = useMemo(
    () => (lastEvent ? v2EventToNet(lastEvent, battle.battleId) : null),
    [lastEvent, eventSeq, battle.battleId]
  );

  return (
    <MinimalBattleScreen
      me={me}
      battle={netBattle}
      lastAttackEvent={netEvent}
      attackEventSeq={eventSeq}
      audioEnabled={audioEnabled}
      onToggleAudio={onToggleAudio}
      onTyping={onTyping}
      // v2 : le serveur mesure lui-même la durée de frappe (battle:exec = { text })
      onExecute={(text) => onExecute(text)}
      onLeave={onLeave}
    />
  );
}
