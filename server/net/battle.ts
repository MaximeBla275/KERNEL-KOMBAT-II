// Combat en ligne (v1) : runtime + délégation au moteur pur src/shared/combat/rules.ts.
import { createCpu } from '../../src/shared/combat/cpu.ts';
import {
  applyExecute,
  applyTyping,
  createBattle,
  tick as tickRules,
  type BattleEvent,
  type BattleState,
  type RulesResult,
} from '../../src/shared/combat/rules.ts';
import type { CommandOS, StageId } from '../../src/types/game.ts';
import type {
  ChatMessage,
  LobbyPlayer,
  LobbySnapshot,
  NetBattleAttackEvent,
  NetBattleFighter,
  NetBattleState,
} from '../../src/types/multiplayer.ts';
import { getUsers, sanitizeText, saveUsersToDisk, VALID_STAGES } from '../store/users.ts';
import {
  broadcast,
  getChatHistory,
  getSpectatorCount,
  lobbyPlayers,
  pushSystemChat,
  seats,
  clients,
} from './state.ts';

interface ServerBattleRuntime {
  matchId: string;
  stageId: StageId;
  /** Moteur de règles pur (src/shared/combat/rules.ts) : le serveur fait autorité via lui. */
  rules: BattleState;
  p1UserId: string;
  p2UserId: string;
  p1FirstTypeAt: number | null;
  p2FirstTypeAt: number | null;
  timerInterval: NodeJS.Timeout | null;
  botInterval: NodeJS.Timeout | null;
  botTargetCmd: string;
  botTypedLen: number;
  botWaitUntil: number;
  endTimeout: NodeJS.Timeout | null;
}

export let activeBattleRuntime: ServerBattleRuntime | null = null;
let statsDirty = false; // stats modifiées en mémoire, écrites sur disque en fin de match

export function getActiveBattleRuntime(): ServerBattleRuntime | null {
  return activeBattleRuntime;
}

let countdownSec: number | null = null;
let countdownInterval: NodeJS.Timeout | null = null;

function clearCountdown() {
  if (countdownInterval) {
    clearInterval(countdownInterval);
    countdownInterval = null;
  }
  countdownSec = null;
}

export function getLobbySnapshot(): LobbySnapshot {
  return {
    players: Array.from(lobbyPlayers.values()),
    chat: getChatHistory().slice(-45),
    seats: { ...seats },
    countdownSec,
    activeBattle: activeBattleRuntime ? toNetState(activeBattleRuntime) : null,
  };
}

