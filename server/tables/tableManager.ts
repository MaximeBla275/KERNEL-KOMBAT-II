// D5 — état des tables du monde v2 et machine à états (ARCHITECTURE.md § 4.3) :
//   Libre -> UnAssis -> CompteARebours -> Combat -> Resultat -> (revanche | libre)
// Logique pure et testable : aucun WebSocket ici, le câblage est dans worldWs.ts
// via l'interface TableEmit. Le temps est toujours passé en paramètre (tick(now)).
// Le combat lui-même est délégué à TableBattle (battleRuntime.ts) qui enveloppe
// le moteur pur src/shared/combat/rules.ts — un seul moteur de règles.
import type { World, TableViewData } from '../world/world.ts';
import type { TableDef } from '../world/mapData.ts';
import { TableBattle, type FighterInfo, type V2BattleState, type V2BattleEvent, type V2Side } from './battleRuntime.ts';
import { getUsers, saveUsersToDisk, VALID_STAGES } from '../store/users.ts';
import type { BattleOptions } from '../../src/shared/combat/rules.ts';
import type { StageId } from '../../src/types/game.ts';

/** Câblage réseau fourni par worldWs.ts (pas d'import ws ici). */
export interface TableEmit {
  sendToUser(userId: string, t: string, d: unknown): void;
  broadcastRoom(roomId: string, t: string, d: unknown): void;
}

export interface TableManagerOptions {
  countdownMs?: number; // défaut 3000 (3-2-1)
  resultMs?: number; // fenêtre de revanche après battle:end, défaut 20000
  battleOptions?: BattleOptions; // surcharge pour les tests (HP/rounds plus courts)
}

export const COUNTDOWN_MS = 3000;
export const RESULT_MS = 20_000;
/** Rayon d'assise autour du siège (px). Le client déclenche à ≤ 110 px du centre
 * de la table (PROTOCOLE_V2.md § 4) : on accepte aussi cette zone pour rester cohérent. */
export const SIT_SEAT_PX = 48;
export const SIT_TABLE_PX = 110;

export type TablePhase = 'FREE' | 'WAITING' | 'COUNTDOWN' | 'FIGHT' | 'RESULT';

interface TableRuntime {
  tableId: string;
  phase: TablePhase;
  countdownEndsAt: number;
  countdownValue: number | null; // dernière valeur diffusée (reprise dans les snapshots)
  lastCountdownSent: number | null;
  resultEndsAt: number;
  battle: TableBattle | null;
  lastBattleTickAt: number;
  rematch: Set<string>;
  spectators: Set<string>;
}

export class TableManager {
  private readonly tables = new Map<string, TableRuntime>();
  private readonly countdownMs: number;
  private readonly resultMs: number;
  private readonly battleOptions?: BattleOptions;

  constructor(
    readonly world: World,
    private readonly emit: TableEmit,
    options: TableManagerOptions = {}
  ) {
    this.countdownMs = options.countdownMs ?? COUNTDOWN_MS;
    this.resultMs = options.resultMs ?? RESULT_MS;
    this.battleOptions = options.battleOptions;
    for (const map of world.maps.values()) {
      for (const t of map.tables) {
        this.tables.set(t.tableId, {
          tableId: t.tableId,
          phase: 'FREE',
          countdownEndsAt: 0,
          countdownValue: null,
          lastCountdownSent: null,
          resultEndsAt: 0,
          battle: null,
          lastBattleTickAt: 0,
          rematch: new Set(),
          spectators: new Set(),
        });
      }
    }
  }

  /* ---------- helpers ---------- */

  roomOf(tableId: string): string {
    return tableId.slice(0, tableId.lastIndexOf(':'));
  }

  tableDefOf(tableId: string): TableDef | null {
    for (const map of this.world.maps.values()) {
      const t = map.tables.find((x) => x.tableId === tableId);
      if (t) return t;
    }
    return null;
  }

  private rt(tableId: string): TableRuntime | null {
    return this.tables.get(tableId) ?? null;
  }

