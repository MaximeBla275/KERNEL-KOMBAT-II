import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { getCpuCommandPool } from './src/shared/combat/commands/multiOsCommands.ts';
import { parseCommand, previewCommand } from './src/shared/combat/commandParser.ts';
import { CommandOS, FighterId, ShellPack, StageId } from './src/types/game.ts';
import {
  CHAT_COLORS,
  ChatMessage,
  LobbyPlayer,
  LobbySnapshot,
  NetBattleAttackEvent,
  NetBattleFighter,
  NetBattleState,
  UserProfile,
} from './src/types/multiplayer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// SESSION_SECRET est obligatoire en production : sinon chaque redémarrage déconnecte tout le monde.
if (IS_PROD && !process.env.SESSION_SECRET) {
  console.error('ERREUR: SESSION_SECRET manquant (obligatoire avec NODE_ENV=production). Arrêt.');
  process.exit(1);
}
// Hors production : secret éphémère en mémoire (développement local uniquement).
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Persistent data store (Coolify volume friendly) with strict path confinement
const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || 'data');
const USERS_FILE = path.resolve(DATA_DIR, 'users.json');
if (!USERS_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid DATA_DIR path configuration');
}
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface StoredUser extends UserProfile {
  passwordHash: string; // salt:scryptHex
  createdAt: number;
}

const VALID_AVATARS = new Set<FighterId>([
  'linus', 'tux', 'stallman', 'redhat', 'arch', 'debian',
  'ballmer', 'clippy', 'bsod', 'explorer', 'cortana', 'gates',
]);
const VALID_SHELLS = new Set<ShellPack>(['linux', 'linux_turbo', 'windows', 'windows_turbo']);
const WINDOWS_AVATARS = new Set<FighterId>(['ballmer', 'clippy', 'bsod', 'explorer', 'cortana', 'gates']);
const VALID_STAGES: StageId[] = ['redmond_cathedral', 'openspace', 'datacenter'];

function normalizeShellPack(raw: unknown, avatarId: FighterId): ShellPack {
  if (typeof raw === 'string' && VALID_SHELLS.has(raw as ShellPack)) {
    return raw as ShellPack;
  }
  const isWin = WINDOWS_AVATARS.has(avatarId);
  if (raw === 'turbo' || raw === 'cisco') {
    return isWin ? 'windows_turbo' : 'linux_turbo';
  }
  return isWin ? 'windows' : 'linux';
}

/* ============================================================================
   PERSISTENT USER STORE & SECURE PASSWORD HASHING (SCRYPT + HMAC BEARER)
   ============================================================================ */

let usersCache: StoredUser[] = [];

function loadUsersFromDisk(): StoredUser[] {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const raw = fs.readFileSync(USERS_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => ({
          ...u,
          preferredShell: normalizeShellPack(u?.preferredShell, u?.avatarId),
        }));
      }
    }
  } catch {
    // start fresh if file corrupted
  }
  return [];
}

