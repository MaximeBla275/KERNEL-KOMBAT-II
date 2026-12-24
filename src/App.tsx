import { Expedition } from './components/Expedition';
import { TrainingScreen } from './components/TrainingScreen';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { t } from './shared/content/i18n';
import { keepPrivateLines } from './client/privateLines';
import { PlayerSheet } from './components/world/PlayerSheet';
import { CharacterSheetModal } from './components/CharacterSheetModal';
import { HomeScreen } from './components/HomeScreen';
import { LocalGame } from './components/LocalGame';
import { MinimalBattleScreen } from './components/MinimalBattleScreen';
import { RpgLobby } from './components/RpgLobby';
import { WorldView } from './components/world/WorldView';
import { soundEngine } from './engine/soundEngine';
import { loadProfile } from './client/profile';
import type { AccountSettings } from './shared/accountSettings';
import { loadGameSettings, saveGameSettings } from './client/settingsStorage';
import { SettingsModal } from './components/SettingsModal';
import type { GameSettings } from './types/game';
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

// home = accueil 4 entrées · solo = solo rapide (invité, sans profil) · auth = connexion/inscription
// puis net (lobby/duel v1, ?mode=net) ou world (salon v2, ?mode=world, défaut après connexion)
type Screen = 'home' | 'expedition' | 'training' | 'solo' | 'auth-world' | 'auth-net' | 'net' | 'world';

// Session persistée : si un compte existe déjà, on reconnaît le joueur au rechargement
// (token stocké en localStorage, jamais le mot de passe ; validé via /api/auth/me).
const SESSION_KEY = 'kk2.session.v1';

export function loadSession(storage: Pick<Storage, 'getItem'>): string | null {
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: unknown };
    return typeof parsed.token === 'string' && parsed.token.length > 10 ? parsed.token : null;
  } catch {
    return null;
  }
}

export function saveSession(storage: Pick<Storage, 'setItem' | 'removeItem'>, token: string): void {
  try {
    storage.setItem(SESSION_KEY, JSON.stringify({ token, savedAt: Date.now() }));
  } catch { /* stockage indisponible : on reste en mémoire */ }
}

export function clearSession(storage: Pick<Storage, 'removeItem'>): void {
  try {
    storage.removeItem(SESSION_KEY);
  } catch { /* idem */ }
}

