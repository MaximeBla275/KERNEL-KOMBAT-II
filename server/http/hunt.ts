import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { z } from 'zod';
import { createCpu } from '../../src/shared/combat/cpu.ts';
import { nearFood, startFood, type FoodPoint } from '../../src/shared/world/food.ts';
import { HUNT_COOLDOWN_MS, ROUTE_MONSTERS } from '../../src/shared/world/hunt.ts';
import { gradeAfterVictory, masterBlock, masterFor, normalizeGrade } from '../../src/shared/world/grades.ts';
import { getUsers, normalizeShellPack, saveUsersToDisk, type StoredUser } from '../store/users.ts';
import { TableBattle, type V2BattleEvent } from '../tables/battleRuntime.ts';
import { getWorld } from '../world/world.ts';
import { getAuthUser } from './auth.ts';

const id = z.string().regex(/^[a-z0-9-]{1,48}$/);
const input = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('start'), point: id }),
  z.strictObject({ kind: z.literal('poll'), battle: id }),
  z.strictObject({ kind: z.literal('exec'), battle: id, text: z.string().trim().min(1).max(180) }),
  z.strictObject({ kind: z.literal('leave'), battle: id }),
]);

type MonsterPoint = Extract<FoodPoint, { kind: 'monstre' }>;
interface Hunt {
  point: MonsterPoint;
  roomId: string;
  body: TableBattle;
  nextCpu: number;
  lastExec: number;
  touched: number;
  event: V2BattleEvent | null;
  seq: number;
  outcome: 'won' | 'lost' | 'unpaid' | null;
}
const cpuId = 'route-monster';

export function registerHuntRoutes(app: Express, now = Date.now, rand = Math.random) {
  const active = new Map<string, Hunt>();

  function pay(user: StoredUser, run: Hunt, time: number) {
    const monster = ROUTE_MONSTERS[run.point.monster];
    const food = user.food ?? startFood();
    const gradeProgress = gradeAfterVictory(user.gradeProgress, run.point.monster);
    if (!gradeProgress) return false;
    const update = {
      gradeProgress,
      food: { ...food, credits: food.credits + monster.reward },
      huntWinsAt: { ...user.huntWinsAt, [run.point.monster]: time },
    };
    if (!saveUsersToDisk(getUsers().map(entry => entry === user ? { ...user, ...update } : entry))) return false;
    Object.assign(user, update);
    return true;
  }
  app.get('/api/hunt', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    return user ? res.json(normalizeGrade(user.gradeProgress)) : res.status(401).json({ error: 'Connecte-toi au monde.' });
  });
  app.post('/api/hunt', (req, res) => {
    res.set('Cache-Control', 'no-store');
    const user = getAuthUser(req);
    if (!user) return res.status(401).json({ error: 'Connecte-toi au monde.' });
    const parsed = input.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Action de combat invalide.' });
    const action = parsed.data;
    const time = now();
    for (const [key, run] of active) if (time - run.touched > 90_000) active.delete(key);
    let run = active.get(user.id);
    if (action.kind === 'leave') {
      if (run?.body.battleId === action.battle) active.delete(user.id);
      return res.json({ ok: true });
    }
    const world = getWorld();
    const player = world.getPlayer(user.id);
    const room = player?.roomId;
    if (!player || player.seat || !room) return res.status(409).json({ error: 'Rejoins la route et reste debout.' });
    if (action.kind === 'start') {
      const point = world.mapOf(room).food?.find((p): p is MonsterPoint => p.kind === 'monstre' && p.id === action.point);
      if (!point || !nearFood(player, point)) return res.status(409).json({ error: 'Approche-toi du monstre.' });
      const master = masterFor(point.monster);
      if (master) {
        if (master.room !== room) return res.status(409).json({ error: 'Maître indisponible dans cette salle.' });
        const blocked = masterBlock(normalizeGrade(user.gradeProgress), master.id);
        if (blocked) return res.status(409).json({ error: blocked });
      }
      if (!master && time - (user.huntWinsAt?.[point.monster] ?? -Infinity) < HUNT_COOLDOWN_MS) {
        return res.status(409).json({ error: 'Ce monstre reprendra des forces une minute après ta victoire.' });
      }
      if (!run || run.outcome || run.roomId !== room || run.point.id !== point.id) {
        const mob = ROUTE_MONSTERS[point.monster];
        const playerShell = normalizeShellPack(user.preferredShell, user.avatarId);
        run = {
          point, roomId: room, touched: time, nextCpu: time + 3800, lastExec: -Infinity, event: null, seq: 0, outcome: null,
          body: new TableBattle('route-' + point.id, 'datacenter',
            { userId: user.id, name: user.username, avatar: user.avatarId, shell: playerShell, isBot: false },
            { userId: cpuId, name: mob.name, avatar: mob.fighter, shell: mob.shell, isBot: true },
            { now: time, battleId: randomUUID(), baseHp: 52, roundTimeSec: 45, roundsToWin: 1, maxRounds: 1 }),
        };
        active.set(user.id, run);
      }
    } else if (!run || run.body.battleId !== action.battle) {
      return res.status(409).json({ error: 'Ce combat n’est plus actif.' });
    }
    if (!run || run.roomId !== room || !nearFood(player, run.point)) {
      active.delete(user.id);
      return res.status(409).json({ error: 'Tu as quitté le combat.' });
    }
    const fight = run;
    fight.touched = time;
    const record = (events: V2BattleEvent[]) => {
      const visible = events.filter(e => e.k === 'hit' || e.k === 'jab' || e.k === 'round').at(-1);
      if (visible) { fight.event = visible; fight.seq++; }
    };
    if (!fight.outcome) {
      const tick = fight.body.tick(time);
      record(tick.events);
      if (tick.matchWinner !== null) {
        fight.outcome = tick.matchWinner === 1 && tick.matchReason === 'KO'
          ? pay(user, fight, time) ? 'won' : 'unpaid'
          : 'lost';
      } else if (fight.body.phase === 'FIGHT') {
        if (time >= fight.nextCpu) {
          const cpu = createCpu('intern', ROUTE_MONSTERS[fight.point.monster].shell);
          fight.body.applyType(cpuId, '>', time - 560);
          record(fight.body.applyExec(cpuId, cpu.pickCommand(rand), time));
          fight.nextCpu = time + 3300 + Math.floor(rand() * 1500);
        }
        if (action.kind === 'exec' && time - fight.lastExec >= 240 && fight.body.phase === 'FIGHT') {
          fight.lastExec = time;
          record(fight.body.applyExec(user.id, action.text, time));
        }
      }
    }
    return res.json({
      battle: fight.body.toV2State(), event: fight.event, seq: fight.seq, outcome: fight.outcome,
      reward: fight.outcome === 'won' ? ROUTE_MONSTERS[fight.point.monster].reward : 0,
      ...(fight.outcome ? { inventory: user.food ?? startFood(), progress: normalizeGrade(user.gradeProgress) } : {}),
    });
  });
}
