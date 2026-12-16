// Lot HUD 16/12 (Vibe 2 branche les exports de tache/avatars-salon-16dec) :
// composants canvas qui dessinent des frames des planches hud_elements / chiffres_retro / annonces_*.
import React, { useEffect, useRef } from 'react';
import { loadSpriteSheet, drawSpriteFrame } from '../../engine/spriteManifestLoader';
import type { SpriteManifest } from '../../shared/spritesManifest';

type Sheet = { manifest: SpriteManifest; image: HTMLImageElement };

/** Dessine une frame de tag dans un canvas. `frame` = offset dans le tag ; `animate` cycle. */
function useFrameDraw(
  ref: React.RefObject<HTMLCanvasElement | null>,
  sheetName: string,
  tag: string,
  opts: { frame?: number; animate?: boolean; fit?: 'contain' | 'stretch'; clipRatio?: number; mirror?: boolean; frameMs?: number }
) {
  useEffect(() => {
    let alive = true;
    let raf = 0;
    const draw = (sheet: Sheet, fi: number, now: number) => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const m = sheet.manifest;
      const t = m.tags[tag];
      if (!t) return;
      const f = m.frames[Math.min(t.to, t.from + fi)];
      const W = c.width, H = c.height;
      ctx.clearRect(0, 0, W, H);
      // échelle "contain" par défaut, sinon stretch plein canvas
      let dw = W, dh = H;
      if (opts.fit !== 'stretch') {
        const s = Math.min(W / m.frameW, H / m.frameH);
        dw = m.frameW * s;
        dh = m.frameH * s;
      }
      let dx = (W - dw) / 2;
      const dy = H - dh; // ancre bas
      if (opts.mirror) dx = W - dw - dx;
      ctx.save();
      if (opts.clipRatio !== undefined && opts.clipRatio < 1) {
        const cw = opts.mirror ? W * (1 - opts.clipRatio) : W * opts.clipRatio;
        ctx.beginPath();
        ctx.rect(opts.mirror ? W - cw : 0, 0, cw, H);
        ctx.clip();
      }
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sheet.image, f.x, f.y, f.w, f.h, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
      ctx.restore();
      if (opts.animate) {
        const n = t.to - t.from + 1;
        raf = requestAnimationFrame(() => draw(sheet, (fi + 1) % n, now));
      }
    };
    loadSpriteSheet(sheetName)
      .then((sheet) => {
        if (!alive) return;
        if (opts.animate) {
          let fi = opts.frame ?? 0;
          const step = () => {
            if (!alive) return;
            draw(sheet, fi, performance.now());
            fi = (fi + 1) % Math.max(1, (sheet.manifest.tags[tag]?.to ?? 0) - (sheet.manifest.tags[tag]?.from ?? 0) + 1);
            raf = requestAnimationFrame(step);
          };
          // frame ~6 img/s comme les annonces rétro
          let last = 0;
          const loop = (now: number) => {
            if (!alive) return;
            if (now - last >= (opts.frameMs ?? 160)) {
              last = now;
              draw(sheet, fi, now);
              fi = (fi + 1) % Math.max(1, (sheet.manifest.tags[tag]?.to ?? 0) - (sheet.manifest.tags[tag]?.from ?? 0) + 1);
            }
            raf = requestAnimationFrame(loop);
          };
          raf = requestAnimationFrame(loop);
        } else {
          draw(sheet, opts.frame ?? 0, performance.now());
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [ref, sheetName, tag, opts.frame, opts.animate, opts.fit, opts.clipRatio, opts.mirror, opts.frameMs]);
}

/** Barre de vie image (hud_elements) : cadre + vide + remplissage rogné au ratio, ancré gauche/droite. */
export function HudBar({ pct, side, variant = 'hp', width = 460, height = 82 }: { pct: number; side: 'left' | 'right'; variant?: 'hp' | 'rack'; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const ratio = Math.max(0, Math.min(1, pct / 100));
  const low = pct < 25;
  // composition en 3 couches dans un seul canvas : cadre + vide + remplissage rogné au ratio
  useEffect(() => {
    let alive = true;
    const compose = async () => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const W = c.width, H = c.height;
      try {
        const sheet = await loadSpriteSheet('hud_elements');
        if (!alive || !ref.current) return;
        const m = sheet.manifest;
        const drawTag = (tag: string, clip?: number, mirror = false) => {
          const t = m.tags[tag];
          if (!t) return;
          const f = m.frames[t.from];
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          if (clip !== undefined && clip < 1) {
            const cw = mirror ? W * (1 - clip) : W * clip;
            ctx.beginPath();
            ctx.rect(mirror ? W - cw : 0, 0, cw, H);
            ctx.clip();
          }
          ctx.drawImage(sheet.image, f.x, f.y, f.w, f.h, 0, 0, W, H);
          ctx.restore();
        };
        ctx.clearRect(0, 0, W, H);
        drawTag(side === 'left' ? 'barre_cadre_jaune_g' : 'barre_cadre_jaune_d', undefined, side === 'right');
        drawTag('barre_vide');
        drawTag(variant === 'rack' ? 'barre_orange' : low ? 'barre_rouge' : 'barre_vert', ratio, side === 'right');
      } catch {}
    };
    void compose();
    return () => { alive = false; };
  }, [pct, side, low, ratio, variant]);
  return <canvas ref={ref} width={width} height={height} className="w-full h-auto block" aria-label={`barre de vie ${side}`} />;
}

/** Barre SUPER (hud_elements) : cadre bleu + cyan, 'max' à 100 %. */
export function HudSuperBar({ pct, width = 230, height = 41 }: { pct: number; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const ratio = Math.max(0, Math.min(1, pct / 100));
  const maxed = pct >= 100;
  useEffect(() => {
    let alive = true;
    (async () => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const W = c.width, H = c.height;
      try {
        const sheet = await loadSpriteSheet('hud_elements');
        if (!alive) return;
        const m = sheet.manifest;
        const drawTag = (tag: string, clip?: number) => {
          const t = m.tags[tag];
          if (!t) return;
          const f = m.frames[t.from];
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          if (clip !== undefined && clip < 1) {
            ctx.beginPath();
            ctx.rect(0, 0, W * clip, H);
            ctx.clip();
          }
          ctx.drawImage(sheet.image, f.x, f.y, f.w, f.h, 0, 0, W, H);
          ctx.restore();
        };
        ctx.clearRect(0, 0, W, H);
        drawTag('barre_cadre_bleu_g');
        drawTag('barre_cyan', ratio);
        if (maxed) drawTag('max');
      } catch {}
    })();
    return () => { alive = false; };
  }, [pct, ratio, maxed]);
  return <canvas ref={ref} width={width} height={height} className="h-full w-full block" aria-label="barre super" />;
}

/** Chrono en chiffres rétro (chiffres_retro), rouges sous 10 s. */
export function HudDigits({ value, red, height = 44 }: { value: string; red?: boolean; height?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const chars = value.split('');
  const width = chars.length * Math.round(height * 0.85);
  useEffect(() => {
    let alive = true;
    (async () => {
      const c = ref.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const W = c.width, H = c.height;
      try {
        const sheet = await loadSpriteSheet('chiffres_retro');
        if (!alive) return;
        const m = sheet.manifest;
        ctx.clearRect(0, 0, W, H);
        ctx.imageSmoothingEnabled = false;
        const cw = W / Math.max(1, chars.length);
        chars.forEach((ch, i) => {
          const tag = /^[0-9]$/.test(ch) ? `d${ch}${red ? '_rouge' : ''}` : null;
          if (!tag) {
            ctx.fillStyle = red ? '#ef4444' : '#fbbf24';
            ctx.font = `bold ${H}px monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ch, i * cw + cw / 2, H / 2);
            return;
          }
          const t = m.tags[tag];
          if (!t) return;
          const f = m.frames[t.from];
          const s = H / m.frameH;
          ctx.drawImage(sheet.image, f.x, f.y, f.w, f.h, i * cw, 0, m.frameW * s, H);
        });
      } catch {}
    })();
    return () => { alive = false; };
  }, [value, red, chars.join(''), height]);
  return <canvas ref={ref} width={Math.max(1, width)} height={height} style={{ height }} aria-label={`chrono ${value}`} />;
}

/** Annonce centrée animée (annonces_round / annonces_combat / annonces_match). */
export function HudAnnonce({ sheet, tag, width = 480, height = 320 }: { sheet: 'annonces_round' | 'annonces_combat' | 'annonces_match'; tag: string; width?: number; height?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useFrameDraw(ref, sheet, tag, { animate: true, fit: 'contain' });
  return <canvas ref={ref} width={width} height={height} className="max-w-full h-auto" aria-label={`annonce ${tag}`} />;
}