export default function App() {
  // Le token est tenu en mémoire React ; une copie en localStorage permet la reconnaissance
  // automatique à la prochaine visite (validée par /api/auth/me, supprimée si invalide).
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [snapshot, setSnapshot] = useState<LobbySnapshot>(EMPTY_SNAPSHOT);
  const [activeBattle, setActiveBattle] = useState<NetBattleState | null>(null);
  const [isSpectating, setIsSpectating] = useState(false);

  const [lastAttackEvent, setLastAttackEvent] = useState<NetBattleAttackEvent | null>(null);
  const [attackEventSeq, setAttackEventSeq] = useState(0);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Réglages persistés (dont volumes musique/SFX) — partagés avec le solo (même clé kk2.settings.v1).
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const [settingsNotice, setSettingsNotice] = useState('');
  const accountSaveQueue = useRef<Promise<void>>(Promise.resolve());
  const accountAudio = useRef(true);
  // ?mute=1 dans l'URL coupe le son au démarrage (pratique en local / accessibilité).
  const [audioEnabled, setAudioEnabled] = useState(
    () => !new URLSearchParams(window.location.search).has('mute')
  );

  // ?mode=solo -> solo direct · ?mode=net -> lobby v1 · ?mode=world -> salon v2 · sinon accueil
  const [screen, setScreen] = useState<Screen>(() => {
    const m = new URLSearchParams(window.location.search).get('mode');
    if (m === 'solo') return 'solo';
    if (m === 'net') return 'auth-net';
    if (m === 'world') return 'auth-world';
    return 'home';
  });
  const [profile] = useState(() => loadProfile(window.localStorage));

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

  // Persiste les réglages et configure le moteur audio (bouton muet global + sliders de volume)
  useEffect(() => {
    saveGameSettings(settings);
    soundEngine.configure({
      musicEnabled: audioEnabled && settings.musicEnabled,
      sfxEnabled: audioEnabled && settings.sfxEnabled,
      musicVolume: settings.musicVolume,
      sfxVolume: settings.sfxVolume,
      musicVariant: settings.musicVariant ?? 'alternate',
    });
  }, [audioEnabled, settings]);

  // Piste par écran : MP3 du 16/12 (voir MP3_TRACKS dans soundEngine)
  useEffect(() => {
    if (screen !== 'world' && screen !== 'expedition') soundEngine.setMusicTrack('select');
  }, [screen]);

  // Connect & auto-reconnect WebSocket v1 (lobby/duel) once authenticated
  useEffect(() => {
    if (!token || (screen !== 'net' && screen !== 'auth-net')) {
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
            clearSession(window.localStorage);
            setScreen('auth-net');
            setToken(null);
            setUser(null);
            setActiveBattle(null);
            setIsSpectating(false);
            break;
          }

          case 'lobby:snapshot': {
            const snap = msg.data as LobbySnapshot;
            setSnapshot((prev) => ({ ...snap, chat: keepPrivateLines(prev.chat, snap.chat) }));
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

      ws.onclose = (event) => {
        if (event.code === 4004 || event.code === 4005) {
          // Banni ou expulsé : pas de retour automatique, le motif reste lisible dans le chat.
          setActiveBattle(null);
          const text = t(event.code === 4004 ? 'mod.close_banned' : 'mod.close_kicked');
          setSnapshot((prev) => ({
            ...prev, activeBattle: null,
            chat: [...prev.chat, { id: `mod-close-${Date.now()}`, userId: 'system', username: 'ARÈNE', color: '#facc15', text, timestamp: Date.now(), isSystem: true }],
          }));
          return;
        }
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
  }, [token, refreshProfile, screen]);

  function persistAccountSettings(authToken: string, prefs: AccountSettings) {
    // Une file séquentielle empêche deux changements rapides de se réordonner côté serveur.
    accountSaveQueue.current = accountSaveQueue.current.catch(() => {}).then(async () => {
      if (tokenRef.current !== authToken) return;
      try {
        const res = await fetch('/api/account/settings', { method: 'PUT', headers: {
          Authorization: `Bearer ${authToken}`, 'Content-Type': 'application/json',
        }, body: JSON.stringify(prefs) });
        if (!res.ok) throw new Error();
        if (tokenRef.current === authToken) setSettingsNotice('');
      } catch {
        if (tokenRef.current === authToken) setSettingsNotice('Réglages locaux conservés, mais sauvegarde du compte indisponible. Réessaie.');
      }
    });
  }

  function restoreAccountSettings(profile: UserProfile) {
    if (!profile.accountSettings) return;
    accountAudio.current = profile.accountSettings.audioEnabled;
    setSettings(profile.accountSettings.settings);
    setAudioEnabled(profile.accountSettings.audioEnabled && !new URLSearchParams(window.location.search).has('mute'));
  }

  function handleSettingsChange(value: GameSettings) {
    setSettings(value);
    if (tokenRef.current) persistAccountSettings(tokenRef.current, { settings: value, audioEnabled: accountAudio.current });
  }

  const handleAuthenticated = (newToken: string, newUser: UserProfile) => {
    tokenRef.current = newToken;
    setToken(newToken);
    setUser(newUser);
    restoreAccountSettings(newUser);
    if (!newUser.accountSettings) persistAccountSettings(newToken, { settings, audioEnabled: accountAudio.current });
    saveSession(window.localStorage, newToken);
    soundEngine.setMusicTrack('select');
    // après connexion -> salon v2 (world) par défaut ; ?mode=net avait demandé le lobby v1
    setScreen((s) => (s === 'auth-net' ? 'net' : 'world'));
  };

  /** Mot de passe changé : le serveur a révoqué l'ancien jeton et en donne un nouveau. */
  const handleTokenRenewed = (newToken: string, previous: string) => {
    if (tokenRef.current !== previous) return; // déconnecté pendant la requête : ne pas rouvrir la session
    tokenRef.current = newToken;
    setToken(newToken);
    saveSession(window.localStorage, newToken);
  };

  // Reconnaissance auto : session enregistrée -> /api/auth/me -> entrée directe au salon
  const [sessionChecked, setSessionChecked] = useState(false);
  useEffect(() => {
    const saved = loadSession(window.localStorage);
    if (!saved) {
      setSessionChecked(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${saved}` } });
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            tokenRef.current = saved;
            setToken(saved);
            setUser(data.user);
            restoreAccountSettings(data.user);
            // retour direct au salon, sauf si l'URL demande un autre mode
            const m = new URLSearchParams(window.location.search).get('mode');
            setScreen(m === 'net' ? 'net' : m === 'solo' ? 'solo' : 'world');
          } else {
            clearSession(window.localStorage);
          }
        } else if (res.status === 401 || res.status === 403) {
          clearSession(window.localStorage); // seulement un refus explicite, pas une panne 5xx
        }
      } catch {
        // serveur injoignable : on garde la session pour plus tard, écran d'accueil
      } finally {
        if (!cancelled) setSessionChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogout = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    soundEngine.setMusicTrack('none');
    clearSession(window.localStorage);
    tokenRef.current = null;
    setSettingsNotice('');
    setToken(null);
    setUser(null);
    setSnapshot(EMPTY_SNAPSHOT);
    setActiveBattle(null);
    setIsSpectating(false);
    setScreen('home');
  };

  const handleToggleAudio = () => {
    soundEngine.unlock();
    const next = !audioEnabled;
    setAudioEnabled(next);
    accountAudio.current = next;
    if (tokenRef.current) persistAccountSettings(tokenRef.current, { settings, audioEnabled: next });
  };

  if (screen === 'home') {
    return (
      <>
        <HomeScreen
          profile={profile}
          onPlaySolo={() => setScreen('solo')}
          onTraining={() => setScreen('training')}
          onAccount={() => setScreen('auth-world')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        <SettingsModal
          open={settingsOpen}
          settings={settings}
          onChange={handleSettingsChange}
          onClose={() => setSettingsOpen(false)}
        />
      </>
    );
  }

  if (screen === 'expedition' && token && user) {
    return <Expedition token={token} user={user} onExit={() => setScreen('world')}
      onSessionLost={() => { handleLogout(); setScreen('auth-world'); }} />;
  }

  if (screen === 'training') {
    return <TrainingScreen onClose={() => setScreen('home')} />;
  }

  if (screen === 'solo') {
    return <LocalGame profile={profile} onExitToHome={() => setScreen('home')} />;
  }



  if (screen === 'auth-world' || screen === 'auth-net') {
    if (!token || !user) {
      return <AuthScreen initialMode="login" onAuthenticated={handleAuthenticated} onBack={() => setScreen('home')} />;
    }
  }

  // Salon v2 : monde multi-salles + chat (?mode=world, défaut après connexion)
  if (screen === 'world' && token && user) {
    return (
      <>
        <WorldView
          token={token}
          user={user}
          onLogout={handleLogout}
          sheetOpen={sheetOpen}
          onOpenAdventure={() => setScreen('expedition')}
          onOpenSheet={() => setSheetOpen(true)}
          settings={settings}
          onSettings={handleSettingsChange}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
        />
        {settingsNotice && <p role="alert" className="fixed bottom-2 right-2 z-50 max-w-sm rounded border border-amber-500 bg-slate-950 p-2 text-sm text-amber-200">{settingsNotice} <button type="button" className="underline" onClick={() => token && persistAccountSettings(token, { settings, audioEnabled: accountAudio.current })}>Réessayer</button></p>}
        {sheetOpen && <PlayerSheet
          token={token}
          user={user}
          onUpdated={setUser}
          onToken={handleTokenRenewed}
          onDeleted={() => { setSheetOpen(false); handleLogout(); }}
          onClose={() => setSheetOpen(false)}
        />}
      </>
    );
  }

  // Lobby/duel v1 (?mode=net) — conservé tant que la table double v2 n'a pas passé la recette
  if (screen === 'net' && token && user) {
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

  return null;
}
