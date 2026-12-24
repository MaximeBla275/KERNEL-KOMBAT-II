// Vue du monde v2 (E2/E3-lite) : canvas 2D, carte .tmj du serveur, avatars issus des
// planches découpées (spritesManifest), mouvements clavier -> room:move (15 Hz),
// portes -> room:door, autres joueurs interpolés depuis room:delta.
import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  WorldSocket,
  worldWsUrl,
  worldCloseMessage,
  type WorldPlayerMsg,
  type BattleStateMsg,
  type BattleEventMsg,
  type BattleEndMsg,
} from '../../client/net/socket.ts';
import { loadSpriteSheet, drawSpriteFrame, type SpriteCrop } from '../../engine/spriteManifestLoader.ts';
import { drawCafeFloor, drawCafeContactShadow } from './rootCafeArt';
import { soundEngine } from '../../engine/soundEngine.ts';
import { roomMusic } from '../../shared/world/roomMusic.ts';
import { parseTmj, parseTsj, tileSrcRect, clientWalkable, clientCollision, type ClientMap } from '../../shared/world/tmj.ts';
import { worldAvatarFrame } from '../../shared/spritesManifest.ts';
import { playerAvatarSheet } from '../../shared/playerAvatars.ts';
import type { UserProfile } from '../../types/multiplayer.ts';
import { TableBattleScreenV2 } from './TableBattleScreenV2.tsx';
import { captureBattleEnd, createForfeit } from './tableBattleV2.ts';
import { t as text } from '../../shared/content/i18n.ts';
import { NpcDialog, type NpcDialogMessage } from './NpcDialog.tsx';
import { FoodPanel } from './FoodPanel';
import { RouteHuntScreen } from './RouteHuntScreen';
import { masterFor } from '../../shared/world/grades';
import { ROUTE_MONSTERS } from '../../shared/world/hunt';
import { CAFE_VENDOR, FOOD, FOOD_ATLAS, foodPoint, foodTile, nearFood, resalePrice, rpgHp, RPG_MAX_HP, type FoodAction, type FoodInventory, type FoodPoint } from '../../shared/world/food';
import { WorldHudActions, WorldTopBar, WorldHudDialog, WorldRoomMap, WorldInventory, WorldDex, WorldSettings, WorldGrades, hudButton, type WorldPanel } from './WorldHud';
import type { GameSettings } from '../../types/game';
import { ChatLines } from '../moderation/ChatLines';
import { ModerationLayer } from '../moderation/ModerationLayer';
import { pickPlayer } from '../moderation/pickPlayer';
import { useModeration, type ChatLine } from '../moderation/useModeration';
import { ChevronUp, Menu, MessageSquare } from 'lucide-react';
import { getPersona } from '../../shared/world/personas/index.ts';
import {
  initialChatPanel,
  toggleChatPanel,
  onIncomingChat,
  onChatRoomChanged,
  type ChatPanelState,
} from '../../shared/world/chatPanel.ts';

// Lot B : borne arcade du hall — chargée à l'ouverture uniquement.
const CommandArcadeGame = lazy(() =>
  import('../arcade/CommandArcadeGame.tsx').then((m) => ({ default: m.CommandArcadeGame }))
);

interface LoadedMap {
  map: ClientMap;
  tsj: { image: string; imagewidth: number; imageheight: number; tilewidth: number; tileheight: number; columns: number };
  img: HTMLImageElement;
  foodPoints: FoodPoint[];
  collision: Uint8Array;
  crops: Map<ClientMap['objects'][number], SpriteCrop>;
}

/** Lot visuels 16/12 : emprises (tuiles, z) des planches de décors, chargées à la volée. */
type EmpriseMap = Map<string, Record<string, { tuiles: [number, number]; z: string }>>;
const empriseCache = new Map<string, Record<string, { tuiles: [number, number]; z: string }>>();
/** PNJ du salon (lot C) : planche monde du fighter associé (Tux/Linus/Clippy). */
const NPC_SHEETS: Record<string, string> = {
  tux: 'tux_mage_world',
  linus: 'linus_world',
  clippy: 'clippy_world',
};

async function loadEmprise(sheet: string): Promise<Record<string, { tuiles: [number, number]; z: string }>> {
  const hit = empriseCache.get(sheet);
  if (hit) return hit;
  const res = await fetch(`/assets/sprites/${sheet}/${sheet}.emprise.json`);
  if (!res.ok) throw new Error(`emprise introuvable: ${sheet}`);
  const raw = (await res.json()) as { items?: Record<string, { tuiles: [number, number]; z: string }> };
  const items = raw.items ?? {};
  empriseCache.set(sheet, items);
  return items;
}

function nearestDuelTable(map: ClientMap, p: { x: number; y: number }) {
  const distance = (o: ClientMap['objects'][number]) => Math.hypot(p.x - o.x - o.width / 2, p.y - o.y - o.height / 2);
  return map.objects.filter(o => o.type === 'table' && (distance(o) <= 110 ||
    map.objects.some(s => s.type === 'seat' && s.properties.tableId === o.properties.tableId && distance(s) <= 48)))
    .sort((a, b) => distance(a) - distance(b))[0];
}

const WALK = 90;
const RUN = 150;
const SEND_HZ = 15;
const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 600;
const NPC_H = 68;
const AVATAR_H = 80;