  private occupiedCount(tableId: string): number {
    const seats = this.world.tableSeats.get(tableId);
    if (!seats) return 0;
    return (seats.side1 ? 1 : 0) + (seats.side2 ? 1 : 0);
  }

  private sideOfSeat(tableId: string, userId: string): V2Side | null {
    const seats = this.world.tableSeats.get(tableId);
    if (!seats) return null;
    if (seats.side1 === userId) return 1;
    if (seats.side2 === userId) return 2;
    return null;
  }

  /** Partie "dynamique" de la TableView (posée sur world.tableViewProvider). */
  viewExtra(tableId: string): Partial<Pick<TableViewData, 'phase' | 'countdown' | 'queue' | 'spectators' | 'score'>> | null {
    const rt = this.rt(tableId);
    if (!rt) return null;
    const score = rt.battle
      ? { p1Rounds: rt.battle.rules.p1.rounds, p2Rounds: rt.battle.rules.p2.rounds }
      : undefined;
    return {
      phase: rt.phase,
      countdown: rt.countdownValue,
      queue: [],
      spectators: rt.spectators.size,
      ...(score ? { score } : {}),
    };
  }

  /** TableView complète (sièges + état dynamique), diffusée en table:update. */
  tableView(tableId: string): TableViewData | null {
    const roomId = this.roomOf(tableId);
    const t = this.world.snapshot(roomId).tables.find((x) => x.id === tableId);
    return t ?? null;
  }

  private broadcastUpdate(tableId: string): void {
    const view = this.tableView(tableId);
    if (view) this.emit.broadcastRoom(this.roomOf(tableId), 'table:update', view);
  }

  private broadcastSnapshot(roomId: string): void {
    this.emit.broadcastRoom(roomId, 'room:snapshot', this.world.snapshot(roomId));
  }

  private recipients(rt: TableRuntime): string[] {
    const seats = this.world.tableSeats.get(rt.tableId);
    const out: string[] = [];
    if (seats?.side1) out.push(seats.side1);
    if (seats?.side2) out.push(seats.side2);
    if (rt.battle) {
      out.push(rt.battle.fighterInfo(1).userId, rt.battle.fighterInfo(2).userId);
    }
    for (const s of rt.spectators) out.push(s);
    return [...new Set(out)];
  }

  private sendBattle(rt: TableRuntime, t: string, d: unknown): void {
    for (const uid of this.recipients(rt)) this.emit.sendToUser(uid, t, d);
  }

  private emitEvents(rt: TableRuntime, events: V2BattleEvent[]): void {
    for (const ev of events) {
      // un round par K.O. est aussi annoncé comme événement ko (côté perdant)
      if (ev.k === 'round' && ev.reason === 'KO' && ev.winner !== 0) {
        this.sendBattle(rt, 'battle:event', { k: 'ko', side: ev.winner === 1 ? 2 : 1 });
      }
      this.sendBattle(rt, 'battle:event', ev);
    }
  }

  /* ---------- assise ---------- */

  /** Validation serveur d'un table:sit (proximité, salle, siège libre, phase). */
  checkSit(userId: string, tableId: string, side: V2Side): { ok: boolean; reason?: string } {
    const p = this.world.getPlayer(userId);
    if (!p) return { ok: false, reason: 'joueur inconnu' };
    const def = this.tableDefOf(tableId);
    if (!def) return { ok: false, reason: 'table inconnue' };
    if (p.roomId !== this.roomOf(tableId)) return { ok: false, reason: 'table dans une autre salle' };
    if (def.kind === 'bot') return { ok: false, reason: 'table bot : lot suivant (table:bot)' };
    const rt = this.rt(tableId);
    if (rt && (rt.phase === 'FIGHT' || rt.phase === 'COUNTDOWN')) {
      return { ok: false, reason: 'combat déjà lancé à cette table' };
    }
    if (p.seat) return { ok: false, reason: 'déjà assis à une table' };
    const seats = this.world.tableSeats.get(tableId);
    const key = side === 1 ? 'side1' : 'side2';
    if (seats && seats[key]) return { ok: false, reason: 'siège occupé' };
    const seatDef = def.seats.find((s) => s.side === side);
    if (!seatDef) return { ok: false, reason: 'siège inconnu' };
    const dSeat = Math.hypot(p.x - seatDef.x, p.y - seatDef.y);
    const dCenter = Math.hypot(p.x - (def.rect.x + def.rect.w / 2), p.y - (def.rect.y + def.rect.h / 2));
    if (dSeat > SIT_SEAT_PX && dCenter > SIT_TABLE_PX) return { ok: false, reason: 'trop loin de la table' };
    return { ok: true };
  }

