import React, { useEffect, useRef, useState } from 'react';
import { Bot, Eye, LogOut, Monitor, Send, UserCog, Users, Volume2, VolumeX } from 'lucide-react';
import { SHELL_PACK_META } from '../shared/combat/commands/multiOsCommands';
import { SCREEN_IMAGES } from '../data/screens';
import { soundEngine } from '../engine/soundEngine';
import { drawRosterPortraitFromSheet, initAttachedSpritesheets } from '../engine/spriteSheetLoader';
import { LobbyPlayer, LobbySnapshot, UserProfile } from '../types/multiplayer';
import { FighterPortrait } from './FighterPortrait';

interface RpgLobbyProps {
  me: UserProfile;
  snapshot: LobbySnapshot;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onMove: (x: number, y: number, facing: 'up' | 'down' | 'left' | 'right') => void;
  onSendChat: (text: string) => void;
  onSit: (seat: 1 | 2) => void;
  onStand: () => void;
  onStartBotBattle: () => void;
  onSpectate: () => void;
  onOpenSheet: () => void;
  onLogout: () => void;
}

const ROOM_W = 640;
const ROOM_H = 400;
const TABLE_RECT = { x: 256, y: 162, w: 128, h: 80 };
const SEAT1 = { x: 234, y: 204 };
const SEAT2 = { x: 406, y: 204 };

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function RpgLobby({
  me,
  snapshot,
  audioEnabled,
  onToggleAudio,
  onMove,
  onSendChat,
  onSit,
  onStand,
  onStartBotBattle,
  onSpectate,
  onOpenSheet,
  onLogout,
}: RpgLobbyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const [chatText, setChatText] = useState('');

  // Local smooth position & keyboard movement state
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const meIdRef = useRef(me.id);
  meIdRef.current = me.id;

  const localPosRef = useRef<{ x: number; y: number; facing: 'up' | 'down' | 'left' | 'right'; targetX?: number; targetY?: number }>({
    x: 320,
    y: 315,
    facing: 'up',
  });
  const keysRef = useRef<Record<string, boolean>>({});
  const lastEmitRef = useRef(0);

  // Portrait cache for crisp top-down avatar heads on canvas
  const portraitCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());

  const myPlayer = snapshot.players.find((p) => p.id === me.id);
  const mySeat = myPlayer?.seat ?? null;
  const battleRunning = Boolean(snapshot.activeBattle);

  // Sync local starting pos from server on initial join or seat change
  useEffect(() => {
    if (myPlayer && myPlayer.seat !== null) {
      localPosRef.current.x = myPlayer.x;
      localPosRef.current.y = myPlayer.y;
      localPosRef.current.facing = myPlayer.facing;
      localPosRef.current.targetX = undefined;
      localPosRef.current.targetY = undefined;
    }
  }, [myPlayer?.seat, myPlayer?.x, myPlayer?.y, myPlayer?.facing]);

  // Auto-scroll colored chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [snapshot.chat.length]);

  // hook de debug/recette : snapshot v1 (données publiques, jamais le jeton)
  useEffect(() => {
    (window as unknown as { __kk2lobby?: unknown }).__kk2lobby = snapshot;
  }, [snapshot]);

  // Keyboard movement (WASD / Arrows + E to sit/spectate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement === chatInputRef.current) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'z', 'q', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        keysRef.current[k] = true;
        localPosRef.current.targetX = undefined;
        localPosRef.current.targetY = undefined;
      } else if (k === 'e') {
        const snap = snapshotRef.current;
        if (snap.activeBattle) {
          onSpectate();
          return;
        }
        const cur = snap.players.find((p) => p.id === meIdRef.current);
        if (cur?.seat !== null && cur?.seat !== undefined) {
          onStand();
          return;
        }
        const pos = localPosRef.current;
        const d1 = Math.hypot(pos.x - SEAT1.x, pos.y - SEAT1.y);
        const d2 = Math.hypot(pos.x - SEAT2.x, pos.y - SEAT2.y);
        if (d1 < 70 && !snap.seats.seat1) onSit(1);
        else if (d2 < 70 && !snap.seats.seat2) onSit(2);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onSit, onStand, onSpectate]);

  // 60FPS TOP-DOWN RPG SALON CANVAS LOOP
  useEffect(() => {
    initAttachedSpritesheets();
    let rafId = 0;
    let last = performance.now();

    const getAvatarHead = (avatarId: LobbyPlayer['avatarId']): HTMLCanvasElement => {
      let c = portraitCacheRef.current.get(avatarId);
      if (!c) {
        c = document.createElement('canvas');
        c.width = 28;
        c.height = 28;
        portraitCacheRef.current.set(avatarId, c);
      }
      const cctx = c.getContext('2d');
      if (cctx) {
        drawRosterPortraitFromSheet(cctx, avatarId, 28);
      }
      return c;
    };

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const nowMs = Date.now();
      const snap = snapshotRef.current;
      const meLobby = snap.players.find((p) => p.id === meIdRef.current);

      // Update local player movement when not seated
      if (meLobby && meLobby.seat === null) {
        let dx = 0;
        let dy = 0;
        const keys = keysRef.current;
        if (keys['w'] || keys['z'] || keys['arrowup']) dy -= 1;
        if (keys['s'] || keys['arrowdown']) dy += 1;
        if (keys['a'] || keys['q'] || keys['arrowleft']) dx -= 1;
        if (keys['d'] || keys['arrowright']) dx += 1;

        const lp = localPosRef.current;
        if (dx === 0 && dy === 0 && lp.targetX !== undefined && lp.targetY !== undefined) {
          const tx = lp.targetX - lp.x;
          const ty = lp.targetY - lp.y;
          const dist = Math.hypot(tx, ty);
          if (dist > 4) {
            dx = tx / dist;
            dy = ty / dist;
          } else {
            lp.targetX = undefined;
            lp.targetY = undefined;
          }
        }

        if (dx !== 0 || dy !== 0) {
          const len = Math.hypot(dx, dy) || 1;
          const speed = 155;
          let nx = lp.x + (dx / len) * speed * dt;
          let ny = lp.y + (dy / len) * speed * dt;
          nx = Math.max(36, Math.min(ROOM_W - 36, nx));
          ny = Math.max(76, Math.min(ROOM_H - 36, ny));

          // Keep outside center battle table collision box
          const inTable =
            nx > TABLE_RECT.x - 14 &&
            nx < TABLE_RECT.x + TABLE_RECT.w + 14 &&
            ny > TABLE_RECT.y - 12 &&
            ny < TABLE_RECT.y + TABLE_RECT.h + 12;
          if (!inTable) {
            lp.x = nx;
            lp.y = ny;
          }

          if (Math.abs(dx) > Math.abs(dy)) lp.facing = dx > 0 ? 'right' : 'left';
          else lp.facing = dy > 0 ? 'down' : 'up';

          if (now - lastEmitRef.current > 55) {
            lastEmitRef.current = now;
            onMove(lp.x, lp.y, lp.facing);
          }
        }
      }

      // Draw Top-Down Pixel Art RPG Room
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;

      // 1. Checkered Cozy Cyber-Lounge Floor
      for (let fy = 64; fy < ROOM_H; fy += 32) {
        for (let fx = 0; fx < ROOM_W; fx += 32) {
          const alt = ((fx / 32) + (fy / 32)) % 2 === 0;
          px(ctx, fx, fy, 32, 32, alt ? '#182035' : '#141b2e');
        }
      }

      // Rug under the Center Battle Table
      px(ctx, 198, 128, 244, 150, '#231942');
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.strokeRect(202, 132, 236, 142);

      // 2. Back Wall with Blinking Server Racks, Arcade Posters & Coffee Bar
      px(ctx, 0, 0, ROOM_W, 64, '#0f1629');
      px(ctx, 0, 62, ROOM_W, 4, '#334155');
      // Server racks left & right
      [20, 74, 526, 580].forEach((rx, rIdx) => {
        px(ctx, rx, 10, 40, 52, '#090d16');
        ctx.strokeStyle = '#334155';
        ctx.strokeRect(rx, 10, 40, 52);
        for (let u = 0; u < 5; u++) {
          px(ctx, rx + 4, 15 + u * 9, 24, 5, '#1e293b');
          const blink = Math.sin(t * 7 + rIdx * 2 + u) > 0;
          px(ctx, rx + 31, 16 + u * 9, 4, 3, blink ? '#22c55e' : '#14532d');
        }
      });
      // Center lounge neon sign ("KERNEL LOUNGE")
      px(ctx, 224, 14, 192, 34, '#0b1020');
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.strokeRect(224, 14, 192, 34);
      ctx.font = '10px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#facc15';
      ctx.fillText('KERNEL LOUNGE', 320, 35);

      // Lounge Sofas (bottom-left & bottom-right corners)
      px(ctx, 22, 326, 94, 42, '#4c1d95');
      px(ctx, 26, 330, 86, 26, '#6d28d9');
      px(ctx, 524, 326, 94, 42, '#1e3a8a');
      px(ctx, 528, 330, 86, 26, '#2563eb');

      // Potted Pixel Plants
      [148, 476].forEach((plx) => {
        px(ctx, plx, 42, 16, 18, '#92400e');
        px(ctx, plx - 4, 24, 24, 20, '#15803d');
        px(ctx, plx, 18, 16, 14, '#22c55e');
      });

      // 3. GAMING CHAIRS AT PC #1 (LEFT) & PC #2 (RIGHT)
      const drawChair = (cx: number, cy: number, occupied: boolean, label: string, color: string) => {
        px(ctx, cx - 16, cy - 16, 32, 32, occupied ? '#334155' : '#1e293b');
        ctx.strokeStyle = occupied ? color : '#475569';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 16, cy - 16, 32, 32);
        if (!occupied) {
          ctx.font = '7px "Press Start 2P", monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = color;
          ctx.fillText(label, cx, cy + 3);
        }
      };
      drawChair(SEAT1.x, SEAT1.y, Boolean(snap.seats.seat1), 'PC 1', '#facc15');
      drawChair(SEAT2.x, SEAT2.y, Boolean(snap.seats.seat2), 'PC 2', '#38bdf8');

      // 4. CENTER BATTLE TABLE WITH 2 GLOWING COMPUTERS!
      px(ctx, TABLE_RECT.x - 2, TABLE_RECT.y - 2, TABLE_RECT.w + 4, TABLE_RECT.h + 4, '#090b12');
      px(ctx, TABLE_RECT.x, TABLE_RECT.y, TABLE_RECT.w, TABLE_RECT.h, '#78350f');
      px(ctx, TABLE_RECT.x + 4, TABLE_RECT.y + 4, TABLE_RECT.w - 8, TABLE_RECT.h - 8, '#92400e');
      // Center divider stripe
      px(ctx, 318, TABLE_RECT.y + 6, 4, TABLE_RECT.h - 12, '#451a03');

      // Computer #1 (Left side of table facing Seat 1)
      const screenGlow1 = snap.activeBattle
        ? Math.sin(t * 18) > 0
          ? '#f97316'
          : '#facc15'
        : '#22c55e';
      px(ctx, 272, 180, 14, 44, '#0f172a'); // Monitor casing
      px(ctx, 268, 184, 5, 36, screenGlow1); // Glowing screen facing left
      px(ctx, 259, 186, 6, 32, '#cbd5e1'); // Keyboard

      // Computer #2 (Right side of table facing Seat 2)
      const screenGlow2 = snap.activeBattle
        ? Math.sin(t * 18 + 1) > 0
          ? '#38bdf8'
          : '#60a5fa'
        : '#38bdf8';
      px(ctx, 354, 180, 14, 44, '#0f172a');
      px(ctx, 367, 184, 5, 36, screenGlow2); // Glowing screen facing right
      px(ctx, 375, 186, 6, 32, '#cbd5e1'); // Keyboard

      // Table Status Floating Tag (Countdown OR Live Battle Spectate!)
      if (snap.countdownSec !== null) {
        px(ctx, 236, 132, 168, 22, 'rgba(15, 23, 42, 0.94)');
        ctx.strokeStyle = '#facc15';
        ctx.strokeRect(236, 132, 168, 22);
        ctx.font = '9px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#facc15';
        ctx.fillText(`DUEL DANS ${snap.countdownSec}...`, 320, 147);
      } else if (snap.activeBattle) {
        const pulse = Math.sin(t * 8) > 0;
        px(ctx, 214, 130, 212, 24, 'rgba(15, 23, 42, 0.95)');
        ctx.strokeStyle = pulse ? '#facc15' : '#ef4444';
        ctx.strokeRect(214, 130, 212, 24);
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = pulse ? '#facc15' : '#fca5a5';
        ctx.fillText('COMBAT EN COURS (VOIR)', 320, 146);
      }

      // 5. DRAW ALL CONNECTED PLAYERS (SORTED BY Y FOR TRUE TOP-DOWN DEPTH!)
      const playersSorted = [...snap.players].sort((a, b) => a.y - b.y);
      playersSorted.forEach((p) => {
        const isMe = p.id === meIdRef.current;
        const drawX = isMe && p.seat === null ? localPosRef.current.x : p.x;
        const drawY = isMe && p.seat === null ? localPosRef.current.y : p.y;
        const bob = p.seat === null ? Math.round(Math.sin(t * 7 + drawX * 0.1) * 1.5) : 0;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(Math.round(drawX - 13), Math.round(drawY + 8), 26, 7);

        // Chibi body in player's chat color
        px(ctx, drawX - 10, drawY - 4 + bob, 20, 15, p.color);
        ctx.strokeStyle = '#090b12';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(Math.round(drawX - 10), Math.round(drawY - 4 + bob), 20, 15);

        // Crisp 16-bit Avatar Head Frame!
        const head = getAvatarHead(p.avatarId);
        px(ctx, drawX - 15, drawY - 32 + bob, 30, 30, isMe ? '#facc15' : '#0f172a');
        ctx.drawImage(head, Math.round(drawX - 14), Math.round(drawY - 31 + bob), 28, 28);

        // Colored Username Tag below feet
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(9, 13, 23, 0.85)';
        const tw = Math.max(44, ctx.measureText(p.username).width + 10);
        ctx.fillRect(Math.round(drawX - tw / 2), Math.round(drawY + 15), Math.round(tw), 15);
        ctx.fillStyle = p.color;
        ctx.fillText(p.username, Math.round(drawX), Math.round(drawY + 26));
      });

      // 6. FLOATING SPEECH BUBBLES ABOVE PLAYERS' HEADS (DRAWN ON TOP OF EVERYONE!)
      playersSorted.forEach((p) => {
        if (!p.bubbleText || !p.bubbleUntil || p.bubbleUntil < nowMs) return;
        const isMe = p.id === meIdRef.current;
        const drawX = isMe && p.seat === null ? localPosRef.current.x : p.x;
        const drawY = isMe && p.seat === null ? localPosRef.current.y : p.y;

        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        const text = p.bubbleText.length > 42 ? `${p.bubbleText.slice(0, 41)}…` : p.bubbleText;
        const bw = Math.min(220, Math.max(54, ctx.measureText(text).width + 18));
        const bh = 24;
        const bx = Math.max(6, Math.min(ROOM_W - bw - 6, drawX - bw / 2));
        const by = Math.max(6, drawY - 62);

        // Pixel Speech Bubble
        px(ctx, bx, by, bw, bh, '#f8fafc');
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(Math.round(bx), Math.round(by), Math.round(bw), bh);
        // Little pointer triangle
        px(ctx, drawX - 3, by + bh, 6, 4, '#f8fafc');

        ctx.textAlign = 'center';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(text, Math.round(bx + bw / 2), Math.round(by + 16));
      });
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [onMove]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    soundEngine.unlock();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * ROOM_W;
    const y = ((e.clientY - rect.top) / rect.height) * ROOM_H;

    // Clicking the center battle table while a match is live -> Spectate!
    if (
      battleRunning &&
      x >= TABLE_RECT.x - 10 &&
      x <= TABLE_RECT.x + TABLE_RECT.w + 10 &&
      y >= TABLE_RECT.y - 34 &&
      y <= TABLE_RECT.y + TABLE_RECT.h + 10
    ) {
      onSpectate();
      return;
    }

    // Clicking Seat 1 or Seat 2 directly sits down!
    if (!battleRunning) {
      if (Math.hypot(x - SEAT1.x, y - SEAT1.y) < 30 && (!snapshot.seats.seat1 || snapshot.seats.seat1 === me.id)) {
        onSit(1);
        return;
      }
      if (Math.hypot(x - SEAT2.x, y - SEAT2.y) < 30 && (!snapshot.seats.seat2 || snapshot.seats.seat2 === me.id)) {
        onSit(2);
        return;
      }
    }

    // Otherwise walk to clicked spot (stand up first if seated)
    if (mySeat !== null) {
      onStand();
    }
    localPosRef.current.targetX = x;
    localPosRef.current.targetY = y;
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    soundEngine.unlock();
    onSendChat(chatText.trim());
    setChatText('');
  };

  return (
    <div
      className="min-h-screen bg-[#090d17] bg-cover bg-center text-slate-100 flex flex-col"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.lobby})` }}
    >
      {/* COMPACT LOUNGE TOP BAR */}
      <header className="bg-[#0e1424] border-b border-slate-800 px-4 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-arcade text-xs text-amber-400 whitespace-nowrap">KERNEL LOUNGE</span>
          <span className="hidden sm:inline text-xs font-terminal text-slate-400">
            · {snapshot.players.length} en ligne
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSheet}
            className="flex items-center gap-2 px-3 py-1.5 bg-[#141c31] border border-slate-700 hover:border-amber-400 text-xs text-slate-100 transition-colors cursor-pointer"
          >
            <FighterPortrait fighterId={me.avatarId} size={22} />
            <span className="font-terminal font-bold" style={{ color: me.color }}>
              {me.username}
            </span>
            <UserCog className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            className="p-2 bg-[#141c31] border border-slate-700 hover:border-amber-400 text-slate-200 cursor-pointer"
            aria-label="Audio"
          >
            {audioEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="p-2 bg-[#141c31] border border-slate-700 hover:border-red-400 text-slate-300 cursor-pointer"
            title="Déconnexion"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN SALON: TOP-DOWN RPG ROOM (LEFT) + COLORED CHAT (RIGHT) */}
      <div className="flex-1 max-w-[1400px] w-full mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* TOP-DOWN RPG ROOM CANVAS + TABLE ACTIONS */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div className="relative bg-[#0b101d] border-2 border-slate-700 overflow-hidden shadow-2xl">
            <canvas
              ref={canvasRef}
              width={ROOM_W}
              height={ROOM_H}
              onClick={handleCanvasClick}
              className="pixel-canvas block w-full h-auto aspect-[16/10] cursor-pointer"
            />
          </div>

          {/* QUICK ACTION BAR BELOW ROOM */}
          <div className="bg-[#0e1424] border border-slate-800 p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-400 font-terminal">
              ZQSD / Flèches ou Clic pour marcher · Cliquez PC 1 ou PC 2 pour vous asseoir
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {battleRunning ? (
                <button
                  type="button"
                  onClick={onSpectate}
                  className="flex items-center gap-2 px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-arcade text-[10px] cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  REGARDER LE COMBAT ({snapshot.activeBattle?.spectatorCount ?? 0})
                </button>
              ) : (
                <>
                  {mySeat === null ? (
                    <>
                      <button
                        type="button"
                        disabled={Boolean(snapshot.seats.seat1)}
                        onClick={() => onSit(1)}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-terminal font-bold bg-[#141c31] border border-amber-400/70 text-amber-300 hover:bg-amber-400/15 disabled:opacity-40 cursor-pointer"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        S'asseoir PC 1
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(snapshot.seats.seat2)}
                        onClick={() => onSit(2)}
                        className="flex items-center gap-1.5 px-3 py-2 text-xs font-terminal font-bold bg-[#141c31] border border-sky-400/70 text-sky-300 hover:bg-sky-400/15 disabled:opacity-40 cursor-pointer"
                      >
                        <Monitor className="w-3.5 h-3.5" />
                        S'asseoir PC 2
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={onStand}
                      className="px-3 py-2 text-xs font-terminal bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700 cursor-pointer"
                    >
                      Se lever (PC {mySeat})
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onStartBotBattle}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-terminal bg-purple-950/60 border border-purple-500/60 text-purple-200 hover:bg-purple-900/60 cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    Duel vs Bot IA
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* COLORED CHAT & ONLINE PLAYERS SIDEBAR */}
        <div className="lg:col-span-4 bg-[#0e1424] border border-slate-800 flex flex-col min-h-[420px] max-h-[640px]">
          <div className="px-3.5 py-2.5 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Users className="w-4 h-4 text-amber-400" />
              <span>Chat du salon</span>
            </div>
            <span className="text-[11px] font-terminal text-slate-400">
              {SHELL_PACK_META[me.preferredShell].shortLabel}
            </span>
          </div>

          {/* Colored Messages List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
            {snapshot.chat.map((m) => (
              <div
                key={m.id}
                className={
                  m.isSystem
                    ? 'text-[11px] font-terminal text-amber-300/90 bg-amber-950/25 border border-amber-500/20 px-2.5 py-1.5'
                    : 'leading-relaxed break-words'
                }
              >
                {!m.isSystem && (
                  <span className="font-terminal font-bold mr-1.5" style={{ color: m.color }}>
                    {m.username}:
                  </span>
                )}
                <span className={m.isSystem ? '' : 'text-slate-100'}>{m.text}</span>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Colored Chat Input */}
          <form onSubmit={handleChatSubmit} className="p-2.5 border-t border-slate-800 flex gap-2 bg-[#090d16]">
            <input
              ref={chatInputRef}
              type="text"
              maxLength={140}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Papoter dans le salon (bulle au-dessus de la tête)..."
              className="flex-1 bg-[#12192b] border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              disabled={!chatText.trim()}
              className="px-3 py-2 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 cursor-pointer"
              aria-label="Envoyer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
