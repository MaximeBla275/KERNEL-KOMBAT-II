import { describe, expect, it } from 'vitest';
import { loadAllMaps, isBlockedPx, type MapData } from '../server/world/mapData.ts';
import { World, PLAYER_R } from '../server/world/world.ts';
import { nearFood } from '../src/shared/world/food';

const maps = loadAllMaps();
const graph = new Set<string>(['hall']);
for (const room of graph) for (const door of maps.get(room)!.doors) graph.add(door.targetRoom);

function inDoor(p: {x:number;y:number}, door: MapData['doors'][number]) {
  const d = door.rect;
  // Marge d'activation réelle du client WorldView (le serveur tolère +/-8).
  return p.x >= d.x-6 && p.x <= d.x+d.w+6 && p.y >= d.y-6 && p.y <= d.y+d.h+6;
}
function walkable(map: MapData, p: {x:number;y:number}) {
  return [[0,0],[PLAYER_R,0],[-PLAYER_R,0],[0,PLAYER_R],[0,-PLAYER_R]]
    .every(([dx,dy]) => !isBlockedPx(map,p.x+dx,p.y+dy));
}
function explore(map: MapData, spawn: {x:number;y:number}) {
  const at = (x:number,y:number) => Math.floor(y/map.tileH)*map.width + Math.floor(x/map.tileW);
  const a=at(spawn.x,spawn.y);
  const center=(i:number)=>({x:(i%map.width+.5)*map.tileW,y:(Math.floor(i/map.width)+.5)*map.tileH});
  const seen=new Set<number>(), previous=new Map<number,number>(), queue=[a];
  if(walkable(map,center(a))) seen.add(a);
  for(let i=0;i<queue.length && seen.has(a);i++){
    const n=queue[i],x=n%map.width,y=Math.floor(n/map.width);
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy,k=ny*map.width+nx;
      if(nx<0||ny<0||nx>=map.width||ny>=map.height||seen.has(k)||!walkable(map,center(k)))continue;
      seen.add(k);previous.set(k,n);queue.push(k);
    }
  }
  const points=[...seen].map(center);
  const pathTo=(pred:(p:{x:number;y:number})=>boolean)=>{
    const goal=[...seen].find(i=>pred(center(i)));
    if(goal===undefined) throw new Error('zone inaccessible : '+map.roomId);
    const path=[];for(let k=goal;k!==a;k=previous.get(k)!)path.unshift(center(k));
    return path;
  };
  return {points,pathTo};
}

describe('recette de navigation du campus',()=>{
  it('ne place aucun spawn dans la zone de déclenchement automatique d’une porte',()=>{
    for(const room of graph) {
      const map=maps.get(room)!;
      for(const spawn of map.spawns) {
        expect(map.doors.filter(d=>inDoor(spawn,d)).map(d=>d.doorId),room+':'+spawn.spawnId).toEqual([]);
      }
    }
  });
  it('connecte tous les spawns aux portes et aux points de rencontre réels',()=>{
    expect(graph.size).toBe(16);
    for(const room of graph) {
      const map=maps.get(room)!;
      for(const spawn of map.spawns) {
        const {points}=explore(map,spawn);
        expect(points.length,room+':'+spawn.spawnId).toBeGreaterThan(0);
        for(const door of map.doors) expect(points.some(p=>inDoor(p,door)),room+':'+door.doorId).toBe(true);
        for(const food of map.food??[]) expect(points.some(p=>nearFood(p,food)),room+':'+food.id).toBe(true);
      }
    }
  });
  it('rejoue la traversée Hall → Parc → Temple → Cathédrale → Sanctuaire et retour',()=>{
    const world=new World(maps);
    const p=world.addPlayer({id:'navigation-test',name:'Navigation',avatar:'tux',color:'#fff',title:''},'hall',0);
    let now=0;
    for(const target of ['park','temple_linux','cathedrale_linux','sanctuaire','cathedrale_linux','temple_linux','park','hall']) {
      const map=maps.get(p.roomId)!,door=map.doors.find(d=>d.targetRoom===target)!;
      for(const step of explore(map,p).pathTo(q=>inDoor(q,door))) {
        now+=1000;
        expect(world.movePlayer(p.user.id,step.x,step.y,'down',false,now).status).toBe('ok');
      }
      expect(world.tryDoor(p.user.id,door.doorId,now).ok).toBe(true);
      expect(p.roomId).toBe(target);
      expect(maps.get(target)!.doors.some(d=>inDoor(p,d))).toBe(false);
    }
  });
});