  /** table:sit complet (validation + world.sitPlayer + mise à jour de phase). */
  sit(userId: string, tableId: string, side: V2Side, now: number): { ok: boolean; reason?: string } {
    const check = this.checkSit(userId, tableId, side);
    if (!check.ok) return check;
    if (!this.world.sitPlayer(userId, tableId, side)) return { ok: false, reason: 'siège occupé' };
    this.afterSeatChange(userId, tableId, now);
    return { ok: true };
  }

  /** Raison du refus de table:stand si le joueur est un combattant en plein combat. */
  standDenyReason(userId: string): string | null {
    const rt = this.battleOfFighter(userId);
    if (rt) return 'en combat : abandon via battle:forfeit';
    return null;
  }

  /** table:stand. */
  stand(userId: string, now: number): { ok: boolean; reason?: string } {
    const p = this.world.getPlayer(userId);
    if (!p || !p.seat) return { ok: false, reason: 'pas assis' };
    const tableId = p.seat.tableId;
    this.world.standPlayer(userId);
    this.afterSeatChange(userId, tableId, now);
    return { ok: true };
  }

  /**
   * Re-évalue une table après un changement de siège (sit/stand/déconnexion).
   * C'est ici que le compte à rebours démarre (2 sièges) ou s'annule (< 2 sièges).
   */
  afterSeatChange(userId: string, tableId: string | null, now: number): void {
    if (!tableId) return;
    const rt = this.rt(tableId);
    if (!rt) return;
    // un spectateur qui se lève / part n'est plus spectateur
    rt.spectators.delete(userId);
    const occupied = this.occupiedCount(tableId);

    if (rt.phase === 'COUNTDOWN' && occupied < 2) {
      // quelqu'un se lève avant le départ : annule le lancement
      rt.phase = occupied === 1 ? 'WAITING' : 'FREE';
      rt.countdownEndsAt = 0;
      rt.countdownValue = null;
      rt.lastCountdownSent = null;
      this.broadcastUpdate(tableId);
      return;
    }
    if (rt.phase === 'FREE' || rt.phase === 'WAITING') {
      if (occupied === 2) {
        this.startCountdown(rt, now);
        return;
      }
      rt.phase = occupied === 1 ? 'WAITING' : 'FREE'; // ex. WAITING + 0 assis -> FREE
    }
    if (rt.phase === 'RESULT' && occupied < 2) {
      // un des deux part pendant le résultat : plus de revanche possible
      rt.phase = occupied === 1 ? 'WAITING' : 'FREE';
      rt.rematch.clear();
      rt.battle = null;
      rt.countdownValue = null;
      this.broadcastUpdate(tableId);
      return;
    }
    if (rt.phase === 'FIGHT' && rt.battle && rt.battle.sideOf(userId) !== null) {
      // un combattant a quitté (déconnexion) en plein combat : forfait immédiat
      const loser = rt.battle.sideOf(userId)!;
      const winner: V2Side = loser === 1 ? 2 : 1;
      this.endBattle(rt, winner, 'DISCONNECT', now);
      return;
    }
    this.broadcastUpdate(tableId);
  }

  /* ---------- machine à états ---------- */

  private startCountdown(rt: TableRuntime, now: number): void {
    rt.phase = 'COUNTDOWN';
    rt.countdownEndsAt = now + this.countdownMs;
    rt.countdownValue = Math.min(9, Math.ceil(this.countdownMs / 1000));
    rt.lastCountdownSent = null;
    rt.rematch.clear();
    this.broadcastUpdate(rt.tableId);
  }

