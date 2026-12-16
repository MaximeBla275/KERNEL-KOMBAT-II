// Icône pixel extraite d'une planche de sprites (public/assets/sprites/<sheet>/<tag>).
// Composant purement visuel (lot visuels 16/12) : aucun gameplay.
import { useEffect, useRef } from 'react';
import { loadSpriteSheet, drawSpriteFrame } from '../engine/spriteManifestLoader';
import { tagFrames } from '../shared/spritesManifest';

interface IconSpriteProps {
  sheet: string;
  tag: string;
  size?: number; // px affichés (carré)
  animated?: boolean; // cycle les frames du tag (~8 img/s)
  className?: string;
}

export function IconSprite({ sheet, tag, size = 32, animated = false, className = '' }: IconSpriteProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let alive = true;
    const start = performance.now();
    loadSpriteSheet(sheet)
      .then((s) => {
        if (!alive || !ref.current) return;
        const ctx = ref.current.getContext('2d');
        if (!ctx) return;
        const frames = tagFrames(s.manifest, tag);
        if (frames.length === 0) return;
        const draw = (now: number) => {
          if (!alive || !ref.current) return;
          const f = frames[Math.floor(((now - start) / 125) % frames.length)];
          ctx.clearRect(0, 0, ref.current.width, ref.current.height);
          drawSpriteFrame(ctx, s, f.i, 0, 0, ref.current.width, ref.current.height);
          if (animated) raf = requestAnimationFrame(draw);
        };
        if (animated) {
          raf = requestAnimationFrame(draw);
        } else {
          const f = frames[frames.length - 1] ?? frames[0];
          drawSpriteFrame(ctx, s, f.i, 0, 0, ref.current.width, ref.current.height);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [sheet, tag, animated]);

  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      style={{ width: size, height: size, imageRendering: 'pixelated' }}
      className={`pixel-canvas block shrink-0 ${className}`}
    />
  );
}
