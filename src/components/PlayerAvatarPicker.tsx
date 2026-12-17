// Sélecteur d'avatar de salon (joueurs) + portrait issu de la planche portrait.
// Les avatars de salon sont distincts des combattants d'arène (FighterId) :
// ils ne servent que dans le salon/chat, jamais pour l'auth ni le combat.
import { useEffect, useRef } from 'react';
import { loadSpriteSheet, drawSpriteFrame } from '../engine/spriteManifestLoader';
import { getPlayerAvatar, PLAYER_AVATARS } from '../shared/playerAvatars';
import { soundEngine } from '../engine/soundEngine';

interface PlayerAvatarPortraitProps {
  avatarId: string;
  size?: number;
  className?: string;
}

export function PlayerAvatarPortrait({ avatarId, size = 64, className = '' }: PlayerAvatarPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let alive = true;
    const def = getPlayerAvatar(avatarId);
    loadSpriteSheet(def.portraitSheet)
      .then((sheet) => {
        const canvas = canvasRef.current;
        if (!alive || !canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const tag = sheet.manifest.tags.portrait ?? sheet.manifest.tags.down;
        if (!tag) return;
        const f = sheet.manifest.frames[tag.from];
        const s = Math.min(canvas.width / f.w, canvas.height / f.h);
        const dw = f.w * s;
        const dh = f.h * s;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawSpriteFrame(ctx, sheet, tag.from, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      })
      .catch(() => {
        /* planche manquante : le bouton reste sélectionnable, repli chibi au rendu */
      });
    return () => {
      alive = false;
    };
  }, [avatarId]);

  return (
    <canvas
      ref={canvasRef}
      width={96}
      height={96}
      style={{ width: size, height: size }}
      className={`pixel-canvas block shrink-0 bg-[#080c15] ${className}`}
    />
  );
}

interface PlayerAvatarPickerProps {
  value: string;
  onChange: (id: string) => void;
}

export function PlayerAvatarPicker({ value, onChange }: PlayerAvatarPickerProps) {
  return (
    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
      {PLAYER_AVATARS.map((a) => (
        <button
          key={a.id}
          type="button"
          title={`${a.name} (avatar de salon)`}
          aria-pressed={value === a.id}
          onClick={() => {
            soundEngine.unlock();
            soundEngine.menuMove();
            onChange(a.id);
          }}
          className={`p-1 border-2 bg-[#080c15] text-center transition-transform hover:scale-105 ${
            value === a.id ? 'border-amber-400' : 'border-slate-800 hover:border-slate-600'
          }`}
        >
          <PlayerAvatarPortrait avatarId={a.id} size={44} className="w-full h-auto aspect-square" />
          <div className="text-[8px] font-terminal text-slate-400 truncate mt-0.5">{a.name}</div>
        </button>
      ))}
    </div>
  );
}
