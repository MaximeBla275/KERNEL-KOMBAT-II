// Portraits fixes du salon : on cadre les dessins de la fiche modèle sans toucher aux sprites de jeu.
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { loadSpriteSheet } from '../engine/spriteManifestLoader';
import { getPlayerAvatar, PLAYER_AVATARS } from '../shared/playerAvatars';
import type { SpriteFrame } from '../shared/spritesManifest';
import { soundEngine } from '../engine/soundEngine';

type Framing = readonly [frame: number, left: number, top: number, right: number, bottom: number];

// Planche de face, souvent souriante. Les premières lignes des cases du bas
// peuvent contenir les chaussures de la pose du dessus : elles sont exclues.
export const AVATAR_FRAMING: Readonly<Record<string, Framing>> = {
  chibi:    [0, .22, .21, .79, .76],
  nino:     [5, .08, .28, .93, 1],
  sana:     [5, .08, .28, .93, 1],
  mika:     [5, .08, .28, .93, 1],
  enzo:     [5, .08, .30, .93, 1],
  yann_loic:[5, .08, .39, .93, 1],
  arcade:   [0, .34, .12, .65, .66],
  jordy:    [5, .08, .26, .93, .95],
  julien:   [5, .08, .18, .93, .90],
  pauline:  [5, .08, .24, .93, .93],
  touria:   [5, .08, .30, .93, 1],
  nora:     [4, .08, .27, .93, .98],
};

export function cropAvatarPortrait(frame: SpriteFrame, framing?: Framing) {
  const [, left, top, right, bottom] = framing ?? [0, 0, 0, 1, 1];
  const x = Math.floor(frame.w * left), y = Math.floor(frame.h * top);
  return { x: frame.x + x, y: frame.y + y, w: Math.ceil(frame.w * right) - x, h: Math.ceil(frame.h * bottom) - y };
}

const sheetRequests = new Map<string, ReturnType<typeof loadSpriteSheet>>();
function portraitSheet(name: string) {
  const active = sheetRequests.get(name);
  if (active) return active;
  const request = loadSpriteSheet(name).catch((error: unknown) => {
    sheetRequests.delete(name);
    throw error;
  });
  sheetRequests.set(name, request);
  return request;
}

interface PlayerAvatarPortraitProps {
  avatarId: string;
  size?: number;
  className?: string;
}

export function PlayerAvatarPortrait({ avatarId, size = 64, className = '' }: PlayerAvatarPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [shownId, setShownId] = useState<string | null>(null);
  const def = getPlayerAvatar(avatarId);

  useEffect(() => {
    let alive = true;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    portraitSheet(def.portraitSheet).then(({ image, manifest }) => {
      if (!alive) return;
      const framing = AVATAR_FRAMING[def.id];
      const preferred = framing && manifest.frames[framing[0]];
      const frame = preferred || manifest.frames[(manifest.tags.portrait ?? manifest.tags.down)?.from ?? 0];
      if (!frame) return;
      const crop = cropAvatarPortrait(frame, preferred ? framing : undefined);
      const scale = Math.min((canvas.width - 12) / crop.w, (canvas.height - 12) / crop.h);
      const w = Math.round(crop.w * scale), h = Math.round(crop.h * scale);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, Math.round((canvas.width - w) / 2), Math.round((canvas.height - h) / 2), w, h);
      setShownId(def.id);
    }).catch(() => { if (alive) setShownId(null); });
    return () => { alive = false; };
  }, [def.id, def.portraitSheet]);

  return (
    <span aria-hidden="true" style={{ width: size, height: size }} className={`relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-950/60 ${className}`}>
      {shownId !== def.id && <span className="font-arcade text-sm text-slate-400">{def.name.slice(0, 1)}</span>}
      <canvas ref={canvasRef} width={160} height={160} className={`pixel-canvas absolute inset-0 h-full w-full ${shownId === def.id ? '' : 'invisible'}`} />
    </span>
  );
}

interface PlayerAvatarPickerProps {
  value: string;
  onChange: (id: string) => void;
}

export function PlayerAvatarPicker({ value, onChange }: PlayerAvatarPickerProps) {
  const selected = getPlayerAvatar(value);
  const index = PLAYER_AVATARS.indexOf(selected);
  const railRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const rail = railRef.current;
    const card = rail?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (rail && card) rail.scrollLeft = card.offsetLeft - (rail.clientWidth - card.offsetWidth) / 2;
  }, [index]);

  function select(id: string) {
    soundEngine.unlock();
    soundEngine.menuMove();
    onChange(id);
  }

  function move(delta: number) {
    const count = PLAYER_AVATARS.length;
    select(PLAYER_AVATARS[(index + delta + count) % count].id);
  }

  return (
    <section aria-label="Choisir un avatar de salon" className="min-w-0 overflow-hidden rounded-xl border border-slate-700 bg-[#101b30]">
      <div className="flex items-center justify-between gap-2 px-2 py-3 sm:px-4">
        <button type="button" aria-label="Avatar précédent" onClick={() => move(-1)} className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-600 text-slate-200 hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-amber-400">
          <ChevronLeft size={22} aria-hidden="true" />
        </button>
        <div className="min-w-0 text-center">
          <PlayerAvatarPortrait avatarId={selected.id} size={120} className="mx-auto" />
          <p aria-live="polite" className="mt-2 text-sm font-semibold text-amber-200">{selected.name}</p>
          <p className="mt-1 text-[11px] text-slate-400">{index + 1} / {PLAYER_AVATARS.length}</p>
        </div>
        <button type="button" aria-label="Avatar suivant" onClick={() => move(1)} className="grid size-10 shrink-0 place-items-center rounded-lg border border-slate-600 text-slate-200 hover:border-amber-400 focus-visible:outline-2 focus-visible:outline-amber-400">
          <ChevronRight size={22} aria-hidden="true" />
        </button>
      </div>
      <div
        ref={railRef}
        role="group"
        aria-label="Galerie horizontale des avatars"
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
          event.preventDefault();
          event.stopPropagation();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }}
        className="relative flex w-full max-w-full snap-x snap-mandatory gap-2 overflow-x-auto overflow-y-hidden border-t border-slate-800 px-3 py-2"
      >
        {PLAYER_AVATARS.map((avatar) => (
          <button
            key={avatar.id}
            type="button"
            aria-label={avatar.name}
            aria-pressed={selected.id === avatar.id}
            onClick={() => select(avatar.id)}
            className={`flex w-[76px] shrink-0 snap-center flex-col items-center gap-1 rounded-lg border-2 px-1 py-1 text-center focus-visible:outline-2 focus-visible:outline-amber-400 ${selected.id === avatar.id ? 'border-amber-400 bg-amber-400/10' : 'border-transparent bg-slate-950/40 hover:border-slate-500'}`}
          >
            <PlayerAvatarPortrait avatarId={avatar.id} size={52} />
            <span className="w-full truncate text-[10px] text-slate-200">{avatar.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
