// Vue du monde v2 (E2/E3-lite) : canvas 2D, carte .tmj du serveur, avatars issus des
// planches découpées (spritesManifest), mouvements clavier -> room:move (15 Hz),
// portes -> room:door, autres joueurs interpolés depuis room:delta.
import React, { useEffect, useRef, useState } from 'react';
import { WorldSocket, worldWsUrl, type WorldPlayerMsg } from '../../client/net/socket.ts';
import { loadSpriteSheet, drawSpriteFrame } from '../../engine/spriteManifestLoader.ts';
import { parseTmj, parseTsj, tileSrcRect, type ClientMap } from '../../shared/world/tmj.ts';
import type { UserProfile } from '../../types/multiplayer.ts';

interface LoadedMap {
  map: ClientMap;
  tsj: { image: string; imagewidth: number; imageheight: number; tilewidth: number; tileheight: number; columns: number };
  img: HTMLImageElement;
}

/** fighterId -> planche découpée (H1) ; les autres ont un avatar couleur de secours. */
const AVATAR_SHEETS: Record<string, string> = {
  tux: 'tux_mage_world',
  clippy: 'clippy_anim',
};

const WALK = 90;
const RUN = 150;
const SEND_HZ = 15;
const AVATAR_H = 56; // hauteur d'affichage d'un avatar (px)

