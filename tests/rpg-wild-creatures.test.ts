import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { ADVENTURE_MAPS, adventureVictoryKey, findSpawn, pointInRect } from '../src/shared/adventure';
import { BESTIARY, ROUTE_CREATURES, findRouteCreature } from '../src/shared/bestiary';
import { recordCreatureDiscovery, recordRouteCreatureDiscovery, readCommandDex } from '../src/client/commandDex';
import { parseManifest } from '../src/shared/spritesManifest';
import { parseTmj } from '../src/shared/world/tmj';

it('place chaque nouveau monstre une fois, sur un sol accessible et hors des défis ou des portes', () => {
  const seen = new Set<string>();
  for (const {file, name} of Object.values(ADVENTURE_MAPS)) {
    const map = parseTmj(JSON.parse(readFileSync('public/assets/maps/' + file, 'utf8')));
    const layer = map.layers.find(l => l.name === 'collision')!;
    const spawn = findSpawn(map.objects, 'default')!;
    const first = Math.floor(spawn.y / map.tileH) * layer.width + Math.floor(spawn.x / map.tileW);
    const visited = new Set([first]);
    const queue = [first];
    for (let i = 0; i < queue.length; i++) {
      const tile = queue[i], x = tile % layer.width, y = Math.floor(tile / layer.width);
      for (const [cx, cy] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const next = cy * layer.width + cx;
        if (cx < 0 || cy < 0 || cx >= layer.width || cy >= layer.height || layer.data[next] || visited.has(next)) continue;
        visited.add(next);
        queue.push(next);
      }
    }
    const marks = map.objects.filter(o => o.type === 'wild_spawn');
    expect(marks).toHaveLength(2);
    for (const o of marks) {
      const creature = findRouteCreature(o.properties.creatureId);
      expect(creature?.location).toBe(name);
      expect(seen.has(creature!.id)).toBe(false);
      seen.add(creature!.id);
      expect(visited.has(Math.floor(o.y / map.tileH) * layer.width + Math.floor(o.x / map.tileW))).toBe(true);
      expect(map.objects.some(a => ['exit', 'trainer', 'boss', 'zone'].includes(a.type) && pointInRect(o.x, o.y, a))).toBe(false);
    }
  }
  expect([...seen].sort()).toEqual(ROUTE_CREATURES.map(x => x.id).sort());
});

it('les six monstres ont cinq poses propres, avec des entrées différentes des trois créatures classiques', () => {
  const dir = 'public/assets/sprites/rpg_creatures/';
  const atlas = parseManifest(JSON.parse(readFileSync(dir + 'rpg_creatures.json', 'utf8')));
  const png = readFileSync(dir + atlas.image);
  expect([png.readUInt32BE(16), png.readUInt32BE(20), png[25]]).toEqual([640, 768, 6]);
  const poses = ROUTE_CREATURES.flatMap(x => ['', '_guard', '_jab', '_attack', '_hit'].map(suffix => atlas.tags[x.artTag + suffix].from));
  expect(poses).toHaveLength(30);
  expect(new Set(poses).size).toBe(30);
  expect(new Set(BESTIARY.map(c => c.id)).size).toBe(9);
});

it('le bestiaire enregistre par espèce, pas par modèle de combat, sans valider les défis', () => {
  const data = new Map<string, string>();
  const storage = { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => { data.set(key, value); } };
  recordCreatureDiscovery('explorer', storage);
  recordRouteCreatureDiscovery('buffer-overflow', storage);
  recordRouteCreatureDiscovery('buffer-overflow', storage);
  recordRouteCreatureDiscovery('inexistant', storage);
  expect(readCommandDex(storage)).toEqual(['monstre:golem-rouille', 'monstre:buffer-overflow']);
  expect(adventureVictoryKey('wild', 'explorer', new Set())).toBeUndefined();
});
