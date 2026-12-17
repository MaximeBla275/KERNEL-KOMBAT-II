import { recordCreatureDiscovery } from '../client/commandDex';
import { BESTIARY_FIGHTERS, findCreature } from '../shared/bestiary';
// Écran AVENTURE (RPG simple, solo) : on marche sur la carte aventure.tmj, les hautes
// herbes (objets `zone`) déclenchent des combats sauvages contre l'IA existante,
// les `trainer` lancent des duels fixes, le `boss` (gates) termine l'aventure.
// Moteur de combat commun réutilisé tel quel (BattleArena + useBattleLoop).
import React, { useEffect, useRef, useState } from 'react';
import { BattleArena, type MatchSummaryData } from './BattleArena';
import { IconSprite } from './IconSprite';
import { loadSpriteSheet, drawSpriteFrame } from '../engine/spriteManifestLoader';
import { parseTmj, parseTsj, tileSrcRect, type ClientMap } from '../shared/world/tmj';
import { worldAvatarFrame } from '../shared/spritesManifest';
import { FIGHTER_MANIFEST_SHEET } from '../engine/spriteSheetLoader';
import { loadGameSettings } from '../client/settingsStorage';
import { loadProfile } from '../client/profile';
import { getFighterById } from '../data/fightersAndStages';
import {
  ADVENTURE_MAPS,
  BOSS_FIGHTER,
  ENCOUNTER_COOLDOWN_MS,
  findSpawn,
  loadAdventureSave,
  pickWildFighter,
  pointInRect,
  resolveExit,
  rollEncounter,
  saveAdventureSave,
  type AdventureSave,
} from '../shared/adventure';
import type { FighterId, StageId } from '../types/game';

interface AdventureScreenProps {
  onExit: () => void;
}

type BattleKind = 'wild' | 'trainer' | 'boss';
interface BattleState {
  kind: BattleKind;
  p2Id: FighterId;
  label: string;
}

const CW = 960;
const CH = 640;
const SPEED = 130; // px/s
const PLAYER_R = 10;
const pickEncounter = (map: string) => map === 'aventure'
  ? BESTIARY_FIGHTERS[Math.floor(Math.random() * BESTIARY_FIGHTERS.length)]
  : pickWildFighter(Math.random);