export function WorldView({ token, user, onLogout }: { token: string; user: UserProfile; onLogout: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [roomName, setRoomName] = useState('…');
  const [status, setStatus] = useState('connexion…');
  const [online, setOnline] = useState(1);
  const [chat, setChat] = useState<Array<{ id: string; username: string; color: string; text: string }>>([]);
  const [notices, setNotices] = useState<string[]>([]);
  const [chatInput, setChatInput] = useState('');

  const sockRef = useRef<WorldSocket | null>(null);
  const mapsRef = useRef<Map<string, LoadedMap>>(new Map());
  const sheetsRef = useRef<Map<string, { manifest: import('../../shared/spritesManifest.ts').SpriteManifest; image: HTMLImageElement }>>(new Map());
  const selfRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const keysRef = useRef<Set<string>>(new Set());
  const lastDirRef = useRef<'up' | 'down' | 'left' | 'right'>('down');
  const doorCooldownRef = useRef(0);
  const [, setTick] = useState(0);
  const versionRef = useRef(0);

  // chargement d'une carte (.tmj + .tsj + image du tileset)
  const loadMap = async (roomId: string): Promise<LoadedMap | null> => {
    const cache = mapsRef.current;
    if (cache.has(roomId)) return cache.get(roomId)!;
    try {
      const res = await fetch(`/assets/maps/${roomId}.tmj`);
      const map = parseTmj(await res.json());
      const tsRef = map.tilesetSources[0];
      if (!tsRef) throw new Error('pas de tileset');
      const tsjRes = await fetch(`/assets/maps/${tsRef.source}`);
      const tsj = parseTsj(await tsjRes.json());
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = reject;
        im.src = `/assets/maps/${tsRef.source.replace(/[^/]+$/, tsj.image)}`;
      });
      const loaded = { map, tsj, img };
      cache.set(roomId, loaded);
      return loaded;
    } catch (e) {
      console.error('loadMap', roomId, e);
      return null;
    }
  };

  useEffect(() => {
    const sock = new WorldSocket(worldWsUrl(), token, {
      onWelcome: (roomId) => {
        setRoomName(roomId);
        setStatus('');
        loadMap(roomId).then(() => setTick((t) => t + 1));
      },
      onSnapshot: (roomId, players, chatLog) => {
        setRoomName(roomId);
        const me = players.find((p) => p.id === user.id);
        if (me) selfRef.current = { x: me.x, y: me.y };
        if (chatLog) setChat(chatLog.map((c) => ({ id: c.id, username: c.username, color: c.color, text: c.text })));
        loadMap(roomId).then(() => setTick((t) => t + 1));
        setOnline(players.length);
      },
      onChat: (entry) => {
        setChat((prev) => [...prev.slice(-29), { id: entry.id, username: entry.username, color: entry.color, text: entry.text }]);
      },
      onNotice: (text) => {
        setNotices((prev) => [...prev.slice(-3), text]);
        setTick((t) => t + 1);
      },
      onEnter: () => { setOnline(sock.players.size); versionRef.current++; setTick((t) => t + 1); },
      onLeave: () => { setOnline(sock.players.size); versionRef.current++; setTick((t) => t + 1); },
      onDelta: () => { versionRef.current++; },
      onCorrect: (x, y) => { selfRef.current = { x, y }; },
      onError: (code, msg) => setStatus(`${code}: ${msg}`),
      onClose: () => setStatus('déconnecté — reconnexion…'),
    });
    sockRef.current = sock;
    sock.connect();
    // hook de debug/recette : JAMAIS le socket (il contient le jeton) — uniquement des données publiques
    const dbg = {
      get roomId() { return sock.roomId; },
      get players() { return sock.players; },
    };
    (window as unknown as { __kk2world?: typeof dbg }).__kk2world = dbg;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return; // saisie chat
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      keysRef.current.add(e.code);
      // E près d'une table : s'asseoir / se lever (siège arbitré par le serveur)
      if (e.code === 'KeyE') {
        const sockNow = sockRef.current;
        if (!sockNow) return;
        const loaded = mapsRef.current.get(sockNow.roomId);
        const me = sockNow.players.get(user.id);
        if (loaded && me) {
          if (me.seat) {
            sockNow.sendStand();
          } else {
            const t = loaded.map.objects.find((o) => {
              if (o.type !== 'table') return false;
              const cx = o.x + o.width / 2, cy = o.y + o.height / 2;
              return Math.hypot(me.x - cx, me.y - cy) < 110;
            });
            if (t) {
              // siège libre côté serveur (occupation lue dans les joueurs assis du snapshot)
              const tableId = String(t.properties.tableId);
              const side1Taken = [...sockNow.players.values()].some(
                (pl) => pl.seat && String(pl.seat.tableId) === tableId && pl.seat.side === 1
              );
              const side = side1Taken ? 2 : 1;
              sockNow.sendSit(tableId, side);
            }
          }
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keysRef.current.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let raf = 0;
    let last = performance.now();
    let lastSend = 0;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      // --- mouvement local (prédiction) + envoi 15 Hz ---
      const keys = keysRef.current;
      const meNow = sockRef.current?.players.get(user.id);
      const seatedNow = !!meNow?.seat; // assis : le serveur ignore les déplacements
      let dx = 0, dy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
      if (!seatedNow && (dx !== 0 || dy !== 0)) {
        const len = Math.hypot(dx, dy);
        dx /= len; dy /= len;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
        lastDirRef.current = dir;
        const speed = run ? RUN : WALK;
        selfRef.current.x += dx * speed * dt;
        selfRef.current.y += dy * speed * dt;
        if (now - lastSend > 1000 / SEND_HZ) {
          lastSend = now;
          sock.sendMove(Math.round(selfRef.current.x), Math.round(selfRef.current.y), dir, run);
        }
      }

      // --- porte : envoi room:door si on est sur la zone ---
      const sockNow = sockRef.current;
      if (sockNow && now - doorCooldownRef.current > 800) {
        const loaded = mapsRef.current.get(sockNow.roomId);
        if (loaded) {
          for (const o of loaded.map.objects) {
            if (o.type !== 'door') continue;
            const p = selfRef.current;
            if (p.x >= o.x - 6 && p.x <= o.x + o.width + 6 && p.y >= o.y - 6 && p.y <= o.y + o.height + 6) {
              doorCooldownRef.current = now;
              sockNow.sendDoor(String(o.properties.doorId ?? ''));
              break;
            }
          }
        }
      }

      // --- rendu ---
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx || !sockNow) return;
      const loaded = mapsRef.current.get(sockNow.roomId);
      if (!loaded) return;
      const { map, tsj, img } = loaded;
      const CW = canvas.width, CH = canvas.height;
      const camX = Math.max(0, Math.min(map.width * map.tileW - CW, selfRef.current.x - CW / 2));
      const camY = Math.max(0, Math.min(map.height * map.tileH - CH, selfRef.current.y - CH / 2));

      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0b0e17';
      ctx.fillRect(0, 0, CW, CH);
      ctx.save();
      ctx.translate(-Math.round(camX), -Math.round(camY));

      // tuiles (calques de tuiles, sauf collision)
      for (const layer of map.layers) {
        if (layer.name === 'collision') continue;
        for (let i = 0; i < layer.data.length; i++) {
          const gid = layer.data[i];
          if (gid === 0) continue;
          const r = tileSrcRect(tsj, 1, gid);
          if (!r) continue;
          const tx = (i % layer.width) * map.tileW;
          const ty = Math.floor(i / layer.width) * map.tileH;
          ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, tx, ty, map.tileW, map.tileH);
        }
      }

      // joueurs triés par y (self en dernier si même y)
      const players = [...sockNow.players.values()].sort((a, b) => a.y - b.y || (a.id === user.id ? 1 : -1));
      for (const p of players) {
        const sheetName = AVATAR_SHEETS[p.avatar];
        const sheet = sheetName ? sheetsRef.current.get(sheetName) : undefined;
        if (sheetName && !sheet) {
          loadSpriteSheet(sheetName).then((s) => { sheetsRef.current.set(sheetName, s); setTick((t) => t + 1); }).catch(() => {});
        }
        // siège (état serveur) : position = objet 'seat' de la carte, chaise dessinée à part
        const seatObj = p.seat
          ? loaded.map.objects.find(
              (o) =>
                o.type === 'seat' &&
                String(o.properties.tableId) === String(p.seat!.tableId) &&
                Number(o.properties.side) === p.seat!.side
            )
          : null;
        const seated = !!(p.seat && seatObj);
        const px = seated ? seatObj!.x : p.x;
        const py = seated ? seatObj!.y : p.y;
        if (sheet) {
          let fi: number;
          if (seated) {
            // pose assise selon le côté de la chaise (sit_left / sit_right), respiration lente
            const facing = String(seatObj!.properties.facing) === 'left' ? 'sit_left' : 'sit_right';
            const t = sheet.manifest.tags[facing];
            const from = t?.from ?? 0;
            const n = t ? t.to - t.from + 1 : 1;
            fi = from + (Math.floor(now / 300) % Math.max(1, n));
          } else {
            const frames = (sheet.manifest.tags[p.dir]?.to ?? 0) - (sheet.manifest.tags[p.dir]?.from ?? 0) + 1;
            const from = sheet.manifest.tags[p.dir]?.from ?? 0;
            const moving = p.anim === 'walk' || p.anim === 'run';
            fi = moving ? from + (Math.floor(now / 120) % Math.max(1, frames)) : from;
          }
          const scale = AVATAR_H / sheet.manifest.frameH;
          if (seated) {
            // chaise séparée du sprite
            ctx.fillStyle = '#7c4a1e';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 20, 26, 8); // dossier
            ctx.fillStyle = '#5b3416';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 12, 26, 12); // assise
          }
          drawSpriteFrame(ctx, sheet, fi, Math.round(px - (sheet.manifest.frameW * scale) / 2), Math.round(py - sheet.manifest.frameH * scale), Math.round(sheet.manifest.frameW * scale), Math.round(sheet.manifest.frameH * scale));
        } else {
          if (seated) {
            ctx.fillStyle = '#7c4a1e';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 20, 26, 8);
            ctx.fillStyle = '#5b3416';
            ctx.fillRect(Math.round(px) - 13, Math.round(py) - 12, 26, 12);
          }
          ctx.fillStyle = p.id === user.id ? '#fbbf24' : '#38bdf8';
          ctx.fillRect(px - 12, py - 28, 24, 28);
        }
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.id === user.id ? '#fde68a' : '#e2e8f0';
        ctx.fillText(p.name, px, py - (sheet ? AVATAR_H + 6 : 34));
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      sock.close();
      sockRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user.id]);

  return (
    <div className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col">
      <div className="flex items-center justify-between px-4 py-2 bg-slate-950/80 border-b border-slate-800">
        <span className="font-['Press_Start_2P'] text-[10px] text-amber-400">
          KERNEL KOMBAT II — MONDE · {roomName} · {online} en ligne {status && `· ${status}`}
        </span>
        <button onClick={onLogout} className="font-['Press_Start_2P'] text-[9px] px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700">
          QUITTER
        </button>
      </div>
      <div className="flex-1 flex items-stretch justify-center gap-3 p-4 min-h-0">
        <canvas ref={canvasRef} width={960} height={600} className="border border-slate-700 bg-black max-w-full max-h-full" style={{ imageRendering: 'pixelated' }} />
        <div className="hidden md:flex flex-col w-72 border border-slate-700 bg-slate-950/80 min-h-0">
          <div className="px-3 py-2 border-b border-slate-800 font-['Press_Start_2P'] text-[8px] text-amber-400">
            CHAT — {roomName}
          </div>
          <div className="flex-1 overflow-y-auto px-3 py-2 flex flex-col gap-1.5 text-xs font-sans">
            {notices.map((n, i) => (
              <div key={`n${i}`} className="text-amber-200/80 italic">— {n} —</div>
            ))}
            {chat.map((c) => (
              <div key={c.id}>
                <span className="font-bold" style={{ color: c.color }}>{c.username}</span>
                <span className="text-slate-200"> : {c.text}</span>
              </div>
            ))}
          </div>
          <form
            className="flex border-t border-slate-800"
            onSubmit={(e) => {
              e.preventDefault();
              const t = chatInput.trim();
              if (!t) return;
              sockRef.current?.sendChat(t);
              setChatInput('');
            }}
          >
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={140}
              placeholder="Message… (Entrée)"
              autoComplete="off"
              className="flex-1 bg-transparent px-3 py-2 text-xs font-sans text-slate-100 outline-none"
            />
          </form>
        </div>
      </div>
      <div className="px-4 py-2 text-center text-xs text-slate-400 font-sans">
        ZQSD / flèches pour bouger · Maj pour courir · porte = changer de salle · E près d'une table = s'asseoir / se lever
      </div>
    </div>
  );
}
