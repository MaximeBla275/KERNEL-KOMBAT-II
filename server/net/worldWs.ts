// Câblage WebSocket du monde v2 (D4) : hello/welcome, room:move, room:door, deltas 10 Hz par salle.
// Réutilise les schémas D1 (parseClientMessage) et le lecteur Tiled D3 (world.ts / mapData.ts).
// Le client se connecte sur le même /ws du même domaine ; la v1 (lobby) reste routée à part.
// Pas de chat dans ce lot (room:chat -> error DENIED).
import type { WebSocket } from 'ws';
import { PROTOCOL_VERSION } from '../../src/shared/protocol/version.ts';
import { parseClientMessage } from '../../src/shared/protocol/messages.ts';
import type { ClientMessage } from '../../src/shared/protocol/messages.ts';
import { getWorld, resetWorldForTests, type World } from '../world/world.ts';
import {
  getTableManager,
  initTableManager,
  resetTableManagerForTests,
  type TableEmit,
  type TableManager,
  type TableManagerOptions,
} from '../tables/tableManager.ts';
import { getUsers, sanitizeText, toPublicProfile, verifyToken, type StoredUser } from '../store/users.ts';
import { normalizeDisplayName, normalizePlayerAvatarId } from '../../src/shared/playerAvatars.ts';
import { getNpcService, npcIsNearby } from '../npc/npcService.ts';
import { ignoreFromMenu, reportFromMenu } from '../moderation/messages.ts';
import { banMessage, ignores, moderateChat, viewFor, welcomeUser } from '../moderation/service.ts';
import { CLOSE_BANNED, registerTransport } from '../moderation/transports.ts';

export const WORLD_ENTRY_ROOM = 'central_hall'; // Root Café
const MAX_MSG_PER_SEC = 30; // PROTOCOLE_V2.md § 1

/**
 * Propage un profil édité (nom du personnage / avatar de salon) vers le monde v2 :
 * joueur connecté -> champs mis à jour + snapshot rediffusé à sa salle.
 */
export function refreshWorldUser(user: StoredUser): void {
  const world = getWorld();
  const p = world.getPlayer(user.id);
  if (!p) return;
  const before = { name: p.user.displayName, avatar: p.user.playerAvatar };
  world.updateUser(user.id, {
    name: user.username,
    displayName: normalizeDisplayName(user.displayName, user.username),
    playerAvatar: normalizePlayerAvatarId(user.playerAvatarId),
    avatar: user.avatarId,
    color: user.color,
    title: user.title,
  });
  broadcastRoom(world, p.roomId, 'room:snapshot', world.snapshot(p.roomId));
  if (before.name === p.user.displayName && before.avatar === p.user.playerAvatar) return;
  broadcastRoom(world, p.roomId, 'world:notice', {
    text: `${normalizeDisplayName(user.displayName, user.username)} a changé de nom ou d'avatar`,
  }, user.id);
}
const MAX_VIOLATIONS_10S = 3;
const DELTA_HZ = 10;

interface V2Session {
  userId: string;
  stamps: number[]; // horodatages des derniers messages (fenêtre 1 s)
  violations: number[]; // horodatages des dépassements (fenêtre 10 s)
  chatStamps?: number[]; // fenêtre 1 s pour le chat (2/s)
}

const sessions = new Map<WebSocket, V2Session>();
let deltaTimer: ReturnType<typeof setInterval> | null = null;

/** D5 : émissions du TableManager vers les sockets v2 (câblage réseau). */
const tableEmit: TableEmit = {
  sendToUser(userId, t, d) {
    for (const [ws, session] of sessions) {
      if (session.userId === userId && ws.readyState === ws.OPEN) send(ws, t, d);
    }
  },
  broadcastRoom(roomId, t, d) {
    broadcastRoom(getWorld(), roomId, t, d);
  },
  removePlayer(userId) {
    removeFromWorld(getWorld(), userId);
  },
};

/** TableManager singleton, (ré)initialisé si le monde a été rechargé (tests). */
function getTables(): TableManager {
  const world = getWorld();
  const mgr = getTableManager();
  if (mgr && mgr.world === world) return mgr;
  return initTableManager(world, tableEmit);
}

function send(ws: WebSocket, t: string, d: unknown): void {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify({ t, d }));
  }
}

function sendError(ws: WebSocket, code: 'AUTH' | 'PROTOCOL' | 'RATE' | 'INVALID' | 'DENIED', msg: string, s?: number): void {
  send(ws, 'error', { code, msg, ...(s !== undefined ? { s } : {}) });
}

