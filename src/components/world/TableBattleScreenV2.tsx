// D5/E5 — arène v2 au-dessus du monde : convertit le BattleState v2 reçu par le
// WebSocket et réutilise MinimalBattleScreen (rendu arène v1, inchangé).
// Le monde reste chargé derrière (overlay plein écran, comme ARCHITECTURE.md § 6).
import React, { useEffect, useMemo, useState } from 'react';
import { MinimalBattleScreen } from '../MinimalBattleScreen';
import type { UserProfile } from '../../types/multiplayer.ts';
import { t } from '../../shared/content/i18n.ts';
import { pauseNotice, v2BattleToNet, v2EventToNet, type V2Battle, type V2Event } from './tableBattleV2.ts';

interface TableBattleScreenV2Props {
  me: UserProfile;
  battle: V2Battle;
  lastEvent: V2Event | null;
  eventSeq: number;
  /** décalage horloge serveur (serverTime - Date.now() au welcome) */
  serverOffsetMs: number;
  /** heure serveur limite de retour du joueur coupé (événement disconnect) */
  graceUntil?: number | null;
  /** notre propre connexion est coupée : l'arène reste figée jusqu'au retour */
  offline?: boolean;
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
  graceUntil = null,
  offline = false,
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
    () => v2BattleToNet(offline ? { ...battle, phase: 'PAUSED' } : battle, { winnerSide, spectatorCount: 0, serverOffsetMs }),
    [battle, offline, winnerSide, serverOffsetMs]
  );
  const paused = battle.phase === 'PAUSED';
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!paused) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [paused]);
  const notice = pauseNotice(battle, graceUntil, now + serverOffsetMs);
  const banner = offline ? t('net.reconnecting') : notice && t('battle.paused', notice);
  const netEvent = useMemo(
    () => (lastEvent ? v2EventToNet(lastEvent, battle.battleId) : null),
    [lastEvent, eventSeq, battle.battleId]
  );

  return (
    // au-dessus de la barre et du menu du monde (z-10), sous les écrans de résultat (z-30)
    <div className="fixed inset-0 z-20">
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
    {banner && (
      <div className="fixed inset-x-0 top-1/3 z-40 flex justify-center px-4 pointer-events-none">
        <p role="status" className="border-2 border-amber-400 bg-slate-950/95 px-5 py-3 text-center text-sm font-bold text-amber-200 shadow-2xl">
          {banner}
        </p>
      </div>
    )}
    </div>
  );
}