  private startBattle(rt: TableRuntime, now: number): void {
    const seats = this.world.tableSeats.get(rt.tableId);
    if (!seats || !seats.side1 || !seats.side2) return;
    const def = this.tableDefOf(rt.tableId)!;
    const mk = (userId: string): FighterInfo => {
      const p = this.world.getPlayer(userId);
      const u = getUsers().find((x) => x.id === userId);
      return {
        userId,
        name: p?.user.displayName ?? u?.displayName ?? p?.user.name ?? u?.username ?? userId,
        avatar: p?.user.avatar ?? u?.avatarId ?? 'linus',
        shell: u?.preferredShell ?? 'linux',
        isBot: false,
      };
    };
    const stageId = (def.stageId as StageId | undefined) ?? VALID_STAGES[Math.floor(Math.random() * VALID_STAGES.length)];
    const battle = new TableBattle(rt.tableId, stageId, mk(seats.side1), mk(seats.side2), {
      now,
      ...(this.battleOptions ?? {}),
    });
    rt.battle = battle;
    rt.phase = 'FIGHT';
    rt.countdownValue = null;
    rt.lastBattleTickAt = now;
    this.broadcastUpdate(rt.tableId);
    this.sendBattle(rt, 'battle:start', battle.toV2State());
    this.emit.broadcastRoom(this.roomOf(rt.tableId), 'world:notice', {
      text: `⚔️ Combat lancé à la table ${rt.tableId} : ${battle.fighterInfo(1).name} VS ${battle.fighterInfo(2).name} !`,
    });
  }

  private endBattle(rt: TableRuntime, winner: V2Side | 0, reason: 'KO' | 'TIME' | 'FORFEIT' | 'DISCONNECT', now: number): void {
    const battle = rt.battle;
    if (!battle) return;
    // force la fin côté moteur (utile pour FORFEIT / DISCONNECT en phase FIGHT)
    if (battle.phase !== 'MATCH_OVER') {
      battle.rules.phase = 'MATCH_OVER';
      battle.rules.winnerSide = winner === 0 ? 'draw' : winner === 1 ? 'p1' : 'p2';
      battle.rules.banner = winner === 0 ? 'MATCH NUL !' : `VICTOIRE : ${winner === 1 ? 'P1' : 'P2'} !`;
    }
    // Persiste le résultat et les commandes en un seul remplacement atomique,
    // avant de publier le résultat. Les anciens compteurs restent en mémoire si l'écriture échoue.
    const players = [1, 2] as const;
    const state = battle.toV2State();
    const users = getUsers();
    const changes = new Map<number, (typeof users)[number]>();
    for (const side of players) {
      const fighter = battle.fighterInfo(side);
      if (fighter.isBot) continue;
      const i = users.findIndex((u) => u.id === fighter.userId);
      const commandsRun = battle.commandsLanded(side);
      if (i < 0) continue;
      const u = users[i];
      const history = u.recentTableMatches ?? [];
      if (history.some((match) => match.id === battle.battleId)) continue;
      const opponent = battle.fighterInfo(side === 1 ? 2 : 1);
      const ours = side === 1 ? state.p1.rounds : state.p2.rounds;
      const theirs = side === 1 ? state.p2.rounds : state.p1.rounds;
      const outcome: 'draw' | 'win' | 'loss' = winner === 0 ? 'draw' : winner === side ? 'win' : 'loss';
      changes.set(i, {
        ...u,
        wins: (u.wins ?? 0) + Number(winner === side),
        losses: (u.losses ?? 0) + Number(winner !== 0 && winner !== side),
        commandsRun: (u.commandsRun ?? 0) + commandsRun,
        recentTableMatches: [{
          id: battle.battleId, playedAt: now, opponent: opponent.name, opponentId: opponent.userId,
          roundsFor: ours, roundsAgainst: theirs,
          outcome, reason,
        }, ...history].slice(0, 20),
      });
    }
    const saved = changes.size === 0 || saveUsersToDisk(users.map((u, i) => changes.get(i) ?? u));
    if (saved) {
      for (const [i, updated] of changes) Object.assign(users[i], updated);
    }
    this.sendBattle(rt, 'battle:state', battle.toV2State());
    this.sendBattle(rt, 'battle:end', { battleId: battle.battleId, winner, reason });
    if (!saved) {
      for (const side of players) {
        this.emit.sendToUser(battle.fighterInfo(side).userId, 'world:notice', {
          text: 'Le duel est terminé, mais ses statistiques n’ont pas pu être enregistrées.',
        });
      }
    }
    if (winner !== 0) {
      this.emit.broadcastRoom(this.roomOf(rt.tableId), 'world:notice', {
        text: `🏆 ${battle.fighterInfo(winner).name} remporte le duel contre ${battle.fighterInfo(winner === 1 ? 2 : 1).name} à la table ${rt.tableId} (${reason})`,
      });
    } else {
      this.emit.broadcastRoom(this.roomOf(rt.tableId), 'world:notice', {
        text: `🤝 Match nul à la table ${rt.tableId} (${reason})`,
      });
    }
    rt.phase = 'RESULT';
    rt.resultEndsAt = now + this.resultMs;
    rt.rematch.clear();
    this.broadcastUpdate(rt.tableId);
  }