/** Diffuse à tous les clients v2 dont le joueur est dans la salle, sauf à ceux qui ignorent `authorId`. */
function broadcastRoom(world: World, roomId: string, t: string, d: unknown, authorId?: string): void {
  const payload = JSON.stringify({ t, d });
  for (const [ws, session] of sessions) {
    if (ws.readyState !== ws.OPEN) continue;
    const p = world.getPlayer(session.userId);
    if (!p || p.roomId !== roomId) continue;
    if (authorId !== undefined && ignores(session.userId, authorId)) continue;
    const view = viewFor(session.userId, t, d); // sans les messages des joueurs ignorés
    if (view !== undefined) ws.send(view === d ? payload : JSON.stringify({ t, d: view }));
  }
}

registerTransport('v2', {
  sockets: () => [...sessions].map(([ws, session]) => [ws, session.userId] as const),
  notice: (ws, notice) => send(ws, 'mod:notice', notice),
  state: (ws, state) => send(ws, 'mod:state', state),
  history(userId) {
    const world = getWorld();
    const roomId = world.getPlayer(userId)?.roomId;
    return roomId === undefined ? null : {
      room: roomId,
      messages: (world.chatLog.get(roomId) ?? []).map((m) => ({ at: m.timestamp, userId: m.userId, username: m.username, text: m.text })),
    };
  },
  renamed: refreshWorldUser,
});

function checkRate(session: V2Session, now: number): 'ok' | 'rate' | 'kick' {
  session.stamps = session.stamps.filter((t) => now - t < 1000);
  session.stamps.push(now);
  if (session.stamps.length <= MAX_MSG_PER_SEC) return 'ok';
  session.violations = session.violations.filter((t) => now - t < 10_000);
  session.violations.push(now);
  return session.violations.length >= MAX_VIOLATIONS_10S ? 'kick' : 'rate';
}

/**
 * Tente de traiter un message brut comme message v2.
 * Retourne true si c'était un message v2 (traité ou rejeté), false sinon (laisser la v1 gérer).
 */
