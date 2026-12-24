// Cadre commun des écrans du mode Arcade : fond, titre, puis action principale au clavier.
import { useEffect, useRef, type ReactNode } from 'react';
import { t } from '../../shared/content/i18n';

/** Le joueur tape encore quand un combat finit : l'action ne prend le focus qu'après ce délai. */
const FOCUS_DELAY_MS = 700;
/** Le second clic d'un double clic tombe sur l'écran suivant : il est ignoré. Plus court que le délai du focus. */
const CLICK_GUARD_MS = 500;

const BUTTON = 'min-h-11 px-5 py-3 font-arcade text-[10px] sm:text-xs border-2 transition-colors motion-reduce:transition-none focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white';
export const PRIMARY_BUTTON = `${BUTTON} bg-amber-400 border-amber-300 text-slate-950 hover:bg-amber-300`;
export const SECONDARY_BUTTON = `${BUTTON} bg-slate-900 border-slate-500 text-slate-100 hover:border-amber-400`;

export interface ArcadeAction {
  label: string;
  onClick: () => void;
}

interface ArcadePanelProps {
  title: string;
  background: string;
  primary: ArcadeAction;
  secondary?: ArcadeAction;
  children: ReactNode;
}

export function ArcadePanel({ title, background, primary, secondary, children }: ArcadePanelProps) {
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const shownAtRef = useRef(Date.now());

  useEffect(() => {
    titleRef.current?.focus();
    const timer = window.setTimeout(() => {
      // Ne vole pas le focus si le joueur l'a déjà déplacé.
      if (document.activeElement === titleRef.current) primaryRef.current?.focus();
    }, FOCUS_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const handlePrimary = () => {
    if (Date.now() - shownAtRef.current >= CLICK_GUARD_MS) primary.onClick();
  };

  return (
    <main
      className="min-h-screen bg-[#0b0e17] bg-cover bg-center text-slate-100 relative flex items-center justify-center p-4"
      style={{ backgroundImage: `url(${background})` }}
    >
      <div className="absolute inset-0 bg-black/70 pointer-events-none" />
      <div className="relative w-full max-w-3xl bg-[#0d1220]/95 border-2 border-slate-600 p-5 sm:p-8 flex flex-col items-center gap-6 text-center">
        <h1 ref={titleRef} tabIndex={-1} className="font-arcade text-base sm:text-2xl leading-relaxed text-amber-400 focus:outline-none">
          {title}
        </h1>
        {children}
        <div className="flex flex-wrap justify-center gap-4">
          <button ref={primaryRef} type="button" onClick={handlePrimary} className={PRIMARY_BUTTON}>
            {primary.label}
          </button>
          {secondary && (
            <button type="button" onClick={secondary.onClick} className={SECONDARY_BUTTON}>
              {secondary.label}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

export function formatPoints(points: number): string {
  return points.toLocaleString('fr-FR');
}

export function RunStatus({ score, credits, level }: { score: number; credits: number; level: string }) {
  const items = [
    [t('arcade.status.score'), formatPoints(score)],
    [t('arcade.status.credits'), String(credits)],
    [t('arcade.status.level'), level],
  ];
  return (
    <dl className="flex flex-wrap justify-center gap-x-8 gap-y-2 font-terminal text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="flex gap-2">
          <dt className="text-slate-300">{label}</dt>
          <dd className="font-bold text-amber-200">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