  /** Libère la table en fin de fenêtre de résultat (personne n'a demandé la revanche). */
  private releaseTable(rt: TableRuntime, now: number): void {
    const seats = this.world.tableSeats.get(rt.tableId);
    const roomId = this.roomOf(rt.tableId);
    for (const uid of [seats?.side1, seats?.side2]) {
      if (uid) this.world.standPlayer(uid);
    }
    rt.phase = 'FREE';
    rt.battle = null;
    rt.rematch.clear();
    rt.countdownValue = null;
    rt.resultEndsAt = 0;
    this.broadcastUpdate(rt.tableId);
    this.broadcastSnapshot(roomId); // les sièges ont changé : snapshot comme après sit/stand
    void now;
  }

  /* ---------- boucle de temps (appelée à 10 Hz par worldWs) ---------- */

  tick(now: number): void {
    for (const rt of this.tables.values()) {
      if (rt.phase === 'COUNTDOWN') {
        const remaining = rt.countdownEndsAt - now;
        if (remaining <= 0) {
          this.startBattle(rt, now);
        } else {
          const cd = Math.max(1, Math.min(9, Math.ceil(remaining / 1000)));
          if (cd !== rt.lastCountdownSent) {
            rt.lastCountdownSent = cd;
            rt.countdownValue = cd;
            this.broadcastUpdate(rt.tableId);
          }
        }
      } else if (rt.phase === 'FIGHT' && rt.battle) {
        if (now - rt.lastBattleTickAt >= 1000) {
          rt.lastBattleTickAt = now;
          const { events, matchWinner, matchReason } = rt.battle.tick(now);
          this.emitEvents(rt, events);
          this.sendBattle(rt, 'battle:state', rt.battle.toV2State());
          if (matchWinner !== null) this.endBattle(rt, matchWinner, matchReason ?? 'KO', now);
        }
      } else if (rt.phase === 'RESULT' && now >= rt.resultEndsAt) {
        this.releaseTable(rt, now);
      }
    }
  }

  /* ---------- messages de combat ---------- */

  private battleOfFighter(userId: string): TableRuntime | null {
    for (const rt of this.tables.values()) {
      if (rt.battle && rt.phase === 'FIGHT' && rt.battle.sideOf(userId) !== null) return rt;
    }
    return null;
  }

  battleType(userId: string, text: string, now: number): void {
    const rt = this.battleOfFighter(userId);
    if (!rt?.battle) return;
    const events = rt.battle.applyType(userId, text, now);
    this.emitEvents(rt, events);
    this.sendBattle(rt, 'battle:state', rt.battle.toV2State());
  }