export function handleV2Message(ws: WebSocket, raw: string): boolean {
  const parsed = parseClientMessage(raw);
  if (!parsed.ok) {
    // hello mal formé (ex. mauvaise version) : on répond PROTOCOL si c'est bien un hello
    try {
      const obj = JSON.parse(raw) as { t?: unknown };
      if (obj && obj.t === 'hello') {
        sendError(ws, 'PROTOCOL', 'hello invalide (schéma ou version de protocole)');
        ws.close(4002, 'protocol version');
        return true;
      }
    } catch { /* JSON illisible -> on laisse la v1 ignorer */ }
    return false;
  }
  const msg: ClientMessage = parsed.msg;
  const now = Date.now();
  const session = sessions.get(ws);

  if (!session) {
    if (msg.t !== 'hello') {
      sendError(ws, 'PROTOCOL', 'premier message attendu: hello');
      ws.close(4000, 'protocol');
      return true;
    }
    const hello = msg.d as { token: string; protocol: number; resume: boolean };
    if (hello.protocol !== PROTOCOL_VERSION) {
      sendError(ws, 'PROTOCOL', `protocole ${String(hello.protocol)} non supporté (attendu ${PROTOCOL_VERSION})`);
      ws.close(4002, 'protocol version');
      return true;
    }
    const uid = verifyToken(hello.token);
    const user = uid ? getUsers().find((u) => u.id === uid) : null;
    if (!user) {
      sendError(ws, 'AUTH', 'Session invalide');
      ws.close(4001, 'auth');
      return true;
    }
    const banned = banMessage(user.id, now);
    if (banned) {
      send(ws, 'mod:notice', { kind: 'ban', text: banned });
      sendError(ws, 'AUTH', banned.slice(0, 200));
      ws.close(CLOSE_BANNED, 'ban');
      return true;
    }
    // dédoublonne : une autre socket v2 du même user est fermée
    for (const [otherWs, other] of sessions) {
      if (other.userId === user.id && otherWs !== ws) {
        send(otherWs, 'error', { code: 'REPLACED', msg: 'Reconnexion depuis un autre onglet' });
        // D6 : en plein duel, le nouvel onglet reprend la place sans coupure ; sinon l'ancien
        // onglet quitte le monde comme à une fermeture (siège rendu, pas de double en salle)
        if (getTables().battleStateFor(user.id)) sessions.delete(otherWs);
        else handleV2Close(otherWs);
        otherWs.close(4003, 'replaced');
      }
    }
    const world = getWorld();
    // D6 : un combattant retrouve sa salle, sa place et son siège, quel que soit `resume`
    const resumed = getTables().reconnect(user.id, now);
    const player = resumed ?? world.addPlayer(
      {
        id: user.id,
        name: user.username,
        avatar: user.avatarId,
        color: user.color,
        title: user.title,
        displayName: normalizeDisplayName(user.displayName, user.username),
        playerAvatar: normalizePlayerAvatarId(user.playerAvatarId),
      },
      WORLD_ENTRY_ROOM,
      now
    );
    sessions.set(ws, { userId: user.id, stamps: [now], violations: [] });
    send(ws, 'welcome', {
      user: toPublicProfile(user),
      serverTime: now,
      roomId: player.roomId,
      battle: getTables().battleStateFor(user.id), // reprise d'un combat en cours (resume)
    });
    send(ws, 'room:snapshot', viewFor(user.id, 'room:snapshot', world.snapshot(player.roomId)));
    welcomeUser(user, now);
    getTables().sendPauseTo(user.id); // adversaire coupé : délai restant pour ce nouvel onglet
    if (resumed) return true; // jamais parti de la salle : rien à annoncer
    broadcastRoom(world, player.roomId, 'room:enter', world.snapshot(player.roomId).players.find((p) => p.id === user.id));
    broadcastRoom(world, player.roomId, 'world:notice', {
      text: `${normalizeDisplayName(user.displayName, user.username)} a rejoint la salle`,
    }, user.id);
    return true;
  }

  const rate = checkRate(session, now);
  if (rate === 'kick') {
    sendError(ws, 'RATE', 'Trop de messages : déconnexion');
    ws.close(4029, 'rate limit');
    return true;
  }
  if (rate === 'rate') {
    sendError(ws, 'RATE', 'Trop de messages, ralentissez', msg.s);
    return true;
  }

  const world = getWorld();
  switch (msg.t) {
    case 'room:move': {
      const d = msg.d as { x: number; y: number; dir: 'up' | 'down' | 'left' | 'right'; run: boolean };
      const r = world.movePlayer(session.userId, d.x, d.y, d.dir, d.run, now);
      if (r.status === 'corrected') {
        send(ws, 'room:correct', r.correct);
      }
      return true;
    }
    case 'room:door': {
      const d = msg.d as { doorId: string };
      // D5 : on ne change pas de salle depuis un siège (se lever d'abord)
      const pDoor = world.getPlayer(session.userId);
      if (pDoor?.seat) {
        sendError(ws, 'DENIED', 'Se lever de la table avant de passer la porte', msg.s);
        return true;
      }
      const r = world.tryDoor(session.userId, d.doorId, now);
      if (!r.ok) {
        sendError(ws, 'INVALID', r.reason ?? 'porte invalide', msg.s);
        return true;
      }
      // quitte l'ancienne salle, snapshot de la nouvelle
      broadcastRoom(world, r.from!, 'room:leave', { id: session.userId });
      const p = world.getPlayer(session.userId);
      send(ws, 'room:snapshot', viewFor(session.userId, 'room:snapshot', world.snapshot(r.to!)));
      if (p) {
        broadcastRoom(world, r.to!, 'room:enter', world.snapshot(r.to!).players.find((pl) => pl.id === session.userId));
      }
      return true;
    }
    case 'room:chat': {
      const d = msg.d as { text: string };
      const raw = sanitizeText(d.text, 140);
      const p = world.getPlayer(session.userId);
      if (!raw || !p) return true;
      // limite 2 msg/s
      session.chatStamps = (session.chatStamps ?? []).filter((t) => now - t < 1000);
      if (session.chatStamps.length >= 2) {
        sendError(ws, 'RATE', 'Chat trop rapide', msg.s);
        return true;
      }
      session.chatStamps.push(now);
      const text = moderateChat(session.userId, raw, now); // commande, muet, filtres
      if (text === null) return true;
      const entry = {
        id: `c-${now}-${Math.random().toString(36).slice(2, 8)}`,
        userId: session.userId,
        username: p.user.name,
        displayName: p.user.displayName,
        color: p.user.color,
        text,
        timestamp: now,
      };
      world.addChat(p.roomId, entry);
      broadcastRoom(world, p.roomId, 'room:chat', entry);
      return true;
    }
    case 'table:sit': {
      const d = msg.d as { tableId: string; side: 1 | 2 };
      // D5 : validation serveur (proximité, salle, phase) avant d'occuper le siège
      const check = getTables().checkSit(session.userId, d.tableId, d.side === 2 ? 2 : 1);
      const ok = check.ok && world.sitPlayer(session.userId, d.tableId, d.side === 2 ? 2 : 1);
      if (!ok) {
        sendError(ws, 'DENIED', check.ok ? 'Siège occupé ou table inconnue' : (check.reason ?? 'Assise impossible'), msg.s);
      } else {
        // le siège est dans le snapshot (pas dans les deltas) : on rediffuse la salle
        const p = world.getPlayer(session.userId);
        if (p) broadcastRoom(world, p.roomId, 'room:snapshot', world.snapshot(p.roomId));
      }
      if (ok) getTables().afterSeatChange(session.userId, d.tableId, now); // D5 : phase + table:update
      return true;
    }
    case 'table:stand': {
      // D5 : pas de table:stand en plein combat (l'abandon passe par battle:forfeit)
      const deny = getTables().standDenyReason(session.userId);
      if (deny) {
        sendError(ws, 'DENIED', deny, msg.s);
        return true;
      }
      const p = world.getPlayer(session.userId);
      const seatTableId = p?.seat?.tableId ?? null;
      world.standPlayer(session.userId);
      if (p) broadcastRoom(world, p.roomId, 'room:snapshot', world.snapshot(p.roomId));
      // D5 : annule un compte à rebours en cours, libère la place
      getTables().afterSeatChange(session.userId, seatTableId, now);
      return true;
    }
    case 'table:queue': {
      const d = msg.d as { tableId: string; join: boolean };
      const r = getTables().setQueue(session.userId, d.tableId, d.join);
      if (!r.ok) sendError(ws, 'DENIED', r.reason ?? 'File indisponible', msg.s);
      return true;
    }
    case 'table:watch': {
      const d = msg.d as { tableId: string; watch: boolean };
      const r = getTables().setWatch(session.userId, d.tableId, d.watch, now);
      if (!r.ok) sendError(ws, 'DENIED', r.reason ?? 'Spectateur impossible', msg.s);
      return true;
    }
    case 'table:bot': {
      // pas de table bot dans ce lot
      sendError(ws, 'DENIED', 'Pas de table bot dans ce lot', msg.s);
      return true;
    }
    case 'battle:type': {
      const d = msg.d as { text: string };
      getTables().battleType(session.userId, String(d.text ?? ''), now);
      return true;
    }
    case 'battle:exec': {
      const d = msg.d as { text: string };
      getTables().battleExec(session.userId, String(d.text ?? ''), now);
      return true;
    }
    case 'battle:forfeit': {
      const r = getTables().battleForfeit(session.userId, now);
      if (!r.ok) sendError(ws, 'DENIED', r.reason ?? 'Pas en combat', msg.s);
      return true;
    }
    case 'battle:rematch': {
      const d = msg.d as { want: boolean };
      const r = getTables().rematch(session.userId, Boolean(d.want), now);
      if (!r.ok) sendError(ws, 'DENIED', r.reason ?? 'Revanche indisponible', msg.s);
      return true;
    }
    case 'npc:talk': {
      // Lot C : texte adressé volontairement au PNJ -> réponse (LLM désactivé par défaut, sinon réplique locale)
      const d = msg.d as { npcId: string; text: string };
      const player = world.getPlayer(session.userId);
      if (!player || !npcIsNearby(player, world.mapOf(player.roomId).npcs, d.npcId)) {
        sendError(ws, 'DENIED', 'Approche-toi de ce personnage pour lui parler.', msg.s);
        return true;
      }
      const roomId = player.roomId;
      void getNpcService()
        .talk(session.userId, d.npcId, d.text, now)
        .then((reply) => {
          if (sessions.get(ws) !== session || world.getPlayer(session.userId)?.roomId !== roomId) return;
          if (!reply.ok) {
            const msg2 =
              reply.error === 'RATE'
                ? 'Le PNJ a besoin de souffler 5 s entre deux répliques.'
                : reply.error === 'QUOTA'
                  ? 'Quota de discussion atteint pour l’instant — réessaie plus tard.'
                  : 'PNJ inconnu.';
            sendError(ws, reply.error === 'RATE' ? 'RATE' : 'DENIED', msg2, msg.s);
            return;
          }
          send(ws, 'npc:say', { npcId: d.npcId, text: reply.text, generated: reply.generated });
        })
        .catch(() => {
          if (sessions.get(ws) === session) sendError(ws, 'DENIED', 'Le personnage ne peut pas répondre pour le moment.', msg.s);
        });
      return true;
    }
    case 'mod:ignore': {
      ignoreFromMenu(session.userId, msg.d as Parameters<typeof ignoreFromMenu>[1], now);
      return true;
    }
    case 'mod:report': {
      reportFromMenu(session.userId, msg.d as Parameters<typeof reportFromMenu>[1], now);
      return true;
    }
    default:
      sendError(ws, 'DENIED', `Message non géré dans cette démo: ${msg.t}`, msg.s);
      return true;
  }
}