function saveUsersToDisk() {
  try {
    const tmp = `${USERS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(usersCache, null, 2), 'utf-8');
    fs.renameSync(tmp, USERS_FILE);
  } catch (err) {
    console.error('Failed to persist users:', err);
  }
}

usersCache = loadUsersFromDisk();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      exp: number;
    };
    if (!data.uid || data.exp < Date.now()) return null;
    return data.uid;
  } catch {
    return null;
  }
}

function toPublicProfile(u: StoredUser): UserProfile {
  return {
    id: u.id,
    username: u.username,
    avatarId: u.avatarId,
    title: u.title,
    bio: u.bio,
    color: u.color,
    preferredShell: u.preferredShell,
    wins: u.wins,
    losses: u.losses,
    commandsRun: u.commandsRun,
  };
}

function sanitizeText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\x00-\x1F\x7F]/g, '').trim().slice(0, maxLen);
}

/* ============================================================================
   AUTHORITATIVE MULTIPLAYER RPG LOBBY & LIVE BATTLE STATE
   ============================================================================ */

const ROOM_W = 640;
const ROOM_H = 400;
const SEAT1_POS = { x: 234, y: 204 };
const SEAT2_POS = { x: 406, y: 204 };

interface ConnectedClient {
  ws: WebSocket;
  userId: string;
  watchingBattle: boolean;
  lastChatAt: number;
  lastMoveAt: number;
}

const clients = new Map<WebSocket, ConnectedClient>();
const lobbyPlayers = new Map<string, LobbyPlayer>();
let chatHistory: ChatMessage[] = [
  {
    id: 'sys-welcome',
    userId: 'system',
    username: 'SYSTÈME',
    color: '#facc15',
    text: 'Bienvenue dans le salon RPG ! Asseyez-vous aux 2 PC au centre pour lancer un combat !',
    timestamp: Date.now(),
    isSystem: true,
  },
];

const seats: { seat1: string | null; seat2: string | null } = {
  seat1: null,
  seat2: null,
};

let countdownSec: number | null = null;
let countdownInterval: NodeJS.Timeout | null = null;

interface ServerBattleRuntime {
  state: NetBattleState;
  p1LastCmds: string[];
  p2LastCmds: string[];
  p1LastOs: CommandOS | null;
  p2LastOs: CommandOS | null;
  p1LastTokCount: number;
  p2LastTokCount: number;
  p1FirstTypeAt: number | null;
  p2FirstTypeAt: number | null;
  timerInterval: NodeJS.Timeout | null;
  botInterval: NodeJS.Timeout | null;
  botTargetCmd: string;
  botTypedLen: number;
  botWaitUntil: number;
  roundEndTimeout: NodeJS.Timeout | null;
}

let activeBattleRuntime: ServerBattleRuntime | null = null;
let statsDirty = false; // stats modifiées en mémoire, écrites sur disque en fin de match

function broadcast(event: string, data: unknown) {
  const payload = JSON.stringify({ event, data });
  for (const ws of clients.keys()) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function getSpectatorCount(): number {
  let count = 0;
  for (const c of clients.values()) {
    if (c.watchingBattle) count++;
  }
  return count;
}

function getLobbySnapshot(): LobbySnapshot {
  if (activeBattleRuntime) {
    activeBattleRuntime.state.spectatorCount = getSpectatorCount();
  }
  return {
    players: Array.from(lobbyPlayers.values()),
    chat: chatHistory.slice(-45),
    seats: { ...seats },
    countdownSec,
    activeBattle: activeBattleRuntime ? activeBattleRuntime.state : null,
  };
}

function pushSystemChat(text: string) {
  const msg: ChatMessage = {
    id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId: 'system',
    username: 'ARÈNE',
    color: '#facc15',
    text,
    timestamp: Date.now(),
    isSystem: true,
  };
  chatHistory = [...chatHistory.slice(-49), msg];
  broadcast('lobby:chat', msg);
}

function clearCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  countdownSec = null;
}

function cleanupBattle(announce?: string) {
  if (!activeBattleRuntime) return;
  if (activeBattleRuntime.timerInterval) clearInterval(activeBattleRuntime.timerInterval);
  if (activeBattleRuntime.botInterval) clearInterval(activeBattleRuntime.botInterval);
  if (activeBattleRuntime.roundEndTimeout) clearTimeout(activeBattleRuntime.roundEndTimeout);

  // Remove bot from lobby if present
  if (lobbyPlayers.has('bot-cpu')) {
    lobbyPlayers.delete('bot-cpu');
  }

  // Unseat fighters after battle finishes
  seats.seat1 = null;
  seats.seat2 = null;
  for (const p of lobbyPlayers.values()) {
    if (p.seat !== null) {
      p.seat = null;
      p.y = 280;
    }
  }
  for (const c of clients.values()) {
    c.watchingBattle = false;
  }

  activeBattleRuntime = null;
  if (statsDirty) {
    saveUsersToDisk();
    statsDirty = false;
  }
  if (announce) pushSystemChat(announce);
  broadcast('battle:ended', {});
  broadcast('lobby:snapshot', getLobbySnapshot());
}

function makeBattleFighter(player: LobbyPlayer, baseHp = 140): NetBattleFighter {
  return {
    userId: player.id,
    username: player.username,
    avatarId: player.avatarId,
    color: player.color,
    shell: player.preferredShell,
    hp: baseHp,
    maxHp: baseHp,
    superMeter: 0,
    chainCount: 0,
    overheatUntil: 0,
    overheatDuration: 2800,
    shieldCharges: 0,
    roundsWon: 0,
    livePrompt: '',
    isBot: player.isBot,
  };
}

function startBattleNow(p1: LobbyPlayer, p2: LobbyPlayer) {
  clearCountdown();
  if (activeBattleRuntime) cleanupBattle();

  const stageId = VALID_STAGES[Math.floor(Math.random() * VALID_STAGES.length)];
  const state: NetBattleState = {
    matchId: `match-${Date.now()}`,
    stageId,
    round: 1,
    timerSec: 99,
    phase: 'FIGHT',
    bannerText: 'ROUND 1 — FIGHT!',
    p1: makeBattleFighter(p1),
    p2: makeBattleFighter(p2),
    spectatorCount: getSpectatorCount(),
  };

  const runtime: ServerBattleRuntime = {
    state,
    p1LastCmds: [],
    p2LastCmds: [],
    p1LastOs: null,
    p2LastOs: null,
    p1LastTokCount: 0,
    p2LastTokCount: 0,
    p1FirstTypeAt: null,
    p2FirstTypeAt: null,
    timerInterval: null,
    botInterval: null,
    botTargetCmd: '',
    botTypedLen: 0,
    botWaitUntil: Date.now() + 1400,
    roundEndTimeout: null,
  };
  activeBattleRuntime = runtime;

  pushSystemChat(`⚔️ COMBAT LANCÉ : ${p1.username} VS ${p2.username} ! Cliquez sur la table pour regarder !`);
  broadcast('battle:start', state);
  broadcast('lobby:snapshot', getLobbySnapshot());

  // Clear intro banner after 1.5s
  setTimeout(() => {
    if (activeBattleRuntime === runtime && runtime.state.phase === 'FIGHT') {
      runtime.state.bannerText = null;
      broadcast('battle:state', runtime.state);
    }
  }, 1500);

  // Server-authoritative 1s round timer
  runtime.timerInterval = setInterval(() => {
    if (activeBattleRuntime !== runtime) return;
    if (runtime.state.phase !== 'FIGHT') return;
    runtime.state.timerSec = Math.max(0, runtime.state.timerSec - 1);
    if (runtime.state.timerSec <= 0) {
      const stt = runtime.state;
      const winner: 'p1' | 'p2' | 'draw' =
        stt.p1.hp === stt.p2.hp ? 'draw' : stt.p1.hp > stt.p2.hp ? 'p1' : 'p2';
      handleRoundWin(runtime, winner, 'TIME OVER!');
    } else {
      broadcast('battle:state', runtime.state);
    }
  }, 1000);

  // If P2 is Bot AI, run live typing bot loop on server
  if (p2.isBot) {
    runtime.botInterval = setInterval(() => {
      if (activeBattleRuntime !== runtime) return;
      if (runtime.state.phase !== 'FIGHT') return;
      const now = Date.now();
      if (runtime.state.p2.overheatUntil > now) return;
      if (!runtime.botTargetCmd) {
        if (now < runtime.botWaitUntil) return;
        const pool = getCpuCommandPool(runtime.state.p2.shell, 'sysadmin');
        runtime.botTargetCmd = pool[Math.floor(Math.random() * pool.length)];
        runtime.botTypedLen = 0;
      } else {
        runtime.botTypedLen += 1;
        const slice = runtime.botTargetCmd.slice(0, runtime.botTypedLen);
        handleBattleTyping(runtime, 'p2', slice);
        if (runtime.botTypedLen >= runtime.botTargetCmd.length) {
          const full = runtime.botTargetCmd;
          runtime.botTargetCmd = '';
          runtime.botTypedLen = 0;
          handleBattleExecute(runtime, 'p2', full);
          runtime.botWaitUntil = now + 1700;
        }
      }
    }, 140);
  }
}

function handleRoundWin(runtime: ServerBattleRuntime, winnerSide: 'p1' | 'p2' | 'draw', banner: string) {
  const st = runtime.state;
  if (st.phase !== 'FIGHT') return;

  if (winnerSide !== 'draw') {
    const winner = winnerSide === 'p1' ? st.p1 : st.p2;
    winner.roundsWon += 1;
    st.bannerText = `${banner} ${winner.username.toUpperCase()}`;
  } else {
    st.bannerText = `${banner} ÉGALITÉ !`;
  }
  st.phase = 'ROUND_END';
  broadcast('battle:state', st);

  runtime.roundEndTimeout = setTimeout(() => {
    if (activeBattleRuntime !== runtime) return;
    const p1Won = st.p1.roundsWon >= 2;
    const p2Won = st.p2.roundsWon >= 2;
    // 3 rounds joués sans 2 victoires pour un côté -> match nul (winnerSide: 'draw').
    const maxRoundsReached = st.round >= 3;
    if (p1Won || p2Won || maxRoundsReached) {
      st.phase = 'MATCH_OVER';
      st.winnerSide = p1Won ? 'p1' : p2Won ? 'p2' : 'draw';
      const wF = st.winnerSide === 'p1' ? st.p1 : st.winnerSide === 'p2' ? st.p2 : null;
      st.bannerText = wF ? `VICTOIRE : ${wF.username.toUpperCase()} !` : 'MATCH NUL !';
      broadcast('battle:state', st);

      // Stats en mémoire uniquement ; écrites sur disque en fin de match (cleanupBattle).
      if (st.winnerSide !== 'draw') {
        const winner = st.winnerSide === 'p1' ? st.p1 : st.p2;
        const loser = st.winnerSide === 'p1' ? st.p2 : st.p1;
        const wUser = usersCache.find((u) => u.id === winner.userId);
        const lUser = usersCache.find((u) => u.id === loser.userId);
        if (wUser) wUser.wins += 1;
        if (lUser) lUser.losses += 1;
        statsDirty = true;
      }

      setTimeout(() => {
        if (activeBattleRuntime === runtime) {
          const msg =
            st.winnerSide === 'draw'
              ? '🤝 Match nul !'
              : `🏆 ${wF!.username} a remporté le combat contre ${(st.winnerSide === 'p1' ? st.p2 : st.p1).username} !`;
          cleanupBattle(msg);
        }
      }, 3200);
    } else {
      // Next round!
      st.round += 1;
      st.timerSec = 99;
      st.p1.hp = st.p1.maxHp;
      st.p2.hp = st.p2.maxHp;
      st.p1.chainCount = 0;
      st.p2.chainCount = 0;
      st.p1.overheatUntil = 0;
      st.p2.overheatUntil = 0;
      st.p1.livePrompt = '';
      st.p2.livePrompt = '';
      st.phase = 'FIGHT';
      st.bannerText = `ROUND ${st.round} — FIGHT!`;
      broadcast('battle:state', st);
      setTimeout(() => {
        if (activeBattleRuntime === runtime && runtime.state.phase === 'FIGHT') {
          runtime.state.bannerText = null;
          broadcast('battle:state', runtime.state);
        }
      }, 1300);
    }
  }, 2200);
}

function handleBattleTyping(runtime: ServerBattleRuntime, side: 'p1' | 'p2', rawText: string) {
  const st = runtime.state;
  if (st.phase !== 'FIGHT') return;
  const actor = side === 'p1' ? st.p1 : st.p2;
  const defender = side === 'p1' ? st.p2 : st.p1;
  const clean = sanitizeText(rawText, 120);
  actor.livePrompt = clean;

  // Durée de frappe mesurée par le serveur : heure du 1er battle:typing non vide.
  if (clean.length > 0) {
    if (side === 'p1' && runtime.p1FirstTypeAt === null) runtime.p1FirstTypeAt = Date.now();
    if (side === 'p2' && runtime.p2FirstTypeAt === null) runtime.p2FirstTypeAt = Date.now();
  }

  // Dynamic live token clash WHILE typing!
  const prev = previewCommand(clean, actor.avatarId, actor.shell);
  const validToks = prev?.valid ? prev.tokens.filter((t) => t.points > 0).length : 0;
  const prevCount = side === 'p1' ? runtime.p1LastTokCount : runtime.p2LastTokCount;

  if (clean.length === 0) {
    if (side === 'p1') runtime.p1LastTokCount = 0;
    else runtime.p2LastTokCount = 0;
  } else if (prev?.valid && validToks > prevCount && (clean.endsWith(' ') || clean.endsWith('|') || validToks === 1)) {
    if (side === 'p1') runtime.p1LastTokCount = validToks;
    else runtime.p2LastTokCount = validToks;

    if (actor.overheatUntil <= Date.now()) {
      const chip = actor.avatarId === 'ballmer' ? 3 : 2;
      defender.hp = Math.max(1, defender.hp - chip); // Live chip never steals K.O., Enter finishes!
      const ev: NetBattleAttackEvent = {
        matchId: st.matchId,
        attacker: side,
        isLiveJab: true,
        valid: true,
        command: clean,
        moveName: 'LIVE TOKEN',
        domain: prev.domain,
        os: prev.os,
        stars: 1,
        damage: chip,
        heal: 0,
        grantsShield: false,
        isSuperCombo: false,
        totalTokens: prev.totalTokens,
      };
      broadcast('battle:attack', ev);
    }
  }

  broadcast('battle:state', st);
}

function handleBattleExecute(
  runtime: ServerBattleRuntime,
  side: 'p1' | 'p2',
  rawText: string
) {
  const st = runtime.state;
  if (st.phase !== 'FIGHT') return;
  const now = Date.now();
  const actor = side === 'p1' ? st.p1 : st.p2;
  const defender = side === 'p1' ? st.p2 : st.p1;
  const clean = sanitizeText(rawText, 160);
  actor.livePrompt = '';
  if (side === 'p1') runtime.p1LastTokCount = 0;
  else runtime.p2LastTokCount = 0;

  // Le serveur mesure lui-même la durée de frappe (anti-triche : on ignore le client).
  const firstTypeAt = side === 'p1' ? runtime.p1FirstTypeAt : runtime.p2FirstTypeAt;
  const typingDurationMs = firstTypeAt !== null ? now - firstTypeAt : undefined;
  if (side === 'p1') runtime.p1FirstTypeAt = null;
  else runtime.p2FirstTypeAt = null;

  if (actor.overheatUntil > now || !clean) {
    broadcast('battle:state', st);
    return;
  }

  const recent = side === 'p1' ? runtime.p1LastCmds : runtime.p2LastCmds;
  const lastOs = side === 'p1' ? runtime.p1LastOs : runtime.p2LastOs;

  const parsed = parseCommand(clean, {
    fighterId: actor.avatarId,
    shellPack: actor.shell,
    typingDurationMs,
    recentCommands: recent,
    lastCommandOs: lastOs,
    superFull: actor.superMeter >= 100,
  });

  if (!parsed.valid) {
    const errEv: NetBattleAttackEvent = {
      matchId: st.matchId,
      attacker: side,
      isLiveJab: false,
      valid: false,
      command: clean,
      moveName: 'SYNTAX ERR',
      domain: 'text',
      os: parsed.os,
      stars: 1,
      damage: 0,
      heal: 0,
      grantsShield: false,
      isSuperCombo: false,
      totalTokens: 0,
      errorReason: parsed.errorReason,
    };
    broadcast('battle:attack', errEv);
    broadcast('battle:state', st);
    return;
  }

  // Stat commandsRun incrémentée en mémoire ; persistée en fin de match (cleanupBattle).
  const dbUser = usersCache.find((u) => u.id === actor.userId);
  if (dbUser) {
    dbUser.commandsRun += 1;
    statsDirty = true;
  }

  if (side === 'p1') {
    runtime.p1LastCmds = [...runtime.p1LastCmds.slice(-4), clean.toLowerCase()];
    runtime.p1LastOs = parsed.os;
  } else {
    runtime.p2LastCmds = [...runtime.p2LastCmds.slice(-4), clean.toLowerCase()];
    runtime.p2LastOs = parsed.os;
  }

  if (actor.superMeter >= 100 && parsed.stars >= 3) {
    actor.superMeter = 0;
  } else {
    actor.superMeter = Math.min(100, actor.superMeter + 14 + parsed.stars * 5);
  }

  // Strict 2-command chain overheat rule
  actor.chainCount += 1;
  if (actor.chainCount >= 2) {
    const cool = actor.avatarId === 'arch' ? 2100 : 2700;
    actor.overheatDuration = cool;
    actor.overheatUntil = now + cool;
  }

  if (parsed.grantsShield) {
    actor.shieldCharges = Math.min(3, actor.shieldCharges + 2);
    actor.hp = Math.min(actor.maxHp, actor.hp + parsed.heal);
  }

  let dmg = parsed.damage;
  if (defender.shieldCharges > 0) {
    dmg = Math.max(1, Math.round(dmg * 0.7));
    defender.shieldCharges -= 1;
  }
  defender.hp = Math.max(0, defender.hp - dmg);
  // Counter-hit resets defender's chain & overheat!
  defender.chainCount = 0;
  defender.overheatUntil = 0;

  const ev: NetBattleAttackEvent = {
    matchId: st.matchId,
    attacker: side,
    isLiveJab: false,
    valid: true,
    command: clean,
    moveName: parsed.moveName,
    domain: parsed.domain,
    os: parsed.os,
    stars: parsed.stars,
    damage: dmg,
    heal: parsed.heal,
    grantsShield: parsed.grantsShield,
    isSuperCombo: parsed.isSuperCombo,
    totalTokens: parsed.totalTokens,
  };
  broadcast('battle:attack', ev);

  if (defender.hp <= 0) {
    handleRoundWin(runtime, side, 'K.O.!');
  } else {
    broadcast('battle:state', st);
  }
}

function checkSeatsAndTriggerCountdown() {
  if (activeBattleRuntime) return;
  if (seats.seat1 && seats.seat2) {
    const p1 = lobbyPlayers.get(seats.seat1);
    const p2 = lobbyPlayers.get(seats.seat2);
    if (!p1 || !p2) return;
    if (countdownInterval) return;

    countdownSec = 3;
    pushSystemChat(`⚡ ${p1.username} & ${p2.username} sont assis ! Combat dans 3s...`);
    broadcast('lobby:snapshot', getLobbySnapshot());

    countdownInterval = setInterval(() => {
      if (countdownSec === null) return;
      countdownSec -= 1;
      if (countdownSec <= 0) {
        const f1 = seats.seat1 ? lobbyPlayers.get(seats.seat1) : null;
        const f2 = seats.seat2 ? lobbyPlayers.get(seats.seat2) : null;
        clearCountdown();
        if (f1 && f2) {
          startBattleNow(f1, f2);
        }
      } else {
        broadcast('lobby:snapshot', getLobbySnapshot());
      }
    }, 1000);
  } else {
    if (countdownInterval) {
      clearCountdown();
      broadcast('lobby:snapshot', getLobbySnapshot());
    }
  }
}

/* ============================================================================
   EXPRESS APP + REST API + WEBSOCKET UPGRADE + VITE MIDDLEWARE
   ============================================================================ */

async function startServer() {
  const app = express();
  // Derrière Coolify (Traefik), req.ip doit refléter le vrai client, pas le proxy.
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4kb' }));

  // Simple in-memory rate limiter for auth routes
  const authAttempts = new Map<string, { count: number; resetAt: number }>();
  // Purge des entrées expirées toutes les minutes (évite une fuite mémoire lente).
  setInterval(() => {
    const now = Date.now();
    for (const [ip, rec] of authAttempts.entries()) {
      if (rec.resetAt < now) authAttempts.delete(ip);
    }
  }, 60_000).unref();
  const authRateLimit = (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();
    const rec = authAttempts.get(ip);
    if (!rec || rec.resetAt < now) {
      authAttempts.set(ip, { count: 1, resetAt: now + 60_000 });
      return next();
    }
    if (rec.count >= 25) {
      return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans 1 minute.' });
    }
    rec.count += 1;
    return next();
  };

  function getAuthUser(req: Request): StoredUser | null {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
    const uid = verifyToken(token);
    if (!uid) return null;
    return usersCache.find((u) => u.id === uid) ?? null;
  }

  // Healthcheck for Coolify
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      onlinePlayers: lobbyPlayers.size,
      matchActive: Boolean(activeBattleRuntime),
    });
  });

  // Register account (Username + Password + Character Sheet)
  app.post('/api/auth/register', authRateLimit, (req, res) => {
    const username = sanitizeText(req.body?.username, 18);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const avatarId: FighterId = VALID_AVATARS.has(req.body?.avatarId) ? req.body.avatarId : 'linus';
    const title = sanitizeText(req.body?.title, 28) || 'Sysadmin';
    const bio = sanitizeText(req.body?.bio, 100) || 'Prêt pour le terminal.';
    const color =
      typeof req.body?.color === 'string' && CHAT_COLORS.includes(req.body.color)
        ? req.body.color
        : CHAT_COLORS[Math.floor(Math.random() * CHAT_COLORS.length)];
    const preferredShell: ShellPack = normalizeShellPack(req.body?.preferredShell, avatarId);

    if (!/^[a-zA-Z0-9_-]{3,18}$/.test(username)) {
      return res.status(400).json({
        error: 'Le nom doit contenir entre 3 et 18 caractères (lettres, chiffres, _ ou -).',
      });
    }
    if (password.length < 8 || password.length > 64) {
      return res.status(400).json({
        error: 'Le mot de passe doit contenir entre 8 et 64 caractères.',
      });
    }
    if (usersCache.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return res.status(409).json({ error: 'Ce nom d\'utilisateur est déjà pris.' });
    }

    const newUser: StoredUser = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      username,
      passwordHash: hashPassword(password),
      avatarId,
      title,
      bio,
      color,
      preferredShell,
      wins: 0,
      losses: 0,
      commandsRun: 0,
      createdAt: Date.now(),
    };
    usersCache.push(newUser);
    saveUsersToDisk();

    const token = signToken(newUser.id);
    return res.status(201).json({ token, user: toPublicProfile(newUser) });
  });

  // Login with Username + Password
  app.post('/api/auth/login', authRateLimit, (req, res) => {
    const username = sanitizeText(req.body?.username, 18);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = usersCache.find((u) => u.username.toLowerCase() === username.toLowerCase());
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Nom d\'utilisateur ou mot de passe incorrect.' });
    }
    const token = signToken(user.id);
    return res.json({ token, user: toPublicProfile(user) });
  });

  // Current profile
  app.get('/api/auth/me', (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });
    return res.json({ user: toPublicProfile(user) });
  });

  // Update Character Sheet & Avatar
  app.patch('/api/profile', (req, res) => {
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Non authentifié' });

    if (VALID_AVATARS.has(req.body?.avatarId)) user.avatarId = req.body.avatarId;
    if (typeof req.body?.title === 'string') user.title = sanitizeText(req.body.title, 28) || 'Sysadmin';
    if (typeof req.body?.bio === 'string') user.bio = sanitizeText(req.body.bio, 100);
    if (typeof req.body?.color === 'string' && CHAT_COLORS.includes(req.body.color)) {
      user.color = req.body.color;
    }
    if (VALID_SHELLS.has(req.body?.preferredShell)) user.preferredShell = req.body.preferredShell;

    saveUsersToDisk();

    // Update live lobby sprite immediately!
    const live = lobbyPlayers.get(user.id);
    if (live) {
      live.avatarId = user.avatarId;
      live.title = user.title;
      live.color = user.color;
      live.preferredShell = user.preferredShell;
      broadcast('lobby:snapshot', getLobbySnapshot());
    }

    return res.json({ user: toPublicProfile(user) });
  });

  // Create HTTP server & attach WebSocket Server on /ws
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

  // Heartbeat : ping toutes les 15 s, on ferme les sockets sans pong (Wi-Fi coupé, onglet fantôme).
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const w = ws as WebSocket & { isAlive?: boolean };
      if (w.isAlive === false) {
        w.terminate();
        continue;
      }
      w.isAlive = false;
      ws.ping();
    }
  }, 15_000);
  wss.on('close', () => clearInterval(heartbeat));

  wss.on('connection', (ws) => {
    const w = ws as WebSocket & { isAlive?: boolean };
    w.isAlive = true;
    ws.on('pong', () => {
      w.isAlive = true;
    });

    // Pas d'auth sous 5 s -> fermeture de la socket.
    const authDeadline = setTimeout(() => {
      if (!clients.has(ws)) {
        ws.close(4001, 'auth timeout');
      }
    }, 5_000);

    ws.on('message', (rawBuf) => {
      let msg: { event?: string; data?: Record<string, unknown> };
      try {
        msg = JSON.parse(rawBuf.toString('utf-8'));
      } catch {
        return;
      }

      if (msg.event === 'auth') {
        const uid = verifyToken(typeof msg.data?.token === 'string' ? msg.data.token : undefined);
        const user = uid ? usersCache.find((u) => u.id === uid) : null;
        if (!user) {
          ws.send(JSON.stringify({ event: 'auth:error', data: { error: 'Session invalide' } }));
          ws.close();
          return;
        }

        // Kick duplicate socket for same user if any
        for (const [otherWs, info] of clients.entries()) {
          if (info.userId === user.id && otherWs !== ws) {
            clients.delete(otherWs);
            otherWs.close();
          }
        }

        clearTimeout(authDeadline);
        clients.set(ws, {
          ws,
          userId: user.id,
          watchingBattle: false,
          lastChatAt: 0,
          lastMoveAt: 0,
        });

        // Place user in RPG lobby
        if (!lobbyPlayers.has(user.id)) {
          lobbyPlayers.set(user.id, {
            id: user.id,
            username: user.username,
            avatarId: user.avatarId,
            title: user.title,
            color: user.color,
            preferredShell: user.preferredShell,
            x: 160 + Math.round(Math.random() * 320),
            y: 295 + Math.round(Math.random() * 55),
            facing: 'up',
            seat: null,
          });
        }

        ws.send(JSON.stringify({ event: 'auth:ok', data: { user: toPublicProfile(user) } }));
        pushSystemChat(`${user.username} a rejoint le salon !`);
        broadcast('lobby:snapshot', getLobbySnapshot());
        return;
      }

      const client = clients.get(ws);
      if (!client) return;
      const player = lobbyPlayers.get(client.userId);
      if (!player) return;

      switch (msg.event) {
        case 'lobby:move': {
          if (player.seat !== null) return; // stand up first to walk
          const now = Date.now();
          if (now - client.lastMoveAt < 30) return;
          client.lastMoveAt = now;
          const nx = Number(msg.data?.x);
          const ny = Number(msg.data?.y);
          if (!Number.isFinite(nx) || !Number.isFinite(ny)) return;
          player.x = Math.max(36, Math.min(ROOM_W - 36, Math.round(nx)));
          player.y = Math.max(76, Math.min(ROOM_H - 36, Math.round(ny)));
          const f = msg.data?.facing;
          if (f === 'up' || f === 'down' || f === 'left' || f === 'right') player.facing = f;
          broadcast('lobby:player_moved', {
            id: player.id,
            x: player.x,
            y: player.y,
            facing: player.facing,
          });
          break;
        }

        case 'lobby:chat': {
          const now = Date.now();
          if (now - client.lastChatAt < 450) return;
          client.lastChatAt = now;
          const text = sanitizeText(msg.data?.text, 140);
          if (!text) return;

          const chatMsg: ChatMessage = {
            id: `msg-${now}-${Math.random().toString(36).slice(2, 6)}`,
            userId: player.id,
            username: player.username,
            color: player.color,
            text,
            timestamp: now,
          };
          chatHistory = [...chatHistory.slice(-49), chatMsg];
          player.bubbleText = text;
          player.bubbleUntil = now + 5500;
          broadcast('lobby:chat', chatMsg);
          broadcast('lobby:bubble', {
            id: player.id,
            text,
            until: player.bubbleUntil,
          });
          break;
        }

        case 'lobby:sit': {
          if (activeBattleRuntime) return;
          const desired = msg.data?.seat === 2 ? 2 : 1;
          if (desired === 1 && (!seats.seat1 || seats.seat1 === player.id)) {
            if (seats.seat2 === player.id) seats.seat2 = null;
            seats.seat1 = player.id;
            player.seat = 1;
            player.x = SEAT1_POS.x;
            player.y = SEAT1_POS.y;
            player.facing = 'right';
            broadcast('lobby:snapshot', getLobbySnapshot());
            checkSeatsAndTriggerCountdown();
          } else if (desired === 2 && (!seats.seat2 || seats.seat2 === player.id)) {
            if (seats.seat1 === player.id) seats.seat1 = null;
            seats.seat2 = player.id;
            player.seat = 2;
            player.x = SEAT2_POS.x;
            player.y = SEAT2_POS.y;
            player.facing = 'left';
            broadcast('lobby:snapshot', getLobbySnapshot());
            checkSeatsAndTriggerCountdown();
          }
          break;
        }

        case 'lobby:stand': {
          if (activeBattleRuntime) return;
          if (seats.seat1 === player.id) seats.seat1 = null;
          if (seats.seat2 === player.id) seats.seat2 = null;
          player.seat = null;
          player.y = 278;
          checkSeatsAndTriggerCountdown();
          broadcast('lobby:snapshot', getLobbySnapshot());
          break;
        }

        case 'lobby:start_bot': {
          if (activeBattleRuntime) return;
          // Seat player at PC #1 and spawn CPU Boss at PC #2 for instant match (still spectatable!)
          if (seats.seat2 === player.id) seats.seat2 = null;
          seats.seat1 = player.id;
          player.seat = 1;
          player.x = SEAT1_POS.x;
          player.y = SEAT1_POS.y;
          player.facing = 'right';

          const playerIsWin =
            player.preferredShell === 'windows' || player.preferredShell === 'windows_turbo';
          const playerIsTurbo =
            player.preferredShell === 'linux_turbo' || player.preferredShell === 'windows_turbo';

          const botPlayer: LobbyPlayer = playerIsWin
            ? {
                id: 'bot-cpu',
                username: 'LINUS_BOT',
                avatarId: 'linus',
                title: 'CAMP LINUX IA',
                color: '#4ade80',
                preferredShell: playerIsTurbo ? 'linux_turbo' : 'linux',
                x: SEAT2_POS.x,
                y: SEAT2_POS.y,
                facing: 'left',
                seat: 2,
                isBot: true,
              }
            : {
                id: 'bot-cpu',
                username: 'BILL_GATES_BOT',
                avatarId: 'gates',
                title: 'CAMP WINDOWS IA',
                color: '#60a5fa',
                preferredShell: playerIsTurbo ? 'windows_turbo' : 'windows',
                x: SEAT2_POS.x,
                y: SEAT2_POS.y,
                facing: 'left',
                seat: 2,
                isBot: true,
              };
          lobbyPlayers.set('bot-cpu', botPlayer);
          seats.seat2 = 'bot-cpu';
          startBattleNow(player, botPlayer);
          break;
        }

        case 'lobby:spectate': {
          client.watchingBattle = Boolean(msg.data?.watching);
          if (activeBattleRuntime) {
            activeBattleRuntime.state.spectatorCount = getSpectatorCount();
            broadcast('battle:state', activeBattleRuntime.state);
          }
          break;
        }

        case 'battle:typing': {
          if (!activeBattleRuntime) return;
          const side =
            activeBattleRuntime.state.p1.userId === player.id
              ? 'p1'
              : activeBattleRuntime.state.p2.userId === player.id
                ? 'p2'
                : null;
          if (!side) return;
          handleBattleTyping(activeBattleRuntime, side, String(msg.data?.text ?? ''));
          break;
        }

        case 'battle:execute': {
          if (!activeBattleRuntime) return;
          const side =
            activeBattleRuntime.state.p1.userId === player.id
              ? 'p1'
              : activeBattleRuntime.state.p2.userId === player.id
                ? 'p2'
                : null;
          if (!side) return;
          handleBattleExecute(
            activeBattleRuntime,
            side,
            String(msg.data?.text ?? '')
          );
          break;
        }

        case 'battle:leave': {
          if (!activeBattleRuntime) return;
          const isFighter =
            activeBattleRuntime.state.p1.userId === player.id ||
            activeBattleRuntime.state.p2.userId === player.id;
          if (isFighter) {
            cleanupBattle(`${player.username} a quitté le combat.`);
          } else {
            client.watchingBattle = false;
            activeBattleRuntime.state.spectatorCount = getSpectatorCount();
            broadcast('battle:state', activeBattleRuntime.state);
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      clearTimeout(authDeadline);
      const client = clients.get(ws);
      if (!client) return;
      clients.delete(ws);

      const player = lobbyPlayers.get(client.userId);
      if (player) {
        if (seats.seat1 === player.id) seats.seat1 = null;
        if (seats.seat2 === player.id) seats.seat2 = null;
        lobbyPlayers.delete(player.id);
        checkSeatsAndTriggerCountdown();

        if (
          activeBattleRuntime &&
          (activeBattleRuntime.state.p1.userId === player.id ||
            activeBattleRuntime.state.p2.userId === player.id)
        ) {
          cleanupBattle(`${player.username} s'est déconnecté en plein combat.`);
        } else {
          pushSystemChat(`${player.username} a quitté le salon.`);
          broadcast('lobby:snapshot', getLobbySnapshot());
        }
      }
    });
  });

  // Serve Vite in dev OR static dist/ in production (Coolify)
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Kernel Kombat II Multiplayer Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
