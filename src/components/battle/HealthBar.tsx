interface HealthBarProps {
  hp: number;
  maxHp: number;
  pct: number;
  trailPct: number;
  side: 'left' | 'right';
  hit?: boolean;
  rack?: boolean;
  showValue?: boolean;
}

// Le HUD doit rester lisible dès la première frame, même sans atlas ni canvas.
export function HealthBar({ hp, maxHp, pct, trailPct, side, hit, rack, showValue }: HealthBarProps) {
  const anchor = side === 'left' ? 'right-0' : 'left-0';
  const fill = rack || pct <= 25
    ? 'from-red-500 to-orange-400'
    : 'from-amber-300 via-yellow-400 to-lime-400';
  return (
    <div role="meter" aria-label={rack ? 'Vie du rack bonus' : side === 'left' ? 'Vie joueur 1' : 'Vie joueur 2'}
      aria-valuemin={0} aria-valuemax={maxHp} aria-valuenow={hp}
      className={'relative h-5 min-w-0 overflow-hidden border-2 bg-[#210c13] shadow-sm sm:h-7 '
        + (hit ? 'border-white' : side === 'left' ? 'border-amber-300' : 'border-sky-300')}>
      <div aria-hidden="true" className={'absolute inset-y-0 bg-red-700 motion-safe:transition-[width] ' + anchor}
        style={{ width: `${Math.max(pct, trailPct)}%` }} />
      <div aria-hidden="true" className={'absolute inset-y-0 motion-safe:transition-[width] ' + anchor + ' '
        + (side === 'left' ? 'bg-gradient-to-l ' : 'bg-gradient-to-r ') + fill} style={{ width: `${pct}%` }} />
      {showValue && <span aria-hidden="true" className="absolute inset-0 grid place-items-center font-mono text-[10px] font-bold text-white [text-shadow:0_1px_2px_#000,0_0_3px_#000]">{hp}/{maxHp}</span>}
    </div>
  );
}
