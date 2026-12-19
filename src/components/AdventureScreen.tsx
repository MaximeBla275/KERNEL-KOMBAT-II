import { recordCreatureDiscovery, recordRouteCreatureDiscovery } from '../client/commandDex';
import { findCreature, findRouteCreature, type RouteCreature } from '../shared/bestiary';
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
import { expeditionAvatarSheets } from '../shared/playerAvatars';
import { FIGHTER_MANIFEST_SHEET } from '../engine/spriteSheetLoader';
import { loadGameSettings } from '../client/settingsStorage';
import { HealthBar } from './battle/HealthBar';
import { RPG_MAX_HP, RPG_RECOVERY_HP } from '../shared/world/food';
import type { UserProfile } from '../types/multiplayer';
import { soundEngine } from '../engine/soundEngine';
import { roomMusic } from '../shared/world/roomMusic';
import { SettingsModal } from './SettingsModal';
import { getFighterById } from '../data/fightersAndStages';
import {
  ADVENTURE_MAPS,
  adventureChallenge,
  adventureTrialProgress,
  adventureVictoryKey,
  BOSS_FIGHTER,
  ENCOUNTER_COOLDOWN_MS,
  findSpawn,
  DEFAULT_ADVENTURE_SAVE,
  resumeAdventure,
  pickWildFighter,
  pointInRect,
  resolveExit,
  rollEncounter,
  type AdventureSave,
  type AdventureEncounterKind,
} from '../shared/adventure';
import type { FighterId, StageId } from '../types/game';

interface AdventureScreenProps {
  onExit: () => void;
  onSave: (save: AdventureSave) => Promise<boolean>;
  onReload?: () => void;
  initialSave: AdventureSave;
  player: UserProfile;
  status: string;
}

interface BattleState {
  kind: AdventureEncounterKind;
  p2Id: FighterId;
  label: string;
  creature?: RouteCreature;
}

const CW = 960;
const CH = 640;
const SPEED = 130; // px/s
const PLAYER_R = 10;
const CREATURE_REACH = 34;

