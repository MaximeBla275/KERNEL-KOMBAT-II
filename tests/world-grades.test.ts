import { describe, expect, it } from 'vitest';
import { gradeAfterVictory, HUNT_CREATURES, MASTERS, masterBlock, normalizeGrade } from '../src/shared/world/grades';
import { ROUTE_MONSTERS } from '../src/shared/world/hunt';
import { loadAllMaps, isBlockedPx } from '../server/world/mapData';

describe('les cinq grades du campus', () => {
  it('impose cinq quêtes puis cinq victoires, sans cumul anticipé ni répétition', () => {
    let progress = normalizeGrade();
    expect(masterBlock(progress, MASTERS[1].id)).toContain('d’abord');
    expect(gradeAfterVictory(progress, MASTERS[4].id)).toBeNull();
    for (const [i, master] of MASTERS.entries()) {
      if (i > 0) expect(progress.kills).toEqual({ 'fantome-bsod': 0, 'golem-rouille': 0 });
      expect(gradeAfterVictory(progress, master.id)).toBeNull();
      for (const creature of HUNT_CREATURES) {
        for (let j = 0; j < master.required[creature] + 2; j++) progress = gradeAfterVictory(progress, creature)!;
      }
      expect(progress.kills).toEqual(master.required);
      expect(masterBlock(progress, master.id)).toBeNull();
      progress = gradeAfterVictory(progress, master.id)!;
      expect(progress.completed).toBe(i + 1);
      expect(gradeAfterVictory(progress, master.id)).toBeNull();
    }
    expect(gradeAfterVictory(progress, 'fantome-bsod')).toEqual(progress);
  });
  it('charge exactement un maître sur une case libre de chacun des cinq lieux', () => {
    const maps = loadAllMaps();
    const points = [...maps.values()].flatMap(m => (m.food ?? []).filter(p => p.kind === 'monstre' && MASTERS.some(master => master.id === p.monster)));
    expect(points).toHaveLength(5);
    for (const master of MASTERS) {
      const room = [...maps.values()].find(m => m.roomId === master.room)!;
      const point = room.food!.find(p => p.id === master.id)!;
      expect(point.kind).toBe('monstre');
      expect(isBlockedPx(room, point.x, point.y)).toBe(false);
      expect(ROUTE_MONSTERS[master.id].fighter).toBeTruthy();
    }
  });
  it('répare les valeurs anciennes ou invalides sans inventer des grades', () => {
    expect(normalizeGrade()).toEqual({ completed: 0, kills: { 'fantome-bsod': 0, 'golem-rouille': 0 } });
    expect(normalizeGrade({ completed: -1, kills: { 'fantome-bsod': 100, 'golem-rouille': 4 } })).toEqual({ completed: 0, kills: { 'fantome-bsod': 2, 'golem-rouille': 0 } });
  });
});