/** Retire un joueur du monde et prévient sa salle. */
function removeFromWorld(world: World, userId: string): void {
  getTables().dropSpectator(userId);
  const leaving = world.getPlayer(userId);
  const removed = world.removePlayer(userId);
  if (removed) {
    broadcastRoom(world, removed.roomId, 'room:leave', { id: userId });
    broadcastRoom(world, removed.roomId, 'world:notice', {
      text: `${leaving?.user.displayName ?? 'Un joueur'} s'est déconnecté de la salle`,
    }, userId);
  }
}

/** Appelé à la fermeture de la socket : retire le joueur du monde. Retourne true si c'était une session v2. */
export function handleV2Close(ws: WebSocket): boolean {
  const session = sessions.get(ws);
  if (!session) return false;
  sessions.delete(ws);
  // D6 : coupure en plein combat -> pause, le joueur garde sa place le temps de revenir
  if (getTables().disconnect(session.userId, Date.now())) return true;
  const world = getWorld();
  const leaving = world.getPlayer(session.userId);
  // D5 : libère le siège éventuel (annule un compte à rebours)
  const seatTableId = leaving?.seat?.tableId ?? null;
  if (leaving?.seat) world.standPlayer(session.userId);
  if (seatTableId) getTables().afterSeatChange(session.userId, seatTableId, Date.now());
  removeFromWorld(world, session.userId);
  return true;
}

