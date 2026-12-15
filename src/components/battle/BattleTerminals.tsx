// Bandeau de tokens live sous chaque terminal.
import React from 'react';
import { DOMAIN_META } from '../../shared/combat/commands/linuxCommands';
import type { CommandToken, ParsedCommandResult } from '../../types/game';

const TOKEN_STYLE: Record<CommandToken['type'], string> = {
  bin: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/60',
  priv: 'text-amber-300 border-amber-500/50 bg-amber-950/60',
  flag: 'text-sky-300 border-sky-500/50 bg-sky-950/60',
  pipe: 'text-fuchsia-300 border-fuchsia-500/60 bg-fuchsia-950/60',
  target: 'text-cyan-300 border-cyan-500/50 bg-cyan-950/60',
  expr: 'text-yellow-200 border-yellow-500/50 bg-yellow-950/60',
  redir: 'text-orange-300 border-orange-500/50 bg-orange-950/60',
  arg: 'text-slate-300 border-slate-700 bg-slate-900/70',
  unknown: 'text-red-300 border-red-500/60 bg-red-950/60',
};

export function TokenStrip({ preview, err }: { preview: ParsedCommandResult | null; err: string | null }) {
  if (err) {
      return (
        <div className="mt-1.5 text-[11px] font-terminal text-red-400 truncate">
          {err}
        </div>
      );
    }
    if (!preview) {
      return (
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-terminal text-slate-500">
          <span>Tapez une commande officielle → frappes en direct + Entrée pour le Spécial</span>
          <span>F1: Assist</span>
        </div>
      );
    }
    return (
      <div className="mt-1.5 space-y-1">
        <div className="flex flex-wrap items-center gap-1">
          {preview.tokens.slice(0, 8).map((tok, i) => (
            <span
              key={`${tok.text}-${i}`}
              className={`px-1.5 py-0.5 text-[10px] font-terminal border ${TOKEN_STYLE[tok.type]}`}
            >
              {tok.text}{' '}
              <span className="opacity-75">
                {tok.points > 0 ? `+${tok.points}` : '✕'}
              </span>
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-terminal">
          {preview.valid ? (
            <>
              <span className="text-amber-300 font-bold">
                {preview.totalTokens} TOK → {preview.damage} DMG · {'★'.repeat(preview.stars)} ·{' '}
                {DOMAIN_META[preview.domain].shortLabel}
              </span>
              <span className="text-slate-400 truncate">{preview.officialSource}</span>
            </>
          ) : (
            <span className="text-red-400">{preview.errorReason}</span>
          )}
        </div>
      </div>
    );

}