export function cleanupBattle(announce?: string) {
  if (!activeBattleRuntime) return;
  if (activeBattleRuntime.timerInterval) clearInterval(activeBattleRuntime.timerInterval);
  if (activeBattleRuntime.botInterval) clearInterval(activeBattleRuntime.botInterval);
  if (activeBattleRuntime.endTimeout) clearTimeout(activeBattleRuntime.endTimeout);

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

/* ---- Conversion état interne (rules) -> état réseau (v1, inchangé côté client) ---- */

function toNetFighter(runtime: ServerBattleRuntime, side: 'p1' | 'p2'): NetBattleFighter {
  const userId = side === 'p1' ? runtime.p1UserId : runtime.p2UserId;
  const player = lobbyPlayers.get(userId);
  const f = runtime.rules[side];
  return {
    userId,
    username: player?.username ?? '?',
    avatarId: f.fighterId,
    color: player?.color ?? '#ffffff',
    shell: f.shell,
    hp: f.hp,
    maxHp: f.maxHp,
    superMeter: f.super,
    chainCount: f.chain,
    overheatUntil: f.overheatUntil,
    overheatDuration: f.fighterId === 'arch' ? 2100 : 2800,
    shieldCharges: f.shield,
    roundsWon: f.rounds,
    livePrompt: f.prompt,
    isBot: player?.isBot,
  };
}

export function toNetState(runtime: ServerBattleRuntime): NetBattleState {
  const st = runtime.rules;
  return {
    matchId: runtime.matchId,
    stageId: runtime.stageId,
    round: st.round,
    timerSec: st.timerSec,
    phase: st.phase,
    bannerText: st.banner,
    winnerSide: st.winnerSide,
    p1: toNetFighter(runtime, 'p1'),
    p2: toNetFighter(runtime, 'p2'),
    spectatorCount: getSpectatorCount(),
  };
}

export function sideOfUser(runtime: ServerBattleRuntime, userId: string): 'p1' | 'p2' | null {
  if (runtime.p1UserId === userId) return 'p1';
  if (runtime.p2UserId === userId) return 'p2';
  return null;
}

function broadcastBattleEvent(runtime: ServerBattleRuntime, ev: BattleEvent) {
  if (ev.k === 'jab') {
    const base = { matchId: runtime.matchId, attacker: ev.side === 'p1' ? ('p1' as const) : ('p2' as const) };
    broadcast('battle:attack', {
      ...base,
      isLiveJab: true,
      valid: true,
      command: runtime.rules[ev.side].prompt,
      moveName: 'LIVE TOKEN',
      domain: ev.domain,
      os: ev.os,
      stars: 1 as const,
      damage: ev.dmg,
      heal: 0,
      grantsShield: false,
      isSuperCombo: false,
      totalTokens: ev.tokens,
    } satisfies NetBattleAttackEvent);
  } else if (ev.k === 'hit') {
    const base = { matchId: runtime.matchId, attacker: ev.side === 'p1' ? ('p1' as const) : ('p2' as const) };
    broadcast('battle:attack', {
      ...base,
      isLiveJab: false,
      valid: true,
      command: ev.cmd,
      moveName: ev.move,
      domain: ev.domain,
      os: ev.os,
      stars: ev.stars,
      damage: ev.dmg,
      heal: ev.heal,
      grantsShield: ev.shield,
      isSuperCombo: ev.superCombo,
      totalTokens: ev.tokens,
    } satisfies NetBattleAttackEvent);
  } else if (ev.k === 'syntax') {
    const base = { matchId: runtime.matchId, attacker: ev.side === 'p1' ? ('p1' as const) : ('p2' as const) };
    broadcast('battle:attack', {
      ...base,
      isLiveJab: false,
      valid: false,
      command: ev.cmd,
      moveName: 'SYNTAX ERR',
      domain: 'text' as const,
      os: 'linux' as const,
      stars: 1 as const,
      damage: 0,
      heal: 0,
      grantsShield: false,
      isSuperCombo: false,
      totalTokens: 0,
      errorReason: ev.reason,
    } satisfies NetBattleAttackEvent);
  }
}

function onMatchOver(runtime: ServerBattleRuntime, winner: 'p1' | 'p2' | 'draw') {
  if (runtime.endTimeout) return;
  let msg = '🤝 Match nul !';
  if (winner !== 'draw') {
    const wId = winner === 'p1' ? runtime.p1UserId : runtime.p2UserId;
    const lId = winner === 'p1' ? runtime.p2UserId : runtime.p1UserId;
    const wUser = getUsers().find((u) => u.id === wId);
    const lUser = getUsers().find((u) => u.id === lId);
    if (wUser) wUser.wins += 1;
    if (lUser) lUser.losses += 1;
    statsDirty = true;
    const wName = lobbyPlayers.get(wId)?.username ?? '?';
    const lName = lobbyPlayers.get(lId)?.username ?? '?';
    msg = `🏆 ${wName} a remporté le combat contre ${lName} !`;
  }
  runtime.endTimeout = setTimeout(() => {
    if (activeBattleRuntime === runtime) cleanupBattle(msg);
  }, 3200);
}

function handleRulesResult(runtime: ServerBattleRuntime, res: RulesResult) {
  for (const ev of res.events) {
    broadcastBattleEvent(runtime, ev);
    if (ev.k === 'match') onMatchOver(runtime, ev.winner);
  }
  broadcast('battle:state', toNetState(runtime));
}

export function startBattleNow(p1: LobbyPlayer, p2: LobbyPlayer) {
  clearCountdown();
  if (activeBattleRuntime) cleanupBattle();

  const stageId = VALID_STAGES[Math.floor(Math.random() * VALID_STAGES.length)];
  const now = Date.now();
  const rules = createBattle(
    { fighterId: p1.avatarId, shell: p1.preferredShell },
    { fighterId: p2.avatarId, shell: p2.preferredShell },
    { now }
  );

  const runtime: ServerBattleRuntime = {
    matchId: `match-${now}`,
    stageId,
    rules,
    p1UserId: p1.id,
    p2UserId: p2.id,
    p1FirstTypeAt: null,
    p2FirstTypeAt: null,
    timerInterval: null,
    botInterval: null,
    botTargetCmd: '',
    botTypedLen: 0,
    botWaitUntil: now + 1400,
    endTimeout: null,
  };
  activeBattleRuntime = runtime;

  pushSystemChat(`⚔️ COMBAT LANCÉ : ${p1.username} VS ${p2.username} ! Cliquez sur la table pour regarder !`);
  broadcast('battle:start', toNetState(runtime));
  broadcast('lobby:snapshot', getLobbySnapshot());

  // Clear intro banner after 1.5s
  setTimeout(() => {
    if (activeBattleRuntime === runtime && runtime.rules.phase === 'FIGHT') {
      runtime.rules.banner = null;
      broadcast('battle:state', toNetState(runtime));
    }
  }, 1500);

  // Chrono + transitions de rounds : tick() du moteur pur, 1 fois par seconde.
  runtime.timerInterval = setInterval(() => {
    if (activeBattleRuntime !== runtime) return;
    handleRulesResult(runtime, tickRules(runtime.rules, Date.now()));
  }, 1000);

  // Bot IA (niveau sysadmin) : tape caractère par caractère via le moteur partagé.
  if (p2.isBot) {
    const brain = createCpu('sysadmin', rules.p2.shell);
    runtime.botInterval = setInterval(() => {
      if (activeBattleRuntime !== runtime) return;
      if (runtime.rules.phase !== 'FIGHT') return;
      const nowB = Date.now();
      if (runtime.rules.p2.overheatUntil > nowB) return;
      if (!runtime.botTargetCmd) {
        if (nowB < runtime.botWaitUntil) return;
        runtime.botTargetCmd = brain.pickCommand(Math.random);
        runtime.botTypedLen = 0;
      } else {
        runtime.botTypedLen += 1;
        handleBattleTyping(runtime, 'p2', runtime.botTargetCmd.slice(0, runtime.botTypedLen));
        if (runtime.botTypedLen >= runtime.botTargetCmd.length) {
          const full = runtime.botTargetCmd;
          runtime.botTargetCmd = '';
          runtime.botTypedLen = 0;
          handleBattleExecute(runtime, 'p2', full);
          runtime.botWaitUntil = Date.now() + brain.nextPauseMs(Math.random);
        }
      }
    }, 140);
  }
}

export function handleBattleTyping(runtime: ServerBattleRuntime, side: 'p1' | 'p2', rawText: string) {
  const now = Date.now();
  const clean = sanitizeText(rawText, 120);
  // Durée de frappe mesurée par le serveur : heure du 1er battle:typing non vide.
  if (clean.length > 0) {
    if (side === 'p1' && runtime.p1FirstTypeAt === null) runtime.p1FirstTypeAt = now;
    if (side === 'p2' && runtime.p2FirstTypeAt === null) runtime.p2FirstTypeAt = now;
  }
  handleRulesResult(runtime, applyTyping(runtime.rules, side, rawText, now));
}

export function handleBattleExecute(runtime: ServerBattleRuntime, side: 'p1' | 'p2', rawText: string) {
  const now = Date.now();
  const firstTypeAt = side === 'p1' ? runtime.p1FirstTypeAt : runtime.p2FirstTypeAt;
  const typingDurationMs = firstTypeAt !== null ? now - firstTypeAt : undefined;
  if (side === 'p1') runtime.p1FirstTypeAt = null;
  else runtime.p2FirstTypeAt = null;

  const res = applyExecute(runtime.rules, side, rawText, now, typingDurationMs);

  // Stat commandsRun sur les coups valides (en memoire, persistee en fin de match).
  if (res.events.some((e) => e.k === 'hit')) {
    const userId = side === 'p1' ? runtime.p1UserId : runtime.p2UserId;
    const u = getUsers().find((x) => x.id === userId);
    if (u) {
      u.commandsRun += 1;
      statsDirty = true;
    }
  }

  handleRulesResult(runtime, res);
}

export function checkSeatsAndTriggerCountdown() {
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