/** Joueurs connectés au monde v2 et présence d'un duel de table, pour /api/health. */
export function worldLiveState(): { userIds: string[]; matchActive: boolean } {
  const userIds = [...sessions.values()].map((session) => session.userId);
  if (userIds.length === 0) return { userIds, matchActive: false };
  const tables = getTables();
  const matchActive = [...getWorld().maps.values()].some((map) =>
    map.tables.some(({ tableId }) => ['FIGHT', 'PAUSED'].includes(tables.viewExtra(tableId)?.phase ?? '')));
  return { userIds, matchActive };
}

/** Boucle de diffusion des deltas par salle (10 Hz). */
export function startWorldDeltaLoop(): void {
  if (deltaTimer) return;
  deltaTimer = setInterval(() => {
    const world = getWorld();
    const deltas = world.takeDeltas();
    for (const [roomId, players] of deltas) {
      if (players.length === 0) continue;
      broadcastRoom(world, roomId, 'room:delta', {
        p: players.map((p) => [p.id, p.x, p.y, p.dir, p.anim] as [string, number, number, string, string]),
      });
    }
    // anti "marche dans le vide" : un joueur sans mouvement depuis 1,5 s passe en idle
    world.sweepIdle(Date.now());
    // D5 : fait avancer les tables (compte à rebours, chrono de combat, fenêtre de résultat)
    getTables().tick(Date.now());
  }, 1000 / DELTA_HZ);
  deltaTimer.unref?.();
}

/**
 * Session révoquée (mot de passe changé, compte supprimé) : le joueur quitte le monde tout de suite,
 * sans attendre que son navigateur réponde à la fermeture.
 */
export function closeWorldSockets(userId: string): void {
  for (const [ws, session] of sessions) {
    if (session.userId !== userId) continue;
    sendError(ws, 'AUTH', 'Session invalide');
    ws.close(4001, 'auth');
    handleV2Close(ws);
    setTimeout(() => ws.terminate(), 2_000).unref();
  }
}

/** Pour les tests : réinitialise le monde, le gestionnaire de tables et les sessions. */
export function resetWorldStateForTests(tableOptions?: TableManagerOptions): void {
  sessions.clear();
  resetWorldForTests();
  resetTableManagerForTests(tableOptions);
}