  battleExec(userId: string, text: string, now: number): void {
    const rt = this.battleOfFighter(userId);
    if (!rt?.battle) return;
    const events = rt.battle.applyExec(userId, text, now);
    this.emitEvents(rt, events);
    this.sendBattle(rt, 'battle:state', rt.battle.toV2State());
    // un K.O. / round / match peut arriver hors tick : endBattle est appelé par tick,
    // mais on force un tick immédiat pour terminer le match sans attendre 1 s
    if (rt.phase === 'FIGHT' && rt.battle.phase === 'MATCH_OVER') {
      // le moteur a basculé MATCH_OVER via applyExec (impossible : match sur tick) — sécurité
    }
    if (rt.phase === 'FIGHT') {
      const { events: ev2, matchWinner, matchReason } = rt.battle.tick(now);
      this.emitEvents(rt, ev2);
      if (matchWinner !== null) {
        this.sendBattle(rt, 'battle:state', rt.battle.toV2State());
        this.endBattle(rt, matchWinner, matchReason ?? 'KO', now);
      } else if (ev2.length > 0) {
        this.sendBattle(rt, 'battle:state', rt.battle.toV2State());
      }
    }
  }

  battleForfeit(userId: string, now: number): { ok: boolean; reason?: string } {
    const rt = this.battleOfFighter(userId);
    if (!rt?.battle) return { ok: false, reason: 'pas en combat' };
    const loser = rt.battle.sideOf(userId)!;
    this.endBattle(rt, loser === 1 ? 2 : 1, 'FORFEIT', now);
    return { ok: true };
  }

  /** battle:rematch en phase RESULT : si les 2 veulent, nouveau compte à rebours. */
  rematch(userId: string, want: boolean, now: number): { ok: boolean; reason?: string } {
    let rt: TableRuntime | null = null;
    for (const t of this.tables.values()) {
      if (t.phase === 'RESULT' && this.sideOfSeat(t.tableId, userId) !== null) rt = t;
    }
    if (!rt) return { ok: false, reason: 'pas de résultat en cours à votre table' };
    if (want) rt.rematch.add(userId);
    else rt.rematch.delete(userId);
    if (rt.rematch.size >= 2) this.startCountdown(rt, now); // revanche !
    return { ok: true };
  }

  /* ---------- spectateurs / file ---------- */

  setWatch(userId: string, tableId: string, watch: boolean, now: number): { ok: boolean; reason?: string } {
    const p = this.world.getPlayer(userId);
    const rt = this.rt(tableId);
    if (!p || !rt) return { ok: false, reason: 'table inconnue' };
    if (p.roomId !== this.roomOf(tableId)) return { ok: false, reason: 'table dans une autre salle' };
    if (watch) rt.spectators.add(userId);
    else rt.spectators.delete(userId);
    if (watch && rt.battle && rt.phase === 'FIGHT') {
      this.emit.sendToUser(userId, 'battle:state', rt.battle.toV2State());
    }
    this.broadcastUpdate(tableId);
    void now;
    return { ok: true };
  }

  /** File d'attente : pas dans ce lot (D5 lot 2). */
  setQueue(_userId: string, _tableId: string, _join: boolean): { ok: boolean; reason?: string } {
    return { ok: false, reason: "file d'attente : lot suivant" };
  }

  /** Combat en cours pour un joueur (reprise après reconnexion : welcome.battle). */
  battleStateFor(userId: string): V2BattleState | null {
    const rt = this.battleOfFighter(userId);
    return rt?.battle ? rt.battle.toV2State() : null;
  }
}

/* ---------- singleton (comme world.ts) ---------- */

let singleton: TableManager | null = null;
let pendingTestOptions: TableManagerOptions | null = null;

export function initTableManager(world: World, emit: TableEmit, options?: TableManagerOptions): TableManager {
  singleton = new TableManager(world, emit, options ?? pendingTestOptions ?? {});
  pendingTestOptions = null;
  world.tableViewProvider = (tableId) => singleton!.viewExtra(tableId);
  return singleton;
}

export function getTableManager(): TableManager | null {
  return singleton;
}

/** Pour les tests : oublie le singleton (options éventuellement overridées). */
export function resetTableManagerForTests(options?: TableManagerOptions): void {
  singleton = null;
  pendingTestOptions = options ?? null;
}
