import { describe, expect, it } from 'vitest';
import { loadAllMaps, validateMaps, isBlockedPx, type MapData } from '../server/world/mapData.ts';
import { World, PLAYER_R } from '../server/world/world.ts';
import { RoomId } from '../src/shared/protocol/messages.ts';
const maps = loadAllMaps();
const ring = ['route_nord', 'route_est', 'route_sud', 'route_ouest'] as const;
const city = ['parvis', 'park', 'park', 'parvis'] as const;
function reachable(map: MapData, start: {x:number;y:number}, end: {x:number;y:number}) {
  const tile = map.tileW;
  const ix = (x:number,y:number) => Math.floor(y / tile) * map.width + Math.floor(x / tile);
  const a = ix(start.x,start.y), b = ix(end.x,end.y);
  const seen = new Set([a]), queue = [a], prev = new Map<number,number>();
  for (let i=0;i<queue.length && !seen.has(b);i++) {
    const n=queue[i], x=n%map.width, y=Math.floor(n/map.width);
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx=x+dx,ny=y+dy, k=ny*map.width+nx;
      if(nx<0||ny<0||nx>=map.width||ny>=map.height||seen.has(k)) continue;
      const px=(nx+.5)*tile,py=(ny+.5)*tile;
      if([[px,py],[px-PLAYER_R,py],[px+PLAYER_R,py],[px,py-PLAYER_R],[px,py+PLAYER_R]].some(([x,y])=>isBlockedPx(map,x,y))) continue;
      seen.add(k);prev.set(k,n);queue.push(k);
    }
  }
  if(!seen.has(b)) throw new Error('Pas de chemin '+map.roomId+' '+a+' → '+b);
  const path:number[]=[]; for(let k=b;k!==a;k=prev.get(k)!) path.unshift(k);
  return path.map(k=>({x:(k%map.width+.5)*tile,y:(Math.floor(k/map.width)+.5)*tile}));
}
describe('ceinture de la ville',()=>{
  it('quatre routes, deux voisins réciproques et un accès ville par route',()=>{
    expect(validateMaps(maps)).toEqual([]);
    ring.forEach((id,i)=>{
      expect(RoomId.options).toContain(id);
      const m=maps.get(id)!;
      const expected=[ring[(i+3)%4],ring[(i+1)%4],city[i]].sort();
      expect(m.doors.map(d=>d.targetRoom).sort()).toEqual(expected);
      const monsters = m.food?.filter(f => f.kind === 'monstre') ?? [];
      expect(monsters).toHaveLength(2);
      for (const monster of monsters) for (const spawn of m.spawns) expect(() => reachable(m, spawn, monster)).not.toThrow();
      for(const d of m.doors){
        const target=maps.get(d.targetRoom)!;
        expect(target.doors.some(back=>back.targetRoom===id)).toBe(true);
        const point={x:d.rect.x+d.rect.w/2,y:d.rect.y+d.rect.h/2};
        for(const s of m.spawns) expect(()=>reachable(m,s,point)).not.toThrow();
      }
    });
  });
  it('fait le tour complet de la ville en marchant sur les cases du serveur',()=>{
    const world=new World(maps);
    const p=world.addPlayer({id:'route-test',name:'Test',avatar:'tux',color:'#fff',title:''},'park',0);
    let now=0;
    for(const target of ['route_est','route_sud','route_ouest','route_nord','route_est','park']){
      const m=maps.get(p.roomId)!,door=m.doors.find(d=>d.targetRoom===target)!;
      const point={x:door.rect.x+door.rect.w/2,y:door.rect.y+door.rect.h/2};
      for(const step of reachable(m,p,point)){
        now+=1000;
        expect(world.movePlayer(p.user.id,step.x,step.y,'down',false,now).status).toBe('ok');
      }
      expect(world.tryDoor(p.user.id,door.doorId,now).ok).toBe(true);
      expect(p.roomId).toBe(target);
    }
  });
  it('les sorties extérieures réservées restent fermées avant extension',()=>{
    const outer=['N','E','S','W'];
    ring.forEach((id,i)=>{
      const m=maps.get(id)!;const side=outer[i];
      const x=side==='W'?16:side==='E'?m.width*32-16:20*32+16;
      const y=side==='N'?16:side==='S'?m.height*32-16:14*32+16;
      expect(isBlockedPx(m,x,y)).toBe(true);
    });
  });
});