export function AdventureScreen({ onExit, onSave, onReload, initialSave, player, status }: AdventureScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<{ map: ClientMap; tsj: ReturnType<typeof parseTsj>; img: HTMLImageElement } | null>(null);
  const sheetRef = useRef<Awaited<ReturnType<typeof loadSpriteSheet>> | null>(null);
  const creatureArtRef = useRef<NonNullable<typeof sheetRef.current> | null>(null);
  const encounterArtRef = useRef<NonNullable<typeof sheetRef.current> | null>(null);
  const opponentsRef = useRef(new Map<string, NonNullable<typeof sheetRef.current>>());
  const posRef = useRef({ x: 2 * 32, y: 10 * 32, dir: 'down' as 'up' | 'down' | 'left' | 'right', moving: false });
  const keysRef = useRef(new Set<string>());
  const lastEncounterRef = useRef(0);
  const nearbyCreature = useRef<RouteCreature | null>(null);
  const [approachable, setApproachable] = useState<RouteCreature | null>(null);
  const [save, setSave] = useState<AdventureSave>(() => resumeAdventure(initialSave));
  const saveRef = useRef(save);
  const writeRef = useRef(onSave);
  writeRef.current = onSave;
  const lastSaved = useRef(JSON.stringify(initialSave));
  const inFlight = useRef<Promise<boolean> | null>(null);
  const [saving, setSaving] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [errorLoading, setErrorLoading] = useState(false);
  const leavingRef = useRef(false);
  const retryBlocked = useRef(false);
  const suppressedFight = useRef<string | null>(null);
  const [mapId, setMapId] = useState<string>(() => save.mapId);
  const mapIdRef = useRef(mapId);
  mapIdRef.current = mapId;
  const pendingSpawnRef = useRef<string | null>(null); // spawn visé au prochain chargement de carte
  const firstLoadRef = useRef(true);
  const defeatedRef = useRef(new Set<string>(save.defeated)); // ids d'objets trainer/boss déjà battus
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [victory, setVictory] = useState(save.bossDefeated);
  const [msg, setMsg] = useState('Suis les chemins. Les zones de hautes herbes abritent des créatures.');
  const [, setTick] = useState(0);
  const battleRef = useRef<BattleState | null>(null);
  battleRef.current = battle;
  useEffect(() => {
    if (!battle) soundEngine.setMusicTrack(victory ? 'double_credit' : roomMusic(mapId));
  }, [mapId, battle, victory]);

  const [settings, setSettings] = useState(loadGameSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const p1Id = player.avatarId;
  const startHp = useRef(save.hp);
  const trials = adventureTrialProgress(save.defeated);
  const healthPct = save.hp * 100 / RPG_MAX_HP;

  function checkpoint(patch: Partial<AdventureSave> = {}) {
    const loaded = mapRef.current?.map.roomId === mapIdRef.current;
    const pos = loaded ? { mapId: mapIdRef.current, x: Math.floor(posRef.current.x), y: Math.floor(posRef.current.y) } : {};
    const next = { ...saveRef.current, ...pos, defeated: [...defeatedRef.current], ...patch };
    if (JSON.stringify(next) !== JSON.stringify(saveRef.current)) {
      saveRef.current = next;
      setSave(next);
    }
    return next;
  }

  async function flush(retry = false): Promise<boolean> {
    if (retry) retryBlocked.current = false;
    if (retryBlocked.current) return false;
    if (inFlight.current) {
      if (!await inFlight.current) return false;
      return flush();
    }
    const next = checkpoint();
    const json = JSON.stringify(next);
    if (lastSaved.current === json) return true;
    setSaving(true);
    const request = writeRef.current(next);
    inFlight.current = request;
    try {
      const ok = await request;
      if (ok) lastSaved.current = json;
      else retryBlocked.current = true;
      return ok;
    } finally {
      inFlight.current = null;
      setSaving(false);
    }
  }

  async function leave() {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setExiting(true);
    keysRef.current.clear();
    if (await flush(true)) onExit();
    else {
      leavingRef.current = false;
      setExiting(false);
    }
  }
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => {
    const timer = window.setInterval(() => { if (!inFlight.current) void flushRef.current(); }, 1800);
    const pause = () => { if (document.hidden && !inFlight.current) void flushRef.current(); };
    document.addEventListener('visibilitychange', pause);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', pause); };
  }, []);

  // Le portrait choisi au compte suit le joueur en exploration ; l’arène garde son FighterId séparé.
  const avatarId = player.playerAvatarId;
  useEffect(() => {
    let alive = true;
    sheetRef.current = null;
    void (async () => {
      for (const name of expeditionAvatarSheets(avatarId)) {
        const sheet = await loadSpriteSheet(name).catch(() => null);
        if (!alive) return;
        if (sheet) { sheetRef.current = sheet; return; }
      }
    })();
    return () => { alive = false; };
  }, [avatarId]);

  function nearbySpawn() {
    const map = mapRef.current?.map;
    if (!map) return null;
    const pos = posRef.current;
    let bestDistance = CREATURE_REACH;
    let best: RouteCreature | null = null;
    for (const o of map.objects) {
      if (o.type !== 'wild_spawn') continue;
      const creature = findRouteCreature(o.properties.creatureId);
      const distance = Math.hypot(pos.x - o.x, pos.y - o.y);
      if (creature && distance <= bestDistance) { bestDistance = distance; best = creature; }
    }
    return best;
  }

  function startVisibleFight() {
    if (battleRef.current || leavingRef.current || saveRef.current.bossDefeated ||
        Date.now() - lastEncounterRef.current <= ENCOUNTER_COOLDOWN_MS) return;
    const creature = nearbySpawn();
    if (!creature) return;
    const battle: BattleState = { kind: 'wild', p2Id: creature.fighterId, label: creature.name, creature };
    keysRef.current.clear();
    startHp.current = resumeAdventure(saveRef.current).hp;
    battleRef.current = battle;
    setBattle(battle);
  }

  // Chargement de la carte (une par mapId de l'aventure)
  useEffect(() => {
    let alive = true;
    mapRef.current = null;
    setErrorLoading(false);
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
      if (map.objects.some(o => o.type === 'wild_spawn')) {
        void loadSpriteSheet('rpg_creatures').then(sheet => {
          if (alive) creatureArtRef.current = sheet;
        }).catch(() => { /* Le repère et son nom restent visibles sans sprite. */ });
      }
      void loadSpriteSheet('rpg_rencontres').catch(() => null).then(atlas => {
        if (!alive) return;
        encounterArtRef.current = atlas;
        for (const o of map.objects) {
          if (o.type !== 'trainer' && o.type !== 'boss') continue;
          const fighterId = String(o.properties.fighterId);
          const name = FIGHTER_MANIFEST_SHEET[fighterId as FighterId];
          if (name && !Object.hasOwn(atlas?.manifest.tags ?? {}, fighterId) && !opponentsRef.current.has(fighterId)) {
            void loadSpriteSheet(name).then(sprite => {
              if (alive) opponentsRef.current.set(fighterId, sprite);
            }).catch(() => { /* Le repère reste visible si aucune planche ne peut charger. */ });
          }
        }
      });
      if (!alive) return;
      mapRef.current = { map, tsj, img };
      // position : spawn visé (transition), sinon sauvegarde (1er chargement), sinon spawn default
      const p = posRef.current;
      if (pendingSpawnRef.current) {
        const sp = findSpawn(map.objects, pendingSpawnRef.current);
        if (sp) { p.x = sp.x; p.y = sp.y; }
        pendingSpawnRef.current = null;
      } else if (firstLoadRef.current) {
        const current = saveRef.current;
        const col = map.layers.find(layer => layer.name === 'collision');
        const x = Math.floor(current.x / map.tileW), y = Math.floor(current.y / map.tileH);
        const invalid = x < 0 || y < 0 || x >= map.width || y >= map.height || (col && col.data[y * col.width + x] !== 0);
        const sp = invalid || initialSave.hp === 0 ? findSpawn(map.objects, 'default') : current;
        if (sp) { p.x = sp.x; p.y = sp.y; }
        // Reprise sur la carte, jamais déclenchement automatique d'un duel
        // au point exact où le navigateur a fermé une ancienne rencontre.
        const standing = map.objects.find(o => (o.type === 'trainer' || o.type === 'boss') && pointInRect(p.x, p.y, o));
        if (standing) suppressedFight.current = `${standing.type}:${standing.properties.fighterId}`;
      } else {
        const sp = findSpawn(map.objects, 'default');
        if (sp) { p.x = sp.x; p.y = sp.y; }
      }
      firstLoadRef.current = false;
      setTick((t) => t + 1);
      void flushRef.current();
    })().catch(() => { if (alive) setErrorLoading(true); });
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
          if (ex && pointInRect(p.x, p.y, ex)) void leaveRef.current();
          else if (!e.repeat) startVisibleFight();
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
      if (!m || battleRef.current || leavingRef.current || saveRef.current.bossDefeated) return;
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
      const near = nowMs - lastEncounterRef.current > ENCOUNTER_COOLDOWN_MS ? nearbySpawn() : null;
      if (nearbyCreature.current !== near) {
        nearbyCreature.current = near;
        setApproachable(near);
      }
      if (suppressedFight.current && !m.map.objects.some(o => `${o.type}:${o.properties.fighterId}` === suppressedFight.current && pointInRect(p.x, p.y, o))) suppressedFight.current = null;
      for (const o of m.map.objects) {
        if (o.type === 'exit') {
          const r = resolveExit(o.properties);
          if (r.kind === 'map' && pointInRect(p.x, p.y, o)) {
            mapRef.current = null;
            pendingSpawnRef.current = r.spawnId;
            setMapId(r.mapId);
            setMsg(`→ ${ADVENTURE_MAPS[r.mapId]?.name ?? r.mapId}`);
            return;
          }
        } else if (o.type === 'zone' && o.properties.encounter === 'wild') {
          if (!near && p.moving && pointInRect(p.x, p.y, o) && nowMs - lastEncounterRef.current > ENCOUNTER_COOLDOWN_MS) {
            lastEncounterRef.current = nowMs;
            if (rollEncounter(Math.random)) {
              const f = pickWildFighter(Math.random);
              const name = findCreature(f)?.name ?? getFighterById(f).name;
              setMsg(`Rencontre sauvage : ${name} !`);
              keysRef.current.clear();
              startHp.current = resumeAdventure(saveRef.current).hp;
              setBattle({ kind: 'wild', p2Id: f, label: name });
              return;
            }
          }
        } else if (o.type === 'trainer' || o.type === 'boss') {
          const id = String(o.properties.fighterId);
          if (suppressedFight.current === `${o.type}:${id}` || nowMs - lastEncounterRef.current <= ENCOUNTER_COOLDOWN_MS || !pointInRect(p.x, p.y, o)) continue;
          const challenge = adventureChallenge(o.type, id, defeatedRef.current);
          if (challenge.status === 'locked') {
            const { remaining } = adventureTrialProgress(defeatedRef.current);
            setMsg(`Combat ultime verrouillé. Défis restants : ${remaining.map(trial => trial.name).join(', ')}.`);
            continue;
          }
          if (challenge.status === 'ready') {
            const label = getFighterById(challenge.fighterId).name;
            setMsg(o.type === 'boss' ? `Combat ultime : ${label} !` : `Défi du scénario : ${label} !`);
            keysRef.current.clear();
            startHp.current = resumeAdventure(saveRef.current).hp;
            setBattle({ kind: o.type, p2Id: challenge.fighterId, label });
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
        if (o.type === 'wild_spawn') {
          const creature = findRouteCreature(o.properties.creatureId);
          if (!creature) continue;
          if (o.x + offsetX < -40 || o.x + offsetX > CW + 40 || o.y + offsetY < -20 || o.y + offsetY > CH + 58) continue;
          const art = creatureArtRef.current;
          const pose = art?.manifest.tags[creature.artTag];
          ctx.fillStyle = '#0b1325';
          ctx.beginPath();
          ctx.ellipse(o.x, o.y, 13, 4, 0, 0, Math.PI * 2);
          ctx.fill();
          if (art && pose) drawSpriteFrame(ctx, art, pose.from, o.x - 26, o.y - 49, 52, 52);
          else {
            ctx.fillStyle = '#86efac';
            ctx.fillRect(o.x - 7, o.y - 14, 14, 14);
          }
          ctx.textAlign = 'center';
          ctx.fillStyle = '#bbf7d0';
          ctx.font = 'bold 10px monospace';
          ctx.fillText(creature.name, o.x, o.y - 49);
        } else if (o.type === 'zone' && m.map.roomId === 'aventure_temple') {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.18)';
          ctx.fillRect(o.x, o.y, o.width, o.height);
        } else if (o.type === 'trainer' || o.type === 'boss') {
          const fighterId = String(o.properties.fighterId);
          const defeated = defeatedRef.current.has(`${o.type}:${fighterId}`);
          const encounterArt = encounterArtRef.current;
          const mapPose = encounterArt && Object.hasOwn(encounterArt.manifest.tags, fighterId)
            ? encounterArt.manifest.tags[fighterId] : undefined;
          const sprite = mapPose ? encounterArt : opponentsRef.current.get(fighterId);
          const idle = mapPose ?? sprite?.manifest.tags.idle;
          if (sprite && idle) {
            const h = o.type === 'boss' ? 64 : mapPose ? 54 : 48;
            const w = Math.round(h * sprite.manifest.frameW / sprite.manifest.frameH);
            ctx.globalAlpha = defeated ? .55 : 1;
            const foot = mapPose ? Math.round(h * .95) : h;
            drawSpriteFrame(ctx, sprite, idle.from, Math.round(o.x + (o.width - w) / 2), Math.round(o.y + o.height - foot), w, h);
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
      // Le point d’appui du sprite et les collisions du personnage sont distincts.
      const sh = sheetRef.current;
      if (sh) {
        const fi = worldAvatarFrame(sh.manifest, { dir: p.dir, anim: p.moving ? 'walk' : 'idle', now });
        const modern = sh.manifest.name.startsWith('rpg_');
        const scale = (modern ? 54 : 44) / sh.manifest.frameH;
        const foot = modern ? 0.95 : 1;
        drawSpriteFrame(ctx, sh, fi, Math.round(p.x - (sh.manifest.frameW * scale) / 2), Math.round(p.y - sh.manifest.frameH * foot * scale), Math.round(sh.manifest.frameW * scale), Math.round(sh.manifest.frameH * scale));
      } else {
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(p.x - 10, p.y - 24, 20, 24);
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onMatchEnd = (summary: MatchSummaryData) => {
    const b = battleRef.current;
    if (!b) return;
    battleRef.current = null;
    if (b.creature) recordRouteCreatureDiscovery(b.creature.id);
    else if (b.kind === 'wild') recordCreatureDiscovery(b.p2Id);
    lastEncounterRef.current = Date.now();
    keysRef.current.clear();
    setBattle(null);
    const current = saveRef.current;
    if (summary.winner === 'p1') {
      const key = adventureVictoryKey(b.kind, b.p2Id, defeatedRef.current);
      if (key) defeatedRef.current.add(key);
      const bossWon = key === `boss:${BOSS_FIGHTER}`;
      checkpoint({ battlesWon: current.battlesWon + 1, bossDefeated: current.bossDefeated || bossWon });
      if (bossWon) setVictory(true);
      else if (key && adventureTrialProgress(defeatedRef.current).unlocked) setMsg('Tous les défis sont gagnés. Le combat ultime t’attend au temple !');
      else setMsg(`Victoire contre ${b.label} ! La route continue.`);
    } else {
      const m = mapRef.current;
      const sp = m ? findSpawn(m.map.objects, 'default') : null;
      if (sp) Object.assign(posRef.current, sp);
      checkpoint({ battlesLost: current.battlesLost + 1, hp: current.hp === 0 ? RPG_RECOVERY_HP : current.hp });
      setMsg(summary.winner === 'p2' ? `${b.label} gagne. Retour au départ…` : 'Match nul. Retour au départ…');
    }
    void flush();
  };

  const saveNotice = <div className="w-full max-w-[960px] text-xs text-slate-300">
    {status ? <p role="alert">{status} <button type="button" className="underline" onClick={onReload ?? (() => { void flush(true); })}>{onReload ? 'Recharger la partie' : 'Réessayer'}</button></p>
      : <p role="status">{saving ? 'Sauvegarde…' : 'Sauvegarde automatique sur ton compte'}</p>}
  </div>;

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
              defeatedRef.current.clear();
              const fresh = { ...DEFAULT_ADVENTURE_SAVE };
              if (mapIdRef.current !== fresh.mapId) mapRef.current = null;
              saveRef.current = fresh;
              setSave(fresh);
              Object.assign(posRef.current, { x: fresh.x, y: fresh.y });
              pendingSpawnRef.current = 'default';
              lastEncounterRef.current = Date.now();
              setMapId('aventure');
              setVictory(false);
              void flush(true);
              setMsg('Nouvelle aventure — Route 01 !');
            }}
            className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-amber-500/20 border border-amber-400/60 text-amber-300 hover:bg-amber-500/30"
          >
            REJOUER
          </button>
          <button
            onClick={() => void leave()}
          disabled={exiting}
            className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
          >
            ROOT CAFÉ
          </button>
        </div>
        {saveNotice}
      </div>
    );
  }

  if (battle) {
    return (
      <div>
      <BattleArena
        p1Id={p1Id}
        p2Id={battle.p2Id}
        stageId={'openspace' as StageId}
        mode="arcade"
        settings={settings}
        p1Name={player.displayName ?? player.username}
        p2Name={battle.kind === 'wild' ? battle.label : undefined}
        opponentSkin={battle.creature?.artTag}
        expedition={{ initialHp: startHp.current, onHealth: hp => { checkpoint({ hp: Math.floor(hp) }); } }}
        onOpenSettings={() => setSettingsOpen(true)}
        onExitToSelect={() => {
          if (battle.kind !== 'wild') suppressedFight.current = `${battle.kind}:${battle.p2Id}`;
          battleRef.current = null;
          setBattle(null);
          keysRef.current.clear();
          lastEncounterRef.current = Date.now();
          const current = saveRef.current;
          if (current.hp === 0) {
            const sp = mapRef.current ? findSpawn(mapRef.current.map.objects, 'default') : null;
            if (sp) Object.assign(posRef.current, sp);
            checkpoint({ hp: RPG_RECOVERY_HP, battlesLost: current.battlesLost + 1 });
          }
          void flush();
          setMsg(current.hp === 0 ? 'K.O. ! Retour au départ…' : 'Fuite ! Retour sur la route.');
        }}
        onMatchEnd={onMatchEnd}
      />
      <SettingsModal open={settingsOpen} settings={settings} onChange={setSettings} onClose={() => setSettingsOpen(false)} />
      {status && saveNotice}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col items-center gap-3 p-4">
      <div className="w-full max-w-[960px] flex items-center justify-between px-2 py-2 bg-slate-950/80 border border-slate-800">
        <span className="font-['Press_Start_2P'] text-[10px] text-amber-400">
          AVENTURE — {ADVENTURE_MAPS[mapId]?.name ?? mapId} · {save.battlesWon}⚔ {save.battlesLost}☠ {save.bossDefeated ? '· BOSS VAINCU 🏆' : ''}
        </span>
        <button
          onClick={() => void leave()}
          disabled={exiting}
          className="font-['Press_Start_2P'] text-[9px] px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
        >
          QUITTER
        </button>
      </div>
      <div className="w-full max-w-64">
        <p className="mb-1 text-center text-xs text-amber-100">PV de l’expédition</p>
        <HealthBar hp={save.hp} maxHp={RPG_MAX_HP} pct={healthPct} trailPct={healthPct} side="left" showValue />
      </div>
      <details className="w-full max-w-[960px] rounded border border-amber-900 bg-slate-950/85 px-3 py-2 text-xs text-amber-100">
        <summary className="cursor-pointer font-semibold">
          Défis : {trials.completed}/{trials.total} · Combat ultime {trials.unlocked ? 'débloqué' : 'verrouillé'}
        </summary>
        <p className="my-1 text-slate-300">Seules les victoires contre les combattants du scénario ouvrent le combat ultime. Les rencontres sauvages comptent à part.</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {trials.remaining.map(trial => <li key={trial.fighterId}>{ADVENTURE_MAPS[trial.mapId].name} : {trial.name}</li>)}
          {trials.unlocked && <li>Bill Gates t’attend au Temple Linux.</li>}
        </ul>
      </details>
      {saveNotice}
      {errorLoading && <p role="alert">La carte n’a pas pu être chargée. La sauvegarde reste intacte.</p>}
      {approachable && <button type="button" onClick={startVisibleFight}
          className="rounded border border-emerald-500/60 bg-emerald-950 px-3 py-1 text-xs text-emerald-100">
        Affronter {approachable.name} (E)
      </button>}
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