export function WorldView({ token, user, onLogout, onOpenSheet, onOpenAdventure, sheetOpen = false, settings, onSettings, audioEnabled, onToggleAudio }: {
  token: string; user: UserProfile; onLogout: () => void; onOpenSheet?: () => void; onOpenAdventure?: () => void;
  sheetOpen?: boolean; settings: GameSettings; onSettings: (value: GameSettings) => void; audioEnabled: boolean; onToggleAudio: () => void;
}) {
  const [panel, setPanel] = useState<WorldPanel | null>(null);
  const [huntPoint, setHuntPoint] = useState<string | null>(null);
  const [food, setFood] = useState<FoodInventory>();
  const foodRef = useRef(food);
  foodRef.current = food;
  const [near, setNear] = useState<FoodPoint | null>(null);
  const nearRef = useRef<FoodPoint | null>(null);
  const [foodNotice, setFoodNotice] = useState('');
  const [foodPending, setFoodPending] = useState(false);
  const foodPendingRef = useRef(false);
  const foodImageRef = useRef<HTMLImageElement | null>(null);
  const shopPoint = useRef<string | null>(null);
  const foodActionRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    const img = new Image();
    img.src = FOOD_ATLAS;
    foodImageRef.current = img;
    void fetch('/api/food', { headers: { Authorization: 'Bearer ' + token }, signal: controller.signal })
      .then(async r => {
        if (!r.ok) throw new Error();
        setFood(await r.json() as FoodInventory);
      }).catch(() => {
        if (!controller.signal.aborted) setFoodNotice('Inventaire indisponible. Recharge la page pour réessayer.');
      });
    return () => controller.abort();
  }, [token]);
  async function sendFood(action: FoodAction) {
    if (foodPendingRef.current) return;
    foodPendingRef.current = true;
    setFoodPending(true);
    setFoodNotice('');
    try {
      const r = await fetch('/api/food', { method: 'POST', headers: {
        Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
      }, body: JSON.stringify(action) });
      const result = await r.json();
      if (!r.ok) { setFoodNotice(result.error ?? 'Action impossible.'); return; }
      setFood(result as FoodInventory);
      setFoodNotice(action.kind === 'ramasser' ? 'Objet ramassé et ajouté à ton inventaire.'
        : action.kind === 'vendre' ? `${FOOD[action.item].name} vendu : +${resalePrice(action.item)} crédits.`
        : action.kind === 'consommer' ? `${FOOD[action.item].name} consommé · ${rpgHp(result as FoodInventory)} / ${RPG_MAX_HP} PV.` : `${FOOD[action.item].name} ajouté à ton sac.`);
    } catch { setFoodNotice('Connexion interrompue. Vérifie ton inventaire avant de réessayer.'); }
    finally { foodPendingRef.current = false; setFoodPending(false); }
  }
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sockRef = useRef<WorldSocket | null>(null);
  const mod = useModeration(sockRef);
  const [roomName, setRoomName] = useState('…');
  const [musicRoom, setMusicRoom] = useState<string | null>(null);
  const [status, setStatus] = useState('connexion…');
  const [online, setOnline] = useState(1);
  const [chat, setChat] = useState<ChatLine[]>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState('');
  // Chat repliable : état ouvert/fermé + non-lus + salle courante (logique pure testée)
  const [chatPanel, setChatPanel] = useState<ChatPanelState>(() => ({ ...initialChatPanel(null), open: false }));
  const chatPanelRef = useRef(chatPanel);
  chatPanelRef.current = chatPanel;
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const log = chatLogRef.current;
    if (chatPanel.open && log) log.scrollTop = log.scrollHeight;
  }, [chatPanel.open, chat, notices, mod.lines]);
  const lastChatRoomRef = useRef<string | null>(null);
  // D5/E5 : parcours table -> arène -> salon
  const [battle, setBattle] = useState<BattleStateMsg | null>(null);
  const [lastEvent, setLastEvent] = useState<BattleEventMsg | null>(null);
  const [eventSeq, setEventSeq] = useState(0);
  const [result, setResult] = useState<BattleEndMsg | null>(null);
  const [myRematch, setMyRematch] = useState(false);
  // D6 : limite de retour du joueur coupé, et état de notre propre connexion
  const [graceUntil, setGraceUntil] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const serverOffsetRef = useRef(0);
  const sitRetriedTableRef = useRef<string | null>(null); // retry DENIED -> autre siège, 1 fois par table
  const battleRef = useRef<BattleStateMsg | null>(null);
  battleRef.current = battle;
  const resultRef = useRef<BattleEndMsg | null>(null);
  resultRef.current = result;

  const [forfeit] = useState(() => createForfeit(() => sockRef.current?.sendBattleForfeit()));
  const mapsRef = useRef<Map<string, LoadedMap>>(new Map());
  const sheetsRef = useRef<Map<string, { manifest: import('../../shared/spritesManifest.ts').SpriteManifest; image: HTMLImageElement }>>(new Map());
  const empriseRef = useRef<EmpriseMap>(empriseCache);
  const selfRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const overlaysOpen = sheetOpen || panel !== null || huntPoint !== null || mod.open;
  const overlaysOpenRef = useRef(overlaysOpen);
  overlaysOpenRef.current = overlaysOpen;
  useEffect(() => { if (overlaysOpen) keysRef.current.clear(); }, [overlaysOpen]);
  const lastDirRef = useRef<'up' | 'down' | 'left' | 'right'>('down');
  const doorCooldownRef = useRef(0);
  // Lot B : borne arcade (une seule borne pilote dans le hall)
  const [arcadeOpen, setArcadeOpen] = useState(false);
  const arcadeOpenRef = useRef(false);
  arcadeOpenRef.current = arcadeOpen;
  const suppressRoomMusic = !!battle || !!huntPoint || !!result || arcadeOpen;
  useEffect(() => {
    if (arcadeOpen) soundEngine.setMusicTrack('pluie');
    else if (musicRoom && !suppressRoomMusic) soundEngine.setMusicTrack(roomMusic(musicRoom));
  }, [arcadeOpen, musicRoom, suppressRoomMusic]);

  // Lot C : dialogue PNJ
  const [npcDialog, setNpcDialog] = useState<{ npcId: string; name: string } | null>(null);
  const npcDialogRef = useRef(false);
  npcDialogRef.current = npcDialog !== null;
  const [npcMessages, setNpcMessages] = useState<NpcDialogMessage[]>([]);
  const [, setTick] = useState(0);
  const versionRef = useRef(0);

  // chargement d'une carte (.tmj + .tsj + image du tileset)
  const loadMap = async (roomId: string): Promise<LoadedMap | null> => {
    const cache = mapsRef.current;
    if (cache.has(roomId)) return cache.get(roomId)!;
    try {
      const res = await fetch(`/assets/maps/${roomId}.tmj`);
      const map = parseTmj(await res.json());
      const tsRef = map.tilesetSources[0];
      if (!tsRef) throw new Error('pas de tileset');
      const tsjRes = await fetch(`/assets/maps/${tsRef.source}`);
      const tsj = parseTsj(await tsjRes.json());
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = `/assets/maps/${tsRef.source.replace(/[^/]+$/, tsj.image)}`;
      });
      const foodPoints = map.objects.flatMap(o => {
        const point = foodPoint(o.type, o.x, o.y, o.properties);
        return point ? [point] : [];
      });
      const crops = new Map<ClientMap['objects'][number], SpriteCrop>();
      for (const o of map.objects) {
        const raw = o.properties.renderCrop;
        if (typeof raw !== 'string' || !/^\d+,\d+,[1-9]\d*,[1-9]\d*$/.test(raw)) continue;
        crops.set(o, raw.split(',').map(Number) as SpriteCrop);
      }
      const loaded = { map, tsj, img, foodPoints, crops, collision: clientCollision(map, tsj.collides) };
      cache.set(roomId, loaded);
      return loaded;
    } catch (e) {
      console.error('loadMap', roomId, e);
      return null;
    }
  };

  useEffect(() => {
    let disposed = false;
    let retryTimer: number | null = null;
    let retryDelay = 1000;
    const openSocket = () => {
      if (disposed) return;
      // un seul socket actif : on remplace l'éventuel précédent (son onClose sera ignoré)
      const prev = sockRef.current;
      sockRef.current = null;
      prev?.close();
      const sock = new WorldSocket(worldWsUrl(), token, {
      onWelcome: (roomId, serverTime, welcomeBattle) => {
        retryDelay = 1000; // reconnexion réussie : le backoff repart à zéro
        setMusicRoom(roomId);
        setRoomName(roomId);
        setStatus('');
        serverOffsetRef.current = serverTime - Date.now();
        setOffline(false);
        setGraceUntil(null); // redonné juste après si l'adversaire est encore attendu
        const resumed = forfeit.resume(welcomeBattle); // abandonné pendant la coupure : forfait renvoyé
        setBattle(resumed); // le serveur décide si un combat existe encore
        if (resumed) { setHuntPoint(null); setPanel(null); }
        loadMap(roomId).then((lm) => { if (lm) setRoomName(lm.map.displayName || roomId); setTick((t) => t + 1); });
      },
      onSnapshot: (roomId, players, chatLog) => {
        setMusicRoom(roomId);
        setRoomName(roomId);
        loadMap(roomId).then((lm) => { if (lm) setRoomName(lm.map.displayName || roomId); });
        // changement de salle : le chat du hall ne doit PAS rester affiché dans le labo
        if (lastChatRoomRef.current !== roomId) {
          lastChatRoomRef.current = roomId;
          setChatPanel((s) => onChatRoomChanged(s, roomId));
          setChat([]);
          setNotices([]);
        }
        const me = players.find((p) => p.id === user.id);
        if (me) selfRef.current = { x: me.x, y: me.y };
        // chatLog est toujours fourni (par salle) : on remplace, jamais d'ajout
        setChat((chatLog ?? []).map((c) => ({ id: c.id, userId: c.userId, username: c.username, displayName: c.displayName, color: c.color, text: c.text, at: c.timestamp })));
        sitRetriedTableRef.current = null; // assise réussie (ou snapshot reçu) : le retry repart à zéro
        loadMap(roomId).then(() => setTick((t) => t + 1));
        setOnline(players.length);
      },
      onChat: (entry) => {
        setChat((prev) => [...prev.slice(-29), { id: entry.id, userId: entry.userId, username: entry.username, displayName: entry.displayName, color: entry.color, text: entry.text, at: entry.timestamp }]);
        setChatPanel((s) => onIncomingChat(s)); // non-lu uniquement si panneau fermé
      },
      onNotice: (text) => {
        setNotices((prev) => [...prev.slice(-3), text]);
        setTick((t) => t + 1);
      },
      onEnter: () => { setOnline(sockRef.current?.players.size ?? 0); versionRef.current++; setTick((t) => t + 1); },
      onLeave: () => { setOnline(sockRef.current?.players.size ?? 0); versionRef.current++; setTick((t) => t + 1); },
      onDelta: () => { versionRef.current++; },
      onCorrect: (x, y) => { selfRef.current = { x, y }; },
      onError: (code, msg) => {
        setStatus(`${code}: ${msg}`);
        // D5 : table:sit refusé (siège pris) -> retente l'autre côté, une seule fois par table
        const s = sockRef.current;
        const ls = s?.lastSit ?? null;
        if (code === 'DENIED' && s && ls && sitRetriedTableRef.current !== ls.tableId) {
          sitRetriedTableRef.current = ls.tableId;
          const other: 1 | 2 = ls.side === 1 ? 2 : 1;
          s.lastSit = null;
          s.sendSit(ls.tableId, other);
        }
      },
      onClose: (code) => {
        if (disposed) return;
        if (sockRef.current !== sock) return; // socket fantôme remplacé : on ignore
        setOffline(true);
        const terminal = worldCloseMessage(code);
        if (terminal) {
          sockRef.current = null;
          keysRef.current.clear();
          nearRef.current = null;
          setNear(null);
          setOnline(0);
          setPanel(null);
          mod.setView(null); // le motif est dans un bandeau, sous une fenêtre ouverte
          setHuntPoint(null);
          setBattle(null);
          setResult(null);
          setStatus(terminal);
          return;
        }
        // Reconnexion auto avec backoff (redémarrage serveur, coupure réseau, Deploy) :
        // au welcome suivant, le serveur renvoie snapshot complet -> le monde se repeuple.
        setStatus('déconnecté — reconnexion…');
        if (retryTimer !== null) return; // un retry est déjà programmé
        retryTimer = window.setTimeout(() => {
          retryTimer = null;
          // en plein duel, on n'a que 10 s pour revenir : on réessaie chaque seconde
          retryDelay = battleRef.current ? 1000 : Math.min(retryDelay * 2, 10000);
          openSocket();
        }, retryDelay);
      },
      // D5/E5 : tables + combat v2
      onTableUpdate: () => { versionRef.current++; setTick((t) => t + 1); },
      onBattleStart: (b) => { setHuntPoint(null); setPanel(null); setResult(null); setMyRematch(false); setBattle(b); },
      onBattleState: (b) => { if (!forfeit.isLeft(b)) setBattle(b); },
      onBattleEvent: (e) => { if (e.k === 'disconnect') setGraceUntil(e.graceUntil); setLastEvent(e); setEventSeq((n) => n + 1); },
      // D5 finitions : on capture noms des 2 joueurs + id de table AVANT de vider le combat
      onBattleEnd: (d) => { setResult(captureBattleEnd(d, forfeit.end() ?? battleRef.current)); setBattle(null); },
      onNpcSay: (npcId, text, generated) => {
        // Lot C : réponse du PNJ -> append dans le dialogue ouvert (nom en-tête)
        setNpcMessages((prev) => [...prev, { from: npcId.charAt(0).toUpperCase() + npcId.slice(1), text, generated }]);
      },
      onModState: mod.onState,
      onModNotice: (notice) => mod.onNotice(notice, Date.now() + serverOffsetRef.current),
    });
      sockRef.current = sock;
      sock.connect();
    };
    openSocket();
    // hook de debug/recette : JAMAIS le socket (il contient le jeton) — uniquement des données publiques
    const dbg = {
      get roomId() { return sockRef.current?.roomId ?? 'hall'; },
      get players() { return sockRef.current?.players ?? new Map(); },
      get tables() { return sockRef.current?.tables ?? new Map(); },
      get meId() { return user.id; },
      get battle() { return battleRef.current; },
      get result() { return resultRef.current; },
    };
    (window as unknown as { __kk2world?: typeof dbg }).__kk2world = dbg;

    let openingInteractionHeld = false;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && openingInteractionHeld && e.repeat) { e.preventDefault(); return; }
      if (overlaysOpenRef.current || battleRef.current) return;
      const ae = document.activeElement as HTMLElement | null;
      const typing = !!ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA');
      const control = ae?.closest('button, a[href], select, [contenteditable=true]');
      if (control && (e.code === 'Enter' || e.code === 'Space')) return;
      // Échap pendant la saisie chat : on rend le focus (et donc les contrôles), sans rien envoyer
      if (e.code === 'Escape' && typing) {
        ae.blur();
        keysRef.current.clear();
        return;
      }
      // Lot B/C : borne arcade ou dialogue PNJ ouvert -> aucun déplacement, aucun chat, aucune table
      if (arcadeOpenRef.current || npcDialogRef.current) return;
      if (typing) return; // saisie chat : aucun déplacement
      if (e.code === 'Escape' && chatPanelRef.current.open) {
        e.preventDefault();
        setChatPanel(s => ({ ...s, open: false }));
        menuButtonRef.current?.focus({ preventScroll: true });
        return;
      }
      // Entrée hors saisie : rouvre le chat si besoin et donne le focus à la saisie
      if (e.code === 'Enter' && !battleRef.current) {
        e.preventDefault();
        if (!chatPanelRef.current.open) setChatPanel((s) => (s.open ? s : { ...s, open: true, unread: 0 }));
        setTimeout(() => chatInputRef.current?.focus(), 0);
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      keysRef.current.add(e.code);
      // E près d'une table : s'asseoir / se lever (siège arbitré par le serveur)
      if (e.code === 'KeyE') {
        e.preventDefault();
        keysRef.current.delete(e.code);
        if (e.repeat) return;
        openingInteractionHeld = true;
        const sockNow = sockRef.current;
        if (!sockNow || battleRef.current) return;
        const loaded = mapsRef.current.get(sockNow.roomId);
        const me = sockNow.players.get(user.id);
        if (loaded && me) {
          if (me.seat) {
            sockNow.sendStand();
          } else {
            const t = nearestDuelTable(loaded.map, me);
            if (t) {
              // siège libre côté serveur (occupation lue dans les joueurs assis du snapshot)
              const tableId = String(t.properties.tableId);
              const side1Taken = [...sockNow.players.values()].some(
                (pl) => pl.seat && String(pl.seat.tableId) === tableId && pl.seat.side === 1
              );
              const side = side1Taken ? 2 : 1;
              sockNow.sendSit(tableId, side);
            } else {
              // Lot B : E près de la borne arcade -> ouvrir Command Arcade
              const cab = loaded.map.objects.find((o) => {
                if (o.type !== 'arcade') return false;
                const cx = o.x + o.width / 2, cy = o.y + o.height / 2;
                return Math.hypot(me.x - cx, me.y - cy) < 96;
              });
              if (cab) {
                keysRef.current.clear(); // on ne bouge pas sous l'overlay
                arcadeOpenRef.current = true;
                setArcadeOpen(true);
                return;
              }
              // Lot C : E près d'un PNJ -> dialogue
              const npc = loaded.map.objects.find((o) => {
                if (o.type !== 'npc') return false;
                const npcId = String(o.properties.npcId ?? '');
                if (!['tux', 'linus', 'clippy'].includes(npcId)) return false;
                return Math.hypot(me.x - o.x, me.y - o.y) < 90;
              });
              if (npc) {
                const npcId = String(npc.properties.npcId);
                keysRef.current.clear();
                npcDialogRef.current = true;
                setNpcMessages([]);
                setNpcDialog({ npcId, name: npcId.charAt(0).toUpperCase() + npcId.slice(1) });
              }
            }
          }
        }
      }
    };
    const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      if (e.code === 'KeyE') openingInteractionHeld = false;
      // plus aucune touche de mouvement : on envoie la position courante -> anim "idle" côté serveur
      if (MOVE_KEYS.includes(e.code) && !MOVE_KEYS.some((k) => keysRef.current.has(k))) {
        const sock = sockRef.current;
        if (sock) sock.sendMove(Math.round(selfRef.current.x), Math.round(selfRef.current.y), lastDirRef.current, false);
      }
    };
    // si la fenêtre perd le focus, on ne reçoit plus les keyup : stoppe tout mouvement
    const onBlur = () => { keysRef.current.clear(); openingInteractionHeld = false; };
    const onVis = () => { if (document.hidden) keysRef.current.clear(); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);

    let raf = 0;
    let last = performance.now();
    let lastSend = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      // --- mouvement local (prédiction) + envoi 15 Hz ---
      const keys = keysRef.current;
      const meNow = sockRef.current?.players.get(user.id);
      const seatedNow = !!meNow?.seat; // assis : le serveur ignore les déplacements
      const currentRoomId = sockRef.current?.roomId;
      const currentLoaded = currentRoomId ? mapsRef.current.get(currentRoomId) : undefined;
      const currentMap = currentLoaded?.map;
      let dx = 0, dy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
      if (currentMap && currentLoaded && meNow && !seatedNow && !overlaysOpenRef.current && !npcDialogRef.current && !arcadeOpenRef.current && (dx !== 0 || dy !== 0)) {
        const len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        lastDirRef.current = dir;
        const speed = run ? RUN : WALK;
        const pos = selfRef.current;
        const nx = pos.x + dx * speed * dt, ny = pos.y + dy * speed * dt;
        if (clientWalkable(currentMap, currentLoaded.collision, nx, pos.y)) pos.x = nx;
        if (clientWalkable(currentMap, currentLoaded.collision, pos.x, ny)) pos.y = ny;
        if (now - lastSend > 1000 / SEND_HZ) {
          lastSend = now;
          sockRef.current?.sendMove(Math.round(selfRef.current.x), Math.round(selfRef.current.y), dir, run);
        }
      }

      // Le serveur valide la porte avec sa dernière position, reçue dans le delta.
      const sockNow = sockRef.current;
      if (sockNow && meNow && !seatedNow && !overlaysOpenRef.current && now - doorCooldownRef.current > 800) {
        const map = mapsRef.current.get(sockNow.roomId)?.map;
        const door = map?.objects.find((object) => object.type === 'door'
          && meNow.x >= object.x - 6 && meNow.x <= object.x + object.width + 6
          && meNow.y >= object.y - 6 && meNow.y <= object.y + object.height + 6);
        if (door) {
          doorCooldownRef.current = now;
          sockNow.sendDoor(String(door.properties.doorId ?? ''));
        }
      }

      // --- rendu ---
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx || !sockNow) return;
      const loaded = mapsRef.current.get(sockNow.roomId);
      if (!loaded) return;
      const { map, tsj, img, foodPoints, crops } = loaded;
      const cafe = map.roomId === 'central_hall';
      const playerHeight = AVATAR_H;
      const npcHeight = NPC_H;
      const inventory = foodRef.current;
      const visiblePoints = foodPoints.filter(p => p.kind !== 'ramassage' || !inventory?.claimed.includes(p.id));
      const nearest = meNow && !seatedNow && inventory
        ? visiblePoints.filter(p => nearFood(meNow, p))
          .sort((a, b) => Math.hypot(meNow.x-a.x, meNow.y-a.y)-Math.hypot(meNow.x-b.x, meNow.y-b.y))[0] ?? null
        : null;
      if (nearRef.current?.id !== nearest?.id) {
        nearRef.current = nearest;
        setNear(nearest);
      }
      const CW = VIEW_WIDTH, CH = VIEW_HEIGHT;
      const camX = Math.max(0, Math.min(map.width * map.tileW - CW, selfRef.current.x - CW / 2));
      const camY = Math.max(0, Math.min(map.height * map.tileH - CH, selfRef.current.y - CH / 2));

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0b0e17';
      ctx.fillRect(0, 0, CW, CH);
      ctx.save();
      ctx.translate(-Math.round(camX), -Math.round(camY));

      // La carte extérieure est plus grande que le canvas.
      const firstCol = Math.floor(Math.round(camX) / map.tileW);
      const firstRow = Math.floor(Math.round(camY) / map.tileH);
      const lastCol = Math.ceil((Math.round(camX) + CW) / map.tileW);
      const lastRow = Math.ceil((Math.round(camY) + CH) / map.tileH);
      for (const layer of map.layers) {
        if (layer.name === 'collision' || layer.name === 'architecture') continue;
        for (let row = firstRow; row < Math.min(lastRow, layer.height); row++) {
          for (let col = firstCol; col < Math.min(lastCol, layer.width); col++) {
            const gid = layer.data[row * layer.width + col];
            if (gid === 0) continue;
            const r = tileSrcRect(tsj, map.tilesetSources[0].firstgid, gid);
            if (!r) continue;
            ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh,
              col * map.tileW, row * map.tileH, map.tileW, map.tileH);
          }
        }
      }

      if (cafe) drawCafeFloor(ctx, map);

      // Panneaux de circulation au sol : derrière les acteurs, sans bloquer la marche.
      for (const o of map.objects) {
        if (o.type !== 'sign' || o.properties.wayfinding !== true) continue;
        ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
        const label = String(o.properties.text ?? '');
        const width = Math.min(o.width, ctx.measureText(label).width + 20);
        const x = o.x + o.width / 2;
        ctx.fillStyle = '#111c27'; ctx.fillRect(x - width / 2, o.y, width, o.height);
        ctx.strokeStyle = '#9b825d'; ctx.strokeRect(x - width / 2 + .5, o.y + .5, width - 1, o.height - 1);
        ctx.fillStyle = '#efc887'; ctx.fillText(label, x, o.y + 16);
      }

      // Une cellule de mur par emprise : les pieds du joueur et la base du mur
      // partagent le même tri en profondeur, y compris les cloisons verticales.
      const architecture = map.layers.find(l => l.name === 'architecture');
      const wallCells: { x: number; y: number; gid: number }[] = [];
      if (architecture) {
        for (let row = Math.max(0, firstRow - 1); row < Math.min(lastRow + 1, architecture.height); row++) {
          for (let col = Math.max(0, firstCol - 1); col < Math.min(lastCol + 1, architecture.width); col++) {
            const gid = architecture.data[row * architecture.width + col];
            if (gid) wallCells.push({ x: col * map.tileW, y: (row + 1) * map.tileH, gid });
          }
        }
      }
      const drawWall = (cell: { x: number; y: number; gid: number }) => {
        const r = tileSrcRect(tsj, map.tilesetSources[0].firstgid, cell.gid);
        const cap = tileSrcRect(tsj, map.tilesetSources[0].firstgid, 246);
        if (!r || !cap) return;
        const x = cell.x, y = cell.y - map.tileH, width = map.tileW;
        // Face pierre et couronnement issus du tileset central_building.
        ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, x, y - 6, width, map.tileH + 6);
        ctx.drawImage(img, cap.sx, cap.sy + 8, cap.sw, 11, x, y - 15, width, 11);
        ctx.fillStyle = 'rgba(0,0,0,.24)'; ctx.fillRect(x, cell.y - 3, width, 3);
      };

      const foodSprite = foodImageRef.current;
      if (foodSprite?.complete && foodSprite.naturalWidth) {
        for (const point of visiblePoints) {
          if (point.kind !== 'ramassage') continue;
          const [sx, sy] = foodTile(point.item);
          ctx.fillStyle = '#0b1325';
          ctx.beginPath();
          ctx.ellipse(point.x, point.y, 13, 5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.drawImage(foodSprite, sx * 64, sy * 64, 64, 64, point.x - 16, point.y - 30, 32, 32);
        }
      }

      // Avatars de salon : une planche par joueur (catalogue playerAvatars), repli chibi
      const PLAYER_SHEET = 'avatar_chibi';
      // pré-chargement des planches du salon (avatars joueurs + décors + borne)
      // + toutes les planches référencées par les objets 'decor' de la carte courante
      const decorSheets = new Set(
        map.objects.filter((o) => o.type === 'decor').map((o) => String(o.properties.sheet ?? '')).filter(Boolean),
      );
      const playerSheets = [...new Set([...sockNow.players.values()].map((player) => playerAvatarSheet(player.playerAvatar)))];
      const vendors = visiblePoints.filter(p => p.kind === 'comptoir');
      const vendorSheets = vendors.length ? [CAFE_VENDOR.sheet] : [];
      const monsters = visiblePoints.filter(p => p.kind === 'monstre');
      const monsterSheets = monsters.map(point => ROUTE_MONSTERS[point.monster].sheet);
      for (const sn of [PLAYER_SHEET, ...playerSheets, ...vendorSheets, ...monsterSheets, 'mobilier_salon', 'objets_arcade', 'machines_salon', 'borne_arcade', ...Object.values(NPC_SHEETS), ...decorSheets]) {
        if (!sheetsRef.current.has(sn)) {
          loadSpriteSheet(sn).then((sh) => { sheetsRef.current.set(sn, sh); setTick((t) => t + 1); }).catch(() => {});
        }
      }

      // Décors Tiled. Les bornes interactives sont dessinées une seule fois dans le tri d’acteurs.
      const emprises = empriseRef.current;
      const decorList: { y: number; depth: number; sheet: string; tag: string; x: number; o: (typeof map.objects)[number] }[] = [];
      const solList: typeof decorList = [];
      for (const o of map.objects) {
        if (o.type !== 'decor') continue;
        const sheet = String(o.properties.sheet ?? '');
        const tag = String(o.properties.tag ?? '');
        if (!sheet || !tag) continue;
        if (!emprises.has(sheet)) {
          loadEmprise(sheet)
            .then((e) => { emprises.set(sheet, e); setTick((t) => t + 1); })
            .catch(() => { emprises.set(sheet, {}); });
        }
        const z = o.properties.renderLayer ?? emprises.get(sheet)?.[tag]?.z ?? 'y-sort';
        const item = { y: o.y, depth: Number(o.properties.renderSortY) || o.y, sheet, tag, x: o.x, o };
        (z === 'sol' ? solList : decorList).push(item);
      }
      const drawDecor = (d: (typeof decorList)[number]) => {
        const sheet = sheetsRef.current.get(d.sheet);
        if (!sheet) return;
        const t = sheet.manifest.tags[d.tag];
        if (!t) return;
        const tw = (emprises.get(d.sheet)?.[d.tag]?.tuiles?.[0] ?? 1) * 32;
        const dw = Number(d.o.properties.renderWidth) || tw;
        const crop = crops.get(d.o);
        const dh = crop ? crop[3] * (dw / crop[2]) : sheet.manifest.frameH * (dw / sheet.manifest.frameW);
        drawSpriteFrame(ctx, sheet, t.from, Math.round(d.x - dw / 2), Math.round(d.y - dh), Math.round(dw), Math.round(dh), crop);
      };
      // objets au sol d'abord (tapis, pouf), puis y-sort mélangé joueurs + décors
      for (const d of solList.sort((a, b) => a.y - b.y)) drawDecor(d);

      // Poser les ombres sur le sol après les tapis, avant les acteurs triés.
      if (cafe) for (const d of decorList) {
        const footprint = d.o.properties.solidWidth;
        if (typeof footprint === 'number' && footprint > 0) drawCafeContactShadow(ctx, d.x, d.y, footprint);
      }
      const seatOf = (p: (typeof sockNow.players extends Map<string, infer P> ? P : never)) =>
        p.seat
          ? loaded.map.objects.find(
              (o) => o.type === 'seat' && String(o.properties.tableId) === String(p.seat!.tableId) && Number(o.properties.side) === p.seat!.side
            )
          : null;

      // Lot C : PNJ adressables (Tux/Linus/Clippy) — planche monde du fighter, nom affiché
      const npcList: { y: number; o: (typeof map.objects)[number]; persona: NonNullable<ReturnType<typeof getPersona>> }[] = [];
      for (const o of map.objects) {
        if (o.type !== 'npc') continue;
        const npcId = String(o.properties.npcId ?? '');
        if (npcId === 'guide') continue;
        const persona = getPersona(npcId);
        if (!persona) continue;
        npcList.push({ y: o.y, o, persona });
      }

      const players = [...sockNow.players.values()];
      const actors = [
        ...wallCells.map((cell) => ({ y: cell.y, kind: 'wall' as const, cell })),
        ...decorList.map((d) => ({ y: d.depth, kind: 'decor' as const, d })),
        ...map.objects.filter(o => o.type === 'arcade')
          .map(o => ({ y: o.y + o.height, kind: 'arcade' as const, o })),
        ...(cafe ? map.objects.filter(o => o.type === 'seat').map(o => ({ y: o.y, kind: 'chair' as const, o })) : []),
        ...npcList.map((n) => ({ y: n.y, kind: 'npc' as const, n })),
        ...monsters.map((point) => ({ y: point.y, kind: 'monster' as const, point })),
        ...vendors.map((point) => ({ y: point.y - (cafe ? 80 : 96), kind: 'vendor' as const, x: point.x - 20 })),
        ...players.map((p) => {
          const so = seatOf(p);
          return { y: so ? so.y : p.y, kind: 'player' as const, p };
        }),
      ].sort((a, b) => a.y - b.y || (a.kind === 'player' && b.kind === 'player' ? (a.p.id === user.id ? 1 : -1) : 0));

      for (const a of actors) {
        if (a.kind === 'wall') { drawWall(a.cell); continue; }
        if (a.kind === 'decor') { drawDecor(a.d); continue; }
        if (a.kind === 'chair') {
          const sheet = sheetsRef.current.get('mobilier_salon');
          const sprite = sheet?.manifest.tags.chaise_bleue;
          // Ignore la tranche du meuble voisin présente à gauche de la case source.
          if (sheet && sprite) {
            drawCafeContactShadow(ctx, a.o.x, a.o.y, 26);
            drawSpriteFrame(ctx, sheet, sprite.from, a.o.x - 15, a.o.y - 42, 30, 42, [98, 45, 138, 199]);
          }
          continue;
        }
        if (a.kind === 'monster') {
          const mob = ROUTE_MONSTERS[a.point.monster];
          const sheet = sheetsRef.current.get(mob.sheet);
          const x = Math.round(a.point.x), y = Math.round(a.point.y);
          if (sheet) {
            const f = worldAvatarFrame(sheet.manifest, {dir: 'down', anim: 'idle', facing: undefined, now});
            drawSpriteFrame(ctx, sheet, f, x - 24, y - 48, 48, 48);
          }
          ctx.textAlign = 'center';
          ctx.font = 'bold 10px monospace';
          ctx.strokeStyle = '#101118'; ctx.lineWidth = 3;
          ctx.strokeText(mob.name, x, y - 54);
          ctx.fillStyle = masterFor(a.point.monster) ? '#fbbf24' : '#fda4af';
          ctx.fillText(mob.name, x, y - 54);
          continue;
        }
        if (a.kind === 'arcade') {
          const o = a.o;
          const cx = Math.round(o.x + o.width / 2), foot = Math.round(o.y + o.height);
          const sheet = sheetsRef.current.get('borne_arcade');
          const sprite = sheet?.manifest.tags.idle;
          if (sheet && sprite) {
            // Le sprite est plus haut que l’emprise ; les pieds restent au point d’interaction.
            const size = Math.max(48, Math.round(o.width * 1.5));
            drawSpriteFrame(ctx, sheet, sprite.from, cx - size / 2, foot - size, size, size);
          } else {
            ctx.fillStyle = '#1e293b'; ctx.fillRect(o.x, o.y, o.width, o.height);
            ctx.strokeStyle = '#fbbf24'; ctx.strokeRect(o.x, o.y, o.width, o.height);
          }
          continue;
        }
        if (a.kind === 'vendor') {
          const sheet = sheetsRef.current.get(CAFE_VENDOR.sheet);
          const frame = sheet?.manifest.tags[CAFE_VENDOR.tag];
          const h = cafe ? 67 : 44;
          if (sheet && frame) drawSpriteFrame(ctx, sheet, frame.from, a.x - Math.round(h / 2), a.y - h, h, h);
          ctx.fillStyle = '#17251e';
          ctx.fillRect(a.x - 25, a.y - h - 14, 50, 12);
          ctx.fillStyle = '#ffda92';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('BARISTA', a.x, a.y - h - 5);
          continue;
        }
        if (a.kind === 'npc') {
          const sheetName = NPC_SHEETS[a.n.persona.fighterId];
          const sheet = sheetName ? sheetsRef.current.get(sheetName) : undefined;
          const px = Math.round(a.n.o.x), py = Math.round(a.n.o.y);
          if (sheet) {
            const fi = worldAvatarFrame(sheet.manifest, { dir: 'down', anim: 'idle', facing: undefined, now });
            const scale = npcHeight / sheet.manifest.frameH;
            drawSpriteFrame(ctx, sheet, fi, Math.round(px - (sheet.manifest.frameW * scale) / 2), Math.round(py - sheet.manifest.frameH * scale), Math.round(sheet.manifest.frameW * scale), Math.round(sheet.manifest.frameH * scale));
          } else {
            ctx.fillStyle = '#475569';
            ctx.fillRect(px - 10, py - 24, 20, 24);
          }
          ctx.fillStyle = '#7dd3fc';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(a.n.persona.name, px, py - (sheet ? npcHeight + 6 : 30));
          continue;
        }
        const p = a.p;
        const sheet = sheetsRef.current.get(playerAvatarSheet(p.playerAvatar)) ?? sheetsRef.current.get(PLAYER_SHEET);
        const seatObj = seatOf(p);
        const seated = !!(p.seat && seatObj);
        const px = seated ? seatObj!.x : p.x;
        const py = seated ? seatObj!.y : p.y;
        if (sheet) {
          // H3 : assis = 1 pose fixe par orientation (sit_left/sit_right du chibi) ; debout = marche animée
          const facing = seated ? (String(seatObj!.properties.facing) === 'left' ? 'left' : 'right') : undefined;
          const anim = p.id === user.id && arcadeOpenRef.current ? 'type' : p.anim;
          const fi = worldAvatarFrame(sheet.manifest, { dir: p.dir, anim, facing, now });
          const scale = playerHeight / sheet.manifest.frameH;
          if (seated && !cafe) {
            // chaise séparée du sprite
            ctx.fillStyle = '#7c4a1e';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 20, 26, 8); // dossier
            ctx.fillStyle = '#5b3416';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 12, 26, 12); // assise
          }
          drawSpriteFrame(ctx, sheet, fi, Math.round(px - (sheet.manifest.frameW * scale) / 2), Math.round(py - sheet.manifest.frameH * scale), Math.round(sheet.manifest.frameW * scale), Math.round(sheet.manifest.frameH * scale));
        } else {
          if (seated && !cafe) {
            ctx.fillStyle = '#7c4a1e';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 20, 26, 8);
            ctx.fillStyle = '#5b3416';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 12, 26, 12);
          }
          ctx.fillStyle = p.id === user.id ? '#fbbf24' : '#38bdf8';
          ctx.fillRect(px - 12, py - 28, 24, 28);
        }
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.id === user.id ? '#fde68a' : '#e2e8f0';
        ctx.fillText(p.displayName ?? p.name, px, py - (sheet ? playerHeight + 6 : 34));
      }


      // D5/E5 : écran au-dessus de chaque table (état serveur : phase, compte à rebours, sièges)
      for (const o of map.objects) {
        if (o.type !== 'table_screen') continue;
        const tv = sockNow.tables.get(String(o.properties.tableId));
        const fighting = tv?.phase === 'FIGHT' || tv?.phase === 'PAUSED';
        const label = tv
          ? tv.phase === 'COUNTDOWN'
            ? `⚔ ${tv.countdown ?? ''}`
            : fighting
              ? '⚔ COMBAT !'
              : tv.phase === 'RESULT'
                ? '🏆 RÉSULTAT'
                : tv.phase === 'WAITING'
                  ? '… en attente'
                  : 'libre'
          : '…';
        const s1 = tv?.seats[0]?.displayName ?? tv?.seats[0]?.name ?? '—';
        const s2 = tv?.seats[1]?.displayName ?? tv?.seats[1]?.name ?? '—';
        ctx.fillStyle = 'rgba(2,6,23,0.85)';
        ctx.fillRect(Math.round(o.x), Math.round(o.y), Math.round(o.width), Math.round(o.height));
        ctx.strokeStyle = fighting || tv?.phase === 'COUNTDOWN' ? '#fbbf24' : cafe ? '#98784f' : '#334155';
        ctx.strokeRect(Math.round(o.x) + 0.5, Math.round(o.y) + 0.5, Math.round(o.width) - 1, Math.round(o.height) - 1);
        if (cafe) {
          ctx.fillStyle = '#3a3028';
          ctx.fillRect(o.x + 3, o.y + 3, o.width - 6, 2);
          ctx.fillStyle = fighting ? '#efb463' : '#63ad8e';
          ctx.fillRect(o.x + 8, o.y + 11, 4, 4);
        }
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = fighting || tv?.phase === 'COUNTDOWN' ? '#fbbf24' : cafe ? '#d9c6a9' : '#94a3b8';
        ctx.fillText(label, Math.round(o.x + o.width / 2), Math.round(o.y + 14));
        ctx.font = '9px monospace';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(`${s1}  vs  ${s2}`, Math.round(o.x + o.width / 2), Math.round(o.y + 27));
        if (tv?.phase === 'RESULT' && tv.score) {
          ctx.fillStyle = '#fde68a';
          ctx.fillText(`${tv.score.p1Rounds} - ${tv.score.p2Rounds}`, Math.round(o.x + o.width / 2), Math.round(o.y + 48));
        }
      }
      ctx.restore();
      const table = meNow && nearestDuelTable(map, meNow);
      if (meNow && (meNow.seat || table)) {
        const label = meNow.seat ? 'E : se lever · duel dès que deux joueurs sont assis' : 'E : s’asseoir · duel à deux joueurs';
        ctx.font = 'bold 14px monospace';
        const width = ctx.measureText(label).width + 24;
        ctx.fillStyle = '#0b1325'; ctx.fillRect((CW - width) / 2, CH - 38, width, 28);
        ctx.fillStyle = '#fde68a'; ctx.textAlign = 'center'; ctx.fillText(label, CW / 2, CH - 19);
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
      disposed = true; // pas de reconnexion après démontage/logout
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      sockRef.current?.close();
      sockRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user.id]);

  /** Clic sur un avatar : même menu que la liste « Joueurs », qui reste l'accès au clavier. */
  function openPlayerMenu(e: React.MouseEvent<HTMLCanvasElement>) {
    const sock = sockRef.current;
    const map = sock && mapsRef.current.get(sock.roomId)?.map;
    if (!sock || !map || overlaysOpen || battle || result || arcadeOpen || npcDialog) return;
    const drawn = [...sock.players.values()].filter((p) => p.id !== user.id).map((p) => {
      const seat = p.seat && map.objects.find((o) => o.type === 'seat' && String(o.properties.tableId) === String(p.seat!.tableId) && Number(o.properties.side) === p.seat!.side);
      return { x: seat ? seat.x : p.x, y: seat ? seat.y : p.y, id: p.id, username: p.name, displayName: p.displayName };
    });
    const player = pickPlayer({ x: e.clientX, y: e.clientY }, {
      box: e.currentTarget.getBoundingClientRect(), canvas: e.currentTarget,
      world: { width: map.width * map.tileW, height: map.height * map.tileH },
      center: selfRef.current, playerHeight: map.roomId === 'central_hall' ? 80 : AVATAR_H,
    }, drawn);
    if (!player) return;
    e.preventDefault();
    mod.setView({ kind: 'player', player });
  }

  return (
    <div className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col">
      <ModerationLayer mod={mod} selfId={user.id} token={token} username={sockRef.current?.players.get(user.id)?.name ?? user.username} chatOpen={chatPanel.open} busy={!!battle} onLogout={onLogout}
        players={[...(sockRef.current?.players.values() ?? [])].map((p) => ({ id: p.id, username: p.name, displayName: p.displayName }))} />
      {panel && <WorldHudDialog panel={panel} onClose={() => {
        setPanel(null);
        // Le bouton de comptoir est remonté quand le dialogue disparaît.
        if (panel === 'shop') requestAnimationFrame(() => foodActionRef.current?.focus({ preventScroll: true }));
      }}>
        {panel === 'map' && <WorldRoomMap map={mapsRef.current.get(sockRef.current?.roomId ?? '')?.map} position={selfRef.current} />}
        {panel === 'grades' && <WorldGrades token={token} />}
        {panel === 'inventory' && <><FoodPanel inventory={food} pending={foodPending} notice={foodNotice} consume={item => void sendFood({ kind: 'consommer', item })} /><div className="mt-4"><WorldInventory user={user} /></div></>}
        {panel === 'shop' && <FoodPanel inventory={food} pending={foodPending} notice={foodNotice} trade={(kind, item) => {
          if (shopPoint.current) void sendFood({ kind, item, point: shopPoint.current });
        }} />}
        {panel === 'dex' && <WorldDex token={token} onClose={() => setPanel(null)} />}
        {panel === 'settings' && <WorldSettings settings={settings} onChange={onSettings} audioEnabled={audioEnabled} onToggleAudio={onToggleAudio} />}
      </WorldHudDialog>}
      {/* pendant un combat, ni clic ni focus clavier dans le monde caché derrière l'arène */}
      <main aria-label="Monde du jeu" inert={battle !== null || huntPoint !== null} className="relative grid h-[100dvh] w-full min-w-0 place-items-center overflow-hidden bg-[#0b0e17] p-1 sm:p-2">
        <canvas ref={canvasRef} width={VIEW_WIDTH} height={VIEW_HEIGHT} onClick={openPlayerMenu} onContextMenu={openPlayerMenu} className="h-auto w-[min(100%,160dvh)] max-w-full border border-slate-800 bg-black" style={{ imageRendering: 'pixelated' }} />
        <WorldTopBar inventory={food} roomName={roomName} online={online} status={status}
          onSettings={() => { keysRef.current.clear(); setPanel('settings'); }} />
        {((near && !panel && !huntPoint && !battle && !result && !sheetOpen && !arcadeOpen && !npcDialog) || (foodNotice && !panel)) &&
          <div className="absolute bottom-14 right-2 z-10 flex max-w-[48%] flex-col items-end gap-1 sm:right-4">
            {near && !panel && !huntPoint && !battle && !result && !sheetOpen && !arcadeOpen && !npcDialog &&
              <button ref={foodActionRef} type="button" className={hudButton + ' border-amber-500'} disabled={foodPending}
                onClick={() => {
                  keysRef.current.clear();
                  setFoodNotice('');
                  if (near.kind === 'comptoir') { shopPoint.current = near.id; setPanel('shop'); }
                  else if (near.kind === 'monstre') setHuntPoint(near.id);
                  else void sendFood({ kind: 'ramasser', point: near.id });
                }}>
                {near.kind === 'comptoir' ? 'Parler au barista' : near.kind === 'monstre' ? (masterFor(near.monster) ? 'Défier : ' : 'Combattre : ') + ROUTE_MONSTERS[near.monster].name : 'Ramasser : ' + FOOD[near.item].name}
              </button>}
            {foodNotice && !panel && <p role="status" className="rounded bg-slate-950 px-2 py-1 text-xs text-cyan-100">{foodNotice}</p>}
          </div>}
        <div className="absolute bottom-2 left-2 z-10 flex w-[min(22rem,calc(100%-1rem))] flex-col items-start gap-2 sm:bottom-4 sm:left-4">
          <section id="world-menu" aria-label="Menu du monde" hidden={!chatPanel.open}
            className="w-full max-h-[72dvh] overflow-y-auto rounded-lg border border-cyan-500/60 bg-slate-950/95 shadow-xl">
            {chatPanel.open && <>
              <div className="space-y-2 border-b border-slate-800 p-2">
                <WorldHudActions setPanel={next => { keysRef.current.clear(); setPanel(next); }} />
                <div className="flex flex-wrap gap-2">
                  {onOpenSheet && <button type="button" className={hudButton} onClick={onOpenSheet}>Ma fiche</button>}
                  {onOpenAdventure && sockRef.current?.roomId === 'central_hall' && !sockRef.current?.players.get(user.id)?.seat && !battle && !result && (
                    <button type="button" className={hudButton + ' text-emerald-200'} onClick={onOpenAdventure}>Expédition</button>
                  )}
                  <button type="button" className={hudButton} aria-haspopup="dialog" onClick={() => mod.setView({ kind: 'players' })}>{text('mod.menu.open')}</button>
                  <button type="button" className={hudButton} aria-haspopup="dialog" onClick={() => mod.setView({ kind: 'rules' })}>{text('conduct.title')}</button>
                  <button type="button" onClick={onLogout} className={hudButton}>Quitter</button>
                </div>
              </div>
              <div aria-label="Chat de la salle" className="p-2">
                <h2 className="flex items-center gap-2 text-xs font-bold text-cyan-200"><MessageSquare size={14} aria-hidden="true" /> Chat de la salle</h2>
                <div ref={chatLogRef} role="log" aria-live="polite" className="mt-1 flex min-h-12 max-h-[min(7rem,20dvh)] flex-col gap-1 overflow-y-auto py-1 text-xs">
                  {notices.map((n, i) => <div key={`n${i}`} className="break-words italic text-amber-200/80">— {n} —</div>)}
                  <ChatLines chat={chat} mod={mod} selfId={user.id} />
                </div>
                <form className="mt-1 flex rounded border border-slate-700" onSubmit={e => {
                  e.preventDefault();
                  const t = chatInput.trim();
                  if (!t) return;
                  sockRef.current?.sendChat(t);
                  setChatInput('');
                }}>
                  <input ref={chatInputRef} aria-label="Message dans le chat" onFocus={() => keysRef.current.clear()} value={chatInput}
                    onChange={e => setChatInput(e.target.value)} maxLength={140} placeholder="Message…" autoComplete="off"
                    className="min-w-0 flex-1 bg-transparent px-3 py-2 text-xs text-slate-100 focus-visible:outline focus-visible:outline-cyan-300" />
                  <button type="submit" className={hudButton} disabled={!chatInput.trim()}>Envoyer</button>
                </form>
              </div>
            </>}
          </section>
          <button ref={menuButtonRef} type="button" className={hudButton + ' border-cyan-600 bg-slate-950/95 shadow-lg'}
            aria-controls="world-menu" aria-expanded={chatPanel.open}
            onClick={() => { keysRef.current.clear(); setChatPanel(toggleChatPanel); }}>
            <Menu size={15} aria-hidden="true" /> Menu
            {!chatPanel.open && chatPanel.unread > 0 && <span className="rounded-full bg-amber-400 px-1.5 text-black">{chatPanel.unread} non lu{chatPanel.unread > 1 ? 's' : ''}</span>}
            <ChevronUp size={15} aria-hidden="true" className={chatPanel.open ? 'rotate-180' : ''} />
          </button>
        </div>
      </main>

      {/* Lot B : borne arcade — mini-jeu chargé à l'ouverture, Échap rend les contrôles ici */}
      {arcadeOpen && (
        <Suspense fallback={<div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 text-amber-300 font-arcade text-xs">CHARGEMENT DE LA BORNE…</div>}>
          <CommandArcadeGame onExit={() => setArcadeOpen(false)} />
        </Suspense>
      )}

      {/* Lot C : dialogue PNJ (E près d'un PNJ), Échap ferme et rend les contrôles */}
      {npcDialog && (
        <NpcDialog
          name={npcDialog.name}
          messages={npcMessages}
          onSend={(text) => {
            setNpcMessages((prev) => [...prev, { from: 'moi', text }]);
            sockRef.current?.sendNpcTalk(npcDialog.npcId, text);
          }}
          onClose={() => { keysRef.current.clear(); setNpcDialog(null); }}
        />
      )}

      {/* D5/E5 : compte à rebours au-dessus du monde quand ma table décompte */}
      {(() => {
        const mePl = sockRef.current?.players.get(user.id);
        const myTable = mePl?.seat ? sockRef.current?.tables.get(mePl.seat.tableId) : undefined;
        if (!battle && myTable?.phase === 'COUNTDOWN') {
          return (
            <div className="fixed inset-0 z-30 flex items-center justify-center pointer-events-none">
              <span className="font-['Press_Start_2P'] text-6xl text-amber-400 drop-shadow-[0_4px_0_rgba(0,0,0,0.8)]">
                {myTable.countdown ?? '…'}
              </span>
            </div>
          );
        }
        return null;
      })()}

      {huntPoint && !battle && <RouteHuntScreen point={huntPoint} token={token} user={user} audioEnabled={audioEnabled}
        onToggleAudio={onToggleAudio} onFood={setFood} onClose={() => {
          setHuntPoint(null);
          requestAnimationFrame(() => foodActionRef.current?.focus({ preventScroll: true }));
        }} />}

      {/* D5/E5 : arène plein écran par-dessus le monde pendant le combat */}
      {battle && (
        <TableBattleScreenV2
          me={user}
          battle={battle}
          lastEvent={lastEvent}
          eventSeq={eventSeq}
          serverOffsetMs={serverOffsetRef.current}
          graceUntil={graceUntil}
          offline={offline}
          audioEnabled={audioEnabled}
          onToggleAudio={onToggleAudio}
          onTyping={(text) => sockRef.current?.sendBattleType(text)}
          onExecute={(text) => sockRef.current?.sendBattleExec(text)}
          onLeave={() => {
            const mySide = battle.p1.userId === user.id ? 1 : battle.p2.userId === user.id ? 2 : 0;
            if (mySide) forfeit.leave(battle); // abandon = défaite
            setBattle(null);
          }}
        />
      )}

      {/* D5/E5 : résultat affiché au salon après battle:end, avec revanche possible.
          Noms + table capturés à la réception de battle:end (avant battle = null). */}
      {!battle && result && (() => {
        const mePl = sockRef.current?.players.get(user.id);
        const myTable = mePl?.seat ? sockRef.current?.tables.get(mePl.seat.tableId) : undefined;
        if (myTable?.phase !== 'RESULT') return null; // la table a déjà basculé (l'autre est parti)
        const winnerName =
          result.winner === 0 ? null : result.winner === 1 ? result.p1Name : result.p2Name;
        return (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60">
            <div className="border-2 border-amber-400 bg-slate-950/95 px-8 py-6 text-center shadow-2xl">
              <div className="font-['Press_Start_2P'] text-sm text-amber-400 mb-4">
                {winnerName ? `🏆 ${winnerName} remporte le duel !` : '🤝 Match nul !'}
              </div>
              {result.reason === 'DISCONNECT' && result.winner !== 0 && (
                <p className="text-xs text-slate-200 mb-3 font-sans">
                  {text('battle.forfeit', { pseudo: (result.winner === 1 ? result.p2Name : result.p1Name) ?? '' })}
                </p>
              )}
              <div className="text-xs text-slate-400 mb-5 font-sans">
                {result.p1Name} vs {result.p2Name} — Raison : {result.reason} — table {result.tableId}
              </div>
              <div className="flex gap-3 justify-center">
                <button
                  onClick={() => { setMyRematch(true); sockRef.current?.sendBattleRematch(true); }}
                  className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-amber-500 text-black border-2 border-amber-200 hover:bg-amber-400"
                >
                  {myRematch ? 'REVANCHE ✓ (attente…)' : 'REVANCHE'}
                </button>
                <button
                  onClick={() => { setResult(null); sockRef.current?.sendStand(); }}
                  className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-slate-800 text-slate-200 border-2 border-slate-600 hover:bg-slate-700"
                >
                  SE LEVER
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