export function AdventureScreen({ onExit }: AdventureScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<{ map: ClientMap; tsj: ReturnType<typeof parseTsj>; img: HTMLImageElement } | null>(null);
  const sheetRef = useRef<Awaited<ReturnType<typeof loadSpriteSheet>> | null>(null);
  const opponentsRef = useRef(new Map<string, NonNullable<typeof sheetRef.current>>());
  const posRef = useRef({ x: 2 * 32, y: 10 * 32, dir: 'down' as 'up' | 'down' | 'left' | 'right', moving: false });
  const keysRef = useRef(new Set<string>());
  const lastEncounterRef = useRef(0);
  const [save, setSave] = useState<AdventureSave>(() => loadAdventureSave(window.localStorage));
  const [mapId, setMapId] = useState<string>(() => save.mapId);
  const mapIdRef = useRef(mapId);
  mapIdRef.current = mapId;
  const pendingSpawnRef = useRef<string | null>(null); // spawn visé au prochain chargement de carte
  const firstLoadRef = useRef(true);
  const defeatedRef = useRef(new Set<string>(save.defeated)); // ids d'objets trainer/boss déjà battus
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [victory, setVictory] = useState(false);
  const [msg, setMsg] = useState('Suis les chemins. Les zones de hautes herbes abritent des créatures.');
  const [, setTick] = useState(0);
  const battleRef = useRef<BattleState | null>(null);
  battleRef.current = battle;

  const settings = useRef(loadGameSettings()).current;
  const profile = useRef(loadProfile(window.localStorage)).current;
  const p1Id: FighterId = profile?.fighterId ?? 'linus';

  // chargement carte + avatar (une carte par mapId de l'aventure)
  useEffect(() => {
    let alive = true;
    const entry = ADVENTURE_MAPS[mapId] ?? ADVENTURE_MAPS.aventure;
    (async () => {
      const res = await fetch(`/assets/maps/${entry.file}`);
      const map = parseTmj(await res.json());
      const tsRef = map.tilesetSources[0];
      const tsj = parseTsj(await (await fetch(`/assets/maps/${tsRef.source}`)).json());
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = `/assets/maps/${tsRef.source.replace(/[^/]+$/, tsj.image)}`;
      });
      const sh = await loadSpriteSheet('avatar_chibi');
      for (const o of map.objects) {
        if (o.type !== 'trainer' && o.type !== 'boss') continue;
        const fighterId = String(o.properties.fighterId);
        const name = FIGHTER_MANIFEST_SHEET[fighterId as FighterId];
        if (name && !opponentsRef.current.has(fighterId)) {
          void loadSpriteSheet(name).then(sprite => {
            if (alive) opponentsRef.current.set(fighterId, sprite);
          }).catch(() => { /* Le repère reste visible si la planche ne peut pas charger. */ });
        }
      }
      if (!alive) return;
      mapRef.current = { map, tsj, img };
      sheetRef.current = sh;
      // position : spawn visé (transition), sinon sauvegarde (1er chargement), sinon spawn default
      const p = posRef.current;
      if (pendingSpawnRef.current) {
        const sp = findSpawn(map.objects, pendingSpawnRef.current);
        if (sp) { p.x = sp.x; p.y = sp.y; }
        pendingSpawnRef.current = null;
      } else if (firstLoadRef.current) {
        p.x = save.x; p.y = save.y;
      } else {
        const sp = findSpawn(map.objects, 'default');
        if (sp) { p.x = sp.x; p.y = sp.y; }
      }
      firstLoadRef.current = false;
      setTick((t) => t + 1);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapId]);

  // clavier
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const ae = document.activeElement as HTMLElement | null;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) return;
      if (battleRef.current) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      keysRef.current.add(e.code);
      if (e.code === 'KeyE') {
        const m = mapRef.current;
        const p = posRef.current;
        if (m) {
          const ex = m.map.objects.find((o) => o.type === 'exit' && resolveExit(o.properties).kind === 'quit');
          if (ex && pointInRect(p.x, p.y, ex)) onExit();
        }
      }
    };
    const up = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    const onBlur = () => keysRef.current.clear();
    const onVis = () => { if (document.hidden) keysRef.current.clear(); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [onExit]);

  // boucle de jeu : déplacement + collisions + rencontres
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const m = mapRef.current;
      if (!m || battleRef.current) return;
      const p = posRef.current;
      const keys = keysRef.current;
      let dx = 0;
      let dy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      p.moving = dx !== 0 || dy !== 0;
      if (p.moving) {
        if (Math.abs(dx) > Math.abs(dy)) {
          p.dir = dx > 0 ? 'right' : 'left';
        } else {
          p.dir = dy > 0 ? 'down' : 'up';
        }
        const len = Math.hypot(dx, dy);
        dx = (dx / len) * SPEED * dt;
        dy = (dy / len) * SPEED * dt;
        const blocked = (x: number, y: number) => {
          const col = m.map.layers.find((l) => l.name === 'collision');
          if (!col) return false;
          const cx = Math.floor(x / m.map.tileW);
          const cy = Math.floor(y / m.map.tileH);
          if (cx < 0 || cy < 0 || cx >= col.width || cy >= col.height) return true;
          return col.data[cy * col.width + cx] !== 0;
        };
        const nx = p.x + dx;
        const ny = p.y + dy;
        if (!blocked(nx + Math.sign(dx) * PLAYER_R, p.y) && !blocked(nx, p.y)) p.x = nx;
        if (!blocked(p.x, ny + Math.sign(dy) * PLAYER_R) && !blocked(p.x, ny)) p.y = ny;
      }

      // rencontres / triggers
      const nowMs = Date.now();
      for (const o of m.map.objects) {
        if (o.type === 'exit') {
          const r = resolveExit(o.properties);
          if (r.kind === 'map' && pointInRect(p.x, p.y, o)) {
            pendingSpawnRef.current = r.spawnId;
            setMapId(r.mapId);
            setMsg(`→ ${ADVENTURE_MAPS[r.mapId]?.name ?? r.mapId}`);
            return;
          }
        } else if (o.type === 'zone' && o.properties.encounter === 'wild') {
          if (p.moving && pointInRect(p.x, p.y, o) && nowMs - lastEncounterRef.current > ENCOUNTER_COOLDOWN_MS) {
            lastEncounterRef.current = nowMs;
            if (rollEncounter(Math.random)) {
              const f = pickEncounter(mapIdRef.current);
              setMsg(`Combat sauvage ! ${getFighterById(f).name} attaque !`);
              setBattle({ kind: 'wild', p2Id: f, label: findCreature(f)?.name ?? getFighterById(f).name });
              return;
            }
          }
        } else if (o.type === 'trainer' || o.type === 'boss') {
          const key = `${o.type}:${o.properties.fighterId}`;
          if (!defeatedRef.current.has(key) && nowMs - lastEncounterRef.current > ENCOUNTER_COOLDOWN_MS && pointInRect(p.x, p.y, o)) {
            const fid = String(o.properties.fighterId) as FighterId;
            const isBoss = o.type === 'boss';
            setMsg(isBoss ? `BOSS ! ${getFighterById(fid).name} bloque la route !` : `Dresseur : ${getFighterById(fid).name} !`);
            setBattle({ kind: isBoss ? 'boss' : 'trainer', p2Id: fid, label: getFighterById(fid).name });
            return;
          }
        }
      }

      // rendu
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#0b0e17';
      ctx.fillRect(0, 0, CW, CH);
      ctx.imageSmoothingEnabled = false;
      const shift = (size: number, view: number, player: number) => size <= view
        ? Math.round((view - size) / 2)
        : -Math.round(Math.max(0, Math.min(size - view, player - view / 2)));
      const offsetX = shift(m.map.width * m.map.tileW, CW, p.x);
      const offsetY = shift(m.map.height * m.map.tileH, CH, p.y);
      ctx.save();
      ctx.translate(offsetX, offsetY);
      for (const layer of m.map.layers) {
        if (layer.name === 'collision') continue;
        for (let i = 0; i < layer.data.length; i++) {
          const gid = layer.data[i];
          if (!gid) continue;
          const x = (i % layer.width) * m.map.tileW;
          const y = Math.floor(i / layer.width) * m.map.tileH;
          if (x + offsetX >= CW || y + offsetY >= CH || x + offsetX + m.map.tileW <= 0 || y + offsetY + m.map.tileH <= 0) continue;
          const r = tileSrcRect(m.tsj, m.map.tilesetSources[0].firstgid, gid);
          if (!r) continue;
          ctx.drawImage(m.img, r.sx, r.sy, r.sw, r.sh, x, y, m.map.tileW, m.map.tileH);
        }
      }
      // Terrain extérieur : les hautes herbes sont de vraies tuiles. Dans le temple,
      // la teinte indique encore les zones dangereuses sur la pierre.
      for (const o of m.map.objects) {
        if (o.type === 'zone' && m.map.roomId === 'aventure_temple') {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.18)';
          ctx.fillRect(o.x, o.y, o.width, o.height);
        } else if (o.type === 'trainer' || o.type === 'boss') {
          const fighterId = String(o.properties.fighterId);
          const defeated = defeatedRef.current.has(`${o.type}:${fighterId}`);
          const sprite = opponentsRef.current.get(fighterId);
          const idle = sprite?.manifest.tags.idle;
          if (sprite && idle) {
            const h = o.type === 'boss' ? 64 : 48;
            const w = Math.round(h * sprite.manifest.frameW / sprite.manifest.frameH);
            ctx.globalAlpha = defeated ? .55 : 1;
            drawSpriteFrame(ctx, sprite, idle.from, Math.round(o.x + (o.width - w) / 2), Math.round(o.y + o.height - h), w, h);
            ctx.globalAlpha = 1;
          } else {
            ctx.fillStyle = defeated ? 'rgba(148,163,184,0.25)' : 'rgba(251,191,36,0.35)';
            ctx.fillRect(o.x, o.y, o.width, o.height);
          }
        }
      }
      for (const o of m.map.objects) {
        if (o.type !== 'exit' || typeof o.properties.label !== 'string') continue;
        const x = Math.max(54, Math.min(m.map.width * m.map.tileW - 54, o.x + o.width / 2));
        const y = Math.max(16, Math.min(m.map.height * m.map.tileH - 16, o.y + o.height / 2));
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const width = Math.ceil(ctx.measureText(o.properties.label).width) + 12;
        ctx.fillStyle = '#0b1325';
        ctx.fillRect(x - width / 2, y - 10, width, 20);
        ctx.fillStyle = '#fcd34d';
        ctx.fillText(o.properties.label, x, y);
      }
      // joueur (avatar chibi du salon)
      const sh = sheetRef.current;
      if (sh) {
        const fi = worldAvatarFrame(sh.manifest, { dir: p.dir, anim: p.moving ? 'walk' : 'idle', now });
        const scale = 44 / sh.manifest.frameH;
        drawSpriteFrame(ctx, sh, fi, Math.round(p.x - (sh.manifest.frameW * scale) / 2), Math.round(p.y - sh.manifest.frameH * scale), Math.round(sh.manifest.frameW * scale), Math.round(sh.manifest.frameH * scale));
      } else {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(p.x - 10, p.y - 24, 20, 24);
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // hook de recette/debug (données publiques uniquement)
  useEffect(() => {
    (window as unknown as { __kk2adv?: unknown }).__kk2adv = {
      get pos() {
        return { ...posRef.current };
      },
      setPos(x: number, y: number) {
        posRef.current.x = x;
        posRef.current.y = y;
      },
      forceEncounter() {
        const f = pickEncounter(mapIdRef.current);
        setBattle({ kind: 'wild', p2Id: f, label: findCreature(f)?.name ?? getFighterById(f).name });
      },
      get battle() {
        return battleRef.current;
      },
      get mapId() {
        return mapIdRef.current;
      },
      get mapName() {
        return ADVENTURE_MAPS[mapIdRef.current]?.name ?? mapIdRef.current;
      },
      get save() {
        return save;
      },
    };
    return () => {
      delete (window as unknown as { __kk2adv?: unknown }).__kk2adv;
    };
  }, [save]);

  const persist = (patch: Partial<AdventureSave>) => {
    setSave((s) => {
      const next = {
        ...s,
        ...patch,
        mapId: mapIdRef.current,
        x: Math.round(posRef.current.x),
        y: Math.round(posRef.current.y),
        defeated: [...defeatedRef.current],
      };
      saveAdventureSave(next, window.localStorage);
      return next;
    });
  };

  const onMatchEnd = (s: MatchSummaryData) => {
    const b = battleRef.current;
    if (b?.kind === 'wild') recordCreatureDiscovery(b.p2Id);
    lastEncounterRef.current = Date.now();
    setBattle(null);
    if (s.winner === 'p1') {
      if (b?.kind === 'boss') {
        defeatedRef.current.add(`boss:${b.p2Id}`);
        persist({ battlesWon: save.battlesWon + 1, bossDefeated: true });
        setVictory(true);
        return;
      }
      if (b && b.kind !== 'wild') defeatedRef.current.add(`${b.kind}:${b.p2Id}`);
      persist({ battlesWon: save.battlesWon + 1 });
      setMsg(`Victoire contre ${b?.label ?? 'l’adversaire'} ! La route continue.`);
    } else {
      persist({ battlesLost: save.battlesLost + 1 });
      const m = mapRef.current;
      const sp = m ? findSpawn(m.map.objects, 'default') : null;
      posRef.current.x = sp ? sp.x : 2 * 32;
      posRef.current.y = sp ? sp.y : 10 * 32;
      setMsg(s.winner === 'p2' ? `K.O. ! ${b?.label ?? ''} gagne. Retour au départ…` : 'Match nul. Retour au départ…');
    }
  };

  if (victory) {
    return (
      <div className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col items-center justify-center gap-6 relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(74,222,128,0.12),transparent_60%)] pointer-events-none" />
        <h1 className="relative font-['Press_Start_2P'] text-lg md:text-2xl text-amber-400">AVENTURE TERMINÉE !</h1>
        <p className="relative font-['Press_Start_2P'] text-[10px] text-emerald-400">
          Boss {getFighterById(BOSS_FIGHTER).name} vaincu — {save.battlesWon} victoire(s), {save.battlesLost} défaite(s)
        </p>
        <div className="relative border-4 border-amber-400 bg-slate-950 p-3 shadow-[0_0_32px_rgba(251,191,36,0.35)]">
          <IconSprite sheet="pingouin_barbu" tag="down" size={192} animated />
        </div>
        <p className="relative text-xs font-terminal text-slate-300">
          Bonus de fin de jeu : le <span className="text-amber-300 font-bold">pingouin à barbichette</span> te salue ! 🐧
        </p>
        <div className="relative flex gap-4">
          <button
            onClick={() => {
              setVictory(false);
              defeatedRef.current.clear();
              pendingSpawnRef.current = 'default';
              setMapId('aventure');
              setMsg('Nouvelle aventure — Route 01 !');
            }}
            className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-amber-500/20 border border-amber-400/60 text-amber-300 hover:bg-amber-500/30"
          >
            REJOUER
          </button>
          <button
            onClick={onExit}
            className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
          >
            ACCUEIL
          </button>
        </div>
      </div>
    );
  }

  if (battle) {
    return (
      <BattleArena
        p1Id={p1Id}
        p2Id={battle.p2Id}
        stageId={'openspace' as StageId}
        mode="arcade"
        settings={settings}
        p1Name={profile?.pseudo}
        onOpenSettings={() => {}}
        onExitToSelect={() => {
          setBattle(null);
          lastEncounterRef.current = Date.now();
          setMsg('Fuite ! Retour sur la route.');
        }}
        onMatchEnd={onMatchEnd}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col items-center gap-3 p-4">
      <div className="w-full max-w-[960px] flex items-center justify-between px-2 py-2 bg-slate-950/80 border border-slate-800">
        <span className="font-['Press_Start_2P'] text-[10px] text-amber-400">
          AVENTURE — {ADVENTURE_MAPS[mapId]?.name ?? mapId} · {save.battlesWon}⚔ {save.battlesLost}☠ {save.bossDefeated ? '· BOSS VAINCU 🏆' : ''}
        </span>
        <button
          onClick={onExit}
          className="font-['Press_Start_2P'] text-[9px] px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
        >
          QUITTER
        </button>
      </div>
      <canvas ref={canvasRef} width={CW} height={CH} className="border border-slate-700 bg-black max-w-full" style={{ imageRendering: 'pixelated' }} />
      <p className="text-xs font-terminal text-slate-300 bg-slate-950/80 border border-slate-800 px-3 py-2 w-full max-w-[960px]">
        {msg}
      </p>
      <p className="text-[10px] font-terminal text-slate-500">
        ZQSD / flèches = bouger · marcher sur une sortie fléchée = changer de carte · E près de SORTIE = quitter · herbes hautes = combats sauvages · approche les personnages pour les défier
      </p>
    </div>
  );
}
