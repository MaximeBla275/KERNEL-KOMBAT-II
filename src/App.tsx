import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { SCREEN_IMAGES } from './data/screens';
import { CharacterSheetModal } from './components/CharacterSheetModal';
import { LocalGame } from './components/LocalGame';
import { MinimalBattleScreen } from './components/MinimalBattleScreen';
import { RpgLobby } from './components/RpgLobby';
import { soundEngine } from './engine/soundEngine';
import {
  ChatMessage,
  LobbySnapshot,
  NetBattleAttackEvent,
  NetBattleState,
  UserProfile,
} from './types/multiplayer';

const EMPTY_SNAPSHOT: LobbySnapshot = {
  players: [],
  chat: [],
  seats: { seat1: null, seat2: null },
  countdownSec: null,
  activeBattle: null,
};

function ModeSelect({ onPick }: { onPick: (mode: 'solo' | 'net') => void }) {
  return (
    <div
      className="min-h-screen bg-[#0b0e17] bg-cover bg-center text-slate-100 flex flex-col items-center justify-center gap-8 relative"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.title})` }}
    >
      <div className="absolute inset-0 bg-black/55 pointer-events-none" />
      <div className="relative text-center flex flex-col gap-4">
        <h1 className="font-['Press_Start_2P'] text-2xl md:text-4xl text-amber-400 drop-shadow-[0_0_14px_rgba(251,191,36,0.45)]">
          KERNEL KOMBAT II
        </h1>
        <p className="font-['Press_Start_2P'] text-[9px] text-slate-200">SYSADMIN EDITION — CHOISIS TON MODE</p>
      </div>
      <div className="relative flex flex-col gap-4 w-80">
        <button
          onClick={() => onPick('solo')}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-amber-500/15 border border-amber-400/60 text-amber-300 hover:bg-amber-500/30 transition-colors text-left"
        >
          SOLO
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">Partie locale contre l'IA — aucun compte requis</span>
        </button>
        <button
          onClick={() => onPick('net')}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-sky-500/15 border border-sky-400/60 text-sky-300 hover:bg-sky-500/30 transition-colors text-left"
        >
          RÉSEAU
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">Multijoueur en ligne via le serveur WebSocket — compte requis</span>
        </button>
      </div>
    </div>
  );
}

export default function App() {
  // Keep auth Bearer token strictly in React memory (never persisted in Web Storage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [snapshot, setSnapshot] = useState<LobbySnapshot>(EMPTY_SNAPSHOT);
  const [activeBattle, setActiveBattle] = useState<NetBattleState | null>(null);
  const [isSpectating, setIsSpectating] = useState(false);

  const [lastAttackEvent, setLastAttackEvent] = useState<NetBattleAttackEvent | null>(null);
  const [attackEventSeq, setAttackEventSeq] = useState(0);

  const [sheetOpen, setSheetOpen] = useState(false);
  // ?mute=1 dans l'URL coupe le son au démarrage (pratique en local / accessibilité).
  const [audioEnabled, setAudioEnabled] = useState(
    () => !new URLSearchParams(window.location.search).has('mute')
  );

  // Deux versions en parallèle : 'solo' (100% local, sans compte) et 'net'
  // (multijoueur via WebSocket). ?mode=solo|net dans l'URL pré-sélectionne.
  const [appMode, setAppMode] = useState<'solo' | 'net' | null>(() => {
    const m = new URLSearchParams(window.location.search).get('mode');
    return m === 'solo' || m === 'net' ? m : null;
  });

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  const sendWs = useCallback((event: string, data: Record<string, unknown> = {}) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ event, data }));
    }
  }, []);

  const refreshProfile = useCallback(async (authToken: string) => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) setUser(data.user);
      }
    } catch {
      // Ignore transient refresh failures
    }
  }, []);

  // Configure sound engine when audio toggle changes
  useEffect(() => {
    soundEngine.configure({
      musicEnabled: audioEnabled,
      sfxEnabled: audioEnabled,
      musicVolume: 0.4,
      sfxVolume: 0.75,
    });
  }, [audioEnabled]);

  // Connect & auto-reconnect WebSocket once authenticated
  useEffect(() => {
    if (!token) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const connect = () => {
      if (cancelled || !tokenRef.current) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ event: 'auth', data: { token: tokenRef.current } }));
      };

      ws.onmessage = (ev) => {
        let msg: { event?: string; data?: unknown };
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }

        switch (msg.event) {
          case 'auth:ok': {
            const payload = msg.data as { user?: UserProfile };
            if (payload?.user) setUser(payload.user);
            break;
          }

          case 'auth:error': {
            setToken(null);
            setUser(null);
            setActiveBattle(null);
            setIsSpectating(false);
            break;
          }

          case 'lobby:snapshot': {
            const snap = msg.data as LobbySnapshot;
            setSnapshot(snap);
            setActiveBattle(snap.activeBattle ?? null);
            if (!snap.activeBattle) {
              setIsSpectating(false);
            }
            break;
          }

          case 'lobby:player_moved': {
            const mv = msg.data as {
              id: string;
              x: number;
              y: number;
              facing: 'up' | 'down' | 'left' | 'right';
            };
            setSnapshot((prev) => ({
              ...prev,
              players: prev.players.map((p) =>
                p.id === mv.id ? { ...p, x: mv.x, y: mv.y, facing: mv.facing } : p
              ),
            }));
            break;
          }

          case 'lobby:chat': {
            const chatMsg = msg.data as ChatMessage;
            setSnapshot((prev) => {
              if (prev.chat.some((c) => c.id === chatMsg.id)) return prev;
              return { ...prev, chat: [...prev.chat.slice(-49), chatMsg] };
            });
            break;
          }

          case 'lobby:bubble': {
            const b = msg.data as { id: string; text: string; until: number };
            setSnapshot((prev) => ({
              ...prev,
              players: prev.players.map((p) =>
                p.id === b.id ? { ...p, bubbleText: b.text, bubbleUntil: b.until } : p
              ),
            }));
            break;
          }

          case 'battle:start':
          case 'battle:state': {
            const bState = msg.data as NetBattleState;
            setActiveBattle(bState);
            setSnapshot((prev) => ({ ...prev, activeBattle: bState }));
            break;
          }

          case 'battle:attack': {
            const atk = msg.data as NetBattleAttackEvent;
            setLastAttackEvent(atk);
            setAttackEventSeq((n) => n + 1);
            break;
          }

          case 'battle:ended': {
            setActiveBattle(null);
            setIsSpectating(false);
            setSnapshot((prev) => ({ ...prev, activeBattle: null }));
            if (tokenRef.current) {
              refreshProfile(tokenRef.current);
            }
            break;
          }
        }
      };

      ws.onclose = () => {
        if (!cancelled && tokenRef.current) {
          reconnectTimerRef.current = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [token, refreshProfile]);

  const handleAuthenticated = (newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
    soundEngine.setMusicTrack('select');
  };

  const handleLogout = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    soundEngine.setMusicTrack('none');
    setToken(null);
    setUser(null);
    setSnapshot(EMPTY_SNAPSHOT);
    setActiveBattle(null);
    setIsSpectating(false);
    setAppMode(null);
  };

  const handleToggleAudio = () => {
    soundEngine.unlock();
    setAudioEnabled((prev) => !prev);
  };

  if (appMode === null) {
    return <ModeSelect onPick={setAppMode} />;
  }

  if (appMode === 'solo') {
    return <LocalGame onSwitchToNet={() => setAppMode('net')} />;
  }

  if (!token || !user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const isFighterInBattle = Boolean(
    activeBattle && (activeBattle.p1.userId === user.id || activeBattle.p2.userId === user.id)
  );

  if (activeBattle && (isFighterInBattle || isSpectating)) {
    return (
      <MinimalBattleScreen
        me={user}
        battle={activeBattle}
        lastAttackEvent={lastAttackEvent}
        attackEventSeq={attackEventSeq}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onTyping={(text) => sendWs('battle:typing', { text })}
        onExecute={(text, typingDurationMs) =>
          sendWs('battle:execute', { text, typingDurationMs })
        }
        onLeave={() => {
          sendWs('battle:leave');
          if (!isFighterInBattle) {
            setIsSpectating(false);
          }
        }}
      />
    );
  }

  return (
    <>
      <RpgLobby
        me={user}
        snapshot={snapshot}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onMove={(x, y, facing) => sendWs('lobby:move', { x, y, facing })}
        onSendChat={(text) => sendWs('lobby:chat', { text })}
        onSit={(seat) => sendWs('lobby:sit', { seat })}
        onStand={() => sendWs('lobby:stand')}
        onStartBotBattle={() => sendWs('lobby:start_bot')}
        onSpectate={() => {
          if (activeBattle) {
            setIsSpectating(true);
            sendWs('lobby:spectate', { watching: true });
          }
        }}
        onOpenSheet={() => setSheetOpen(true)}
        onLogout={handleLogout}
      />

      <CharacterSheetModal
        open={sheetOpen}
        token={token}
        user={user}
        onUpdated={(updated) => setUser(updated)}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}
