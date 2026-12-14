import { useEffect, useRef } from 'react';
import {
  renderFighterPortraitCanvas,
  renderFullBodyFighterCanvas,
  renderStageThumbnail,
  renderWindowsRackPortrait,
} from '../engine/pixelArtRenderer';
import { drawRosterPortraitFromSheet, initAttachedSpritesheets } from '../engine/spriteSheetLoader';
import { FighterId, StageId } from '../types/game';

interface FighterPortraitProps {
  fighterId: FighterId | 'windows_rack';
  size?: number;
  flipX?: boolean;
  isBsod?: boolean;
  className?: string;
}

export function FighterPortrait({
  fighterId,
  size = 64,
  flipX = false,
  isBsod = false,
  className = '',
}: FighterPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    initAttachedSpritesheets();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      if (fighterId === 'windows_rack') {
        renderWindowsRackPortrait(ctx, 64, isBsod);
      } else {
        const drewSheet = drawRosterPortraitFromSheet(ctx, fighterId, 64);
        if (!drewSheet) {
          renderFighterPortraitCanvas(ctx, fighterId, 64);
        }
      }
    };
    draw();
    const retry = window.setTimeout(draw, 350);
    const retry2 = window.setTimeout(draw, 1100);
    return () => {
      window.clearTimeout(retry);
      window.clearTimeout(retry2);
    };
  }, [fighterId, isBsod]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      style={{
        width: size,
        height: size,
        transform: flipX ? 'scaleX(-1)' : undefined,
      }}
      className={`pixel-canvas block shrink-0 ${className}`}
    />
  );
}

interface AnimatedFighterShowcaseProps {
  fighterId: FighterId;
  flipX?: boolean;
  size?: number;
  className?: string;
}

export function AnimatedFighterShowcase({
  fighterId,
  flipX = false,
  size = 160,
  className = '',
}: AnimatedFighterShowcaseProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      renderFullBodyFighterCanvas(ctx, fighterId, 140, 140, flipX, t);
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [fighterId, flipX]);

  return (
    <canvas
      ref={canvasRef}
      width={140}
      height={140}
      style={{ width: size, height: size }}
      className={`pixel-canvas block shrink-0 ${className}`}
    />
  );
}

interface StagePreviewProps {
  stageId: StageId;
  className?: string;
}

export function StagePreview({ stageId, className = '' }: StagePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderStageThumbnail(ctx, stageId);
  }, [stageId]);

  return (
    <canvas
      ref={canvasRef}
      width={240}
      height={120}
      className={`pixel-canvas block w-full h-auto ${className}`}
    />
  );
}
