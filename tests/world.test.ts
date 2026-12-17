// Tests unitaires du monde D4 (logique pure, temps injecté).
import { describe, expect, it } from 'vitest';
import { loadAllMaps } from '../server/world/mapData.ts';
import { World, loadWorld, WALK_SPEED } from '../server/world/world.ts';
import type { WorldUser } from '../server/world/world.ts';
import { isBlockedPx } from '../server/world/mapData.ts';

const user = (id: string): WorldUser => ({ id, name: id, avatar: 'linus', color: '#fff', title: 't' });

function makeWorld(): World {
  return new World(loadAllMaps());
}

describe('World (D4, logique pure)', () => {
  it('loadWorld charge hall + linux_lab et valide les portes', () => {
    const w = loadWorld();
    expect(w.maps.has('hall')).toBe(true);
    expect(w.maps.has('linux_lab')).toBe(true);
  });

  it('addPlayer place au spawn default du hall', () => {
    const w = makeWorld();
    const p = w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'hall', 0);
    expect(p.roomId).toBe('hall');
    expect(p.x).toBeGreaterThan(0);
    expect(w.snapshot('hall').players).toHaveLength(1);
    expect(w.snapshot('hall').tables.length).toBe(0); // hall n'a pas de table
    expect(w.snapshot('linux_lab').tables).toHaveLength(2);
  });

  it('movePlayer accepte un déplacement à vitesse normale', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'hall', 0);
    // 90 px/s * 1 s = 90 px max (+ tolérance)
    const r = w.movePlayer('usr_aaaaaaaaaaaaaaaa', w.getPlayer('usr_aaaaaaaaaaaaaaaa')!.x + 50, w.getPlayer('usr_aaaaaaaaaaaaaaaa')!.y, 'right', false, 1000);
    expect(r.status).toBe('ok');
  });

  it('movePlayer corrige un déplacement trop rapide (téléportation)', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'hall', 0);
    const p = w.getPlayer('usr_aaaaaaaaaaaaaaaa')!;
    const r = w.movePlayer('usr_aaaaaaaaaaaaaaaa', p.x + 500, p.y, 'right', true, 100);
    expect(r.status).toBe('corrected');
    if (r.status === 'corrected') {
      expect(r.correct).toEqual({ x: p.x, y: p.y });
    }
  });

  it('movePlayer corrige un déplacement dans un mur', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'hall', 0);
    const p = w.getPlayer('usr_aaaaaaaaaaaaaaaa')!;
    // trouve une case bloquée qui a une case libre à côté (bord de carte exclu)
    const map = w.mapOf('hall');
    let wall: { x: number; y: number } | null = null;
    let free: { x: number; y: number } | null = null;
    outer: for (let ty = 0; ty < map.height && !wall; ty++) {
      for (let tx = 0; tx < map.width && !wall; tx++) {
        if (map.collision[ty * map.width + tx] !== 1) continue;
        const wx = tx * map.tileW + map.tileW / 2;
        const wy = ty * map.tileH + map.tileH / 2;
        for (const [dx, dy] of [[-32, 0], [32, 0], [0, -32], [0, 32]] as const) {
          const cx = wx + dx, cy = wy + dy;
          if (!isBlockedPx(map, cx, cy)) {
            wall = { x: wx, y: wy };
            free = { x: cx, y: cy };
            break outer;
          }
        }
      }
    }
    expect(wall).not.toBeNull();
    expect(free).not.toBeNull();
    p.x = free!.x; p.y = free!.y; p.lastMoveAt = 0;
    const r = w.movePlayer('usr_aaaaaaaaaaaaaaaa', wall!.x, wall!.y, 'right', false, 2000);
    expect(r.status).toBe('corrected');
  });

  it('tryDoor refuse hors zone, accepte sur la zone et change de salle', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'hall', 0);
    const bad = w.tryDoor('usr_aaaaaaaaaaaaaaaa', 'hall_south', 100);
    expect(bad.ok).toBe(false);
    const p = w.getPlayer('usr_aaaaaaaaaaaaaaaa')!;
    const door = w.mapOf('hall').doors.find((d) => d.doorId === 'hall_south')!;
    p.x = door.rect.x + door.rect.w / 2;
    p.y = door.rect.y + door.rect.h / 2;
    const r = w.tryDoor('usr_aaaaaaaaaaaaaaaa', 'hall_south', 200);
    expect(r.ok).toBe(true);
    expect(r.to).toBe('linux_lab');
    expect(w.getPlayer('usr_aaaaaaaaaaaaaaaa')!.roomId).toBe('linux_lab');
    expect(w.snapshot('hall').players).toHaveLength(0);
    expect(w.snapshot('linux_lab').players).toHaveLength(1);
  });

  it('la porte nord relie le hall au parvis avec un point de retour hors du seuil', () => {
    const w = makeWorld();
    const id = 'usr_aaaaaaaaaaaaaaaa';
    const player = w.addPlayer(user(id), 'hall', 0);
    for (const [from, to, doorId, now] of [
      ['hall', 'parvis', 'hall_parvis', 1000],
      ['parvis', 'hall', 'parvis_hall', 3000],
    ] as const) {
      const { rect } = w.mapOf(from).doors.find((door) => door.doorId === doorId)!;
      player.x = rect.x + rect.w / 2;
      player.y = rect.y + rect.h / 2;
      const result = w.tryDoor(id, doorId, now);
      expect(result).toMatchObject({ ok: true, from, to });
      const returnDoor = w.mapOf(to).doors.find((door) => door.targetRoom === from)!;
      expect(w.tryDoor(id, returnDoor.doorId, now + 800).ok).toBe(false);
    }
  });

  it('sièges de table arbitrés par le serveur (sit/stand, siège occupé refusé)', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'linux_lab', 0);
    w.addPlayer(user('usr_bbbbbbbbbbbbbbbb'), 'linux_lab', 0);
    expect(w.sitPlayer('usr_aaaaaaaaaaaaaaaa', 'linux_lab:1', 1)).toBe(true);
    expect(w.sitPlayer('usr_bbbbbbbbbbbbbbbb', 'linux_lab:1', 1)).toBe(false); // occupé
    expect(w.sitPlayer('usr_bbbbbbbbbbbbbbbb', 'linux_lab:1', 2)).toBe(true);
    expect(w.sitPlayer('usr_aaaaaaaaaaaaaaaa', 'table_inconnue', 1)).toBe(false);
    const snap = w.snapshot('linux_lab');
    const t = snap.tables.find((t) => t.id === 'linux_lab:1')!;
    expect(t.seats[0]?.id).toBe('usr_aaaaaaaaaaaaaaaa');
    expect(t.seats[1]?.id).toBe('usr_bbbbbbbbbbbbbbbb');
    // se lever libère le siège
    expect(w.standPlayer('usr_aaaaaaaaaaaaaaaa')).toBe(true);
    expect(w.sitPlayer('usr_bbbbbbbbbbbbbbbb', 'linux_lab:1', 1)).toBe(true);
    expect(w.getPlayer('usr_aaaaaaaaaaaaaaaa')!.seat).toBeNull();
  });

  it('sièges : déconnexion assis libère la place + pas de déplacement tant qu’assis', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'linux_lab', 0);
    w.addPlayer(user('usr_bbbbbbbbbbbbbbbb'), 'linux_lab', 0);
    expect(w.sitPlayer('usr_aaaaaaaaaaaaaaaa', 'linux_lab:1', 1)).toBe(true);
    const pA = w.getPlayer('usr_aaaaaaaaaaaaaaaa')!;
    const x0 = pA.x, y0 = pA.y;
    // assis : movePlayer ignoré
    expect(w.movePlayer('usr_aaaaaaaaaaaaaaaa', x0 + 50, y0, 'right', false, 5000).status).toBe('ignored');
    expect(pA.x).toBe(x0);
    // déconnexion : le siège est libéré et B peut reprendre la place
    expect(w.removePlayer('usr_aaaaaaaaaaaaaaaa')).toEqual({ roomId: 'linux_lab' });
    const snap = w.snapshot('linux_lab');
    const t = snap.tables.find((t) => t.id === 'linux_lab:1')!;
    expect(t.seats[0]).toBeNull();
    expect(w.sitPlayer('usr_bbbbbbbbbbbbbbbb', 'linux_lab:1', 1)).toBe(true);
    // le snapshot diffuse bien le siège au client
    const snap2 = w.snapshot('linux_lab');
    expect(snap2.players.find((p) => p.id === 'usr_bbbbbbbbbbbbbbbb')!.seat).toEqual({ tableId: 'linux_lab:1', side: 1 });
  });

  it('takeDeltas draine les positions modifiées par salle', () => {
    const w = makeWorld();
    w.addPlayer(user('usr_aaaaaaaaaaaaaaaa'), 'hall', 0);
    w.addPlayer(user('usr_bbbbbbbbbbbbbbbb'), 'hall', 0);
    w.movePlayer('usr_aaaaaaaaaaaaaaaa', w.getPlayer('usr_aaaaaaaaaaaaaaaa')!.x + 30, w.getPlayer('usr_aaaaaaaaaaaaaaaa')!.y, 'right', false, 1000);
    const d1 = w.takeDeltas();
    const hallDelta = d1.get('hall') ?? [];
    expect(hallDelta.some((p) => p.id === 'usr_aaaaaaaaaaaaaaaa')).toBe(true);
    const d2 = w.takeDeltas();
    expect((d2.get('hall') ?? []).length).toBe(0);
    expect(WALK_SPEED).toBe(90);
  });
});
