// Lot B — borne COMMAND ARCADE (mini-jeu COMMAND-HERO porté, chargement à l'ouverture).
// Commandes qui tombent, taper le mot pour le détruire. AUCUNE commande n'est exécutée :
// comparaison de chaînes purement côté client, aucun shell, aucun serveur.
// Échap rend les contrôles au salon (géré par le parent via onExit).
import React, { useEffect, useRef, useState } from 'react';
import {
  ARCADE_LANES,
  LEVEL_SPECS,
  MAX_LEVEL,
  NEXT_COUNT,
  targetedPacket,
  createArcadeGame,
  tickArcade,
  typeArcade,
  type ArcadeState,
} from '../../shared/arcade/arcadeCore';
import { arcadeWords } from '../../shared/arcade/arcadeWords';

interface Props {
  onExit: () => void;
}

export function CommandArcadeGame({ onExit }: Props) {
  const stateRef = useRef<ArcadeState>(createArcadeGame(arcadeWords()));
  const [, setVersion] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const kick = () => setVersion((v) => v + 1);

  // boucle rAF : chute + spawn (cœur pur), la saisie va dans typeArcade
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const st = stateRef.current;
      if (st.phase === 'PLAYING') tickArcade(st, dt, arcadeWords());
      kick();
    };
    raf = requestAnimationFrame(loop);
    inputRef.current?.focus();
    return () => cancelAnimationFrame(raf);
  }, []);

  // Échap = rendre les contrôles (le parent ferme aussi si focus perdu)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onExit();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onExit]);

  const st = stateRef.current;
  const spec = LEVEL_SPECS[Math.min(MAX_LEVEL - 1, st.level - 1)];
  // l'état est muté in-place par la boucle rAF : on recalcule à chaque rendu (setVersion à chaque frame)
  const target = targetedPacket(st);
  const lanes: typeof st.packets[] = Array.from({ length: ARCADE_LANES }, () => []);
  for (const p of st.packets) lanes[p.lane]?.push(p);

  return (
    <div
      ref={wrapRef}
      className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Borne Command Arcade"
      onClick={() => inputRef.current?.focus()}
    >
      <div className="w-[min(92vw,760px)] border-2 border-amber-400/70 bg-[#0b0e17] shadow-2xl">
        {/* header borne */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-amber-400/40 bg-[#111726]">
          <span className="font-arcade text-xs text-amber-300">🕹 COMMAND ARCADE — borne du hall</span>
          <div className="flex items-center gap-4 text-[11px] font-terminal text-slate-300">
            <span>Niveau {st.level}/{MAX_LEVEL} · {spec.title}</span>
            <span>Score {st.score}</span>
            <span>{'🛡'.repeat(Math.max(0, st.lives)) || '—'}</span>
            <button
              type="button"
              onClick={onExit}
              className="px-2 py-1 border border-slate-600 text-slate-300 hover:bg-slate-700 font-terminal text-[10px]"
            >
              ÉCHAP — QUITTER
            </button>
          </div>
        </div>

        {/* zone de jeu : 3 colonnes, commandes qui tombent */}
        <div className="relative h-[380px] overflow-hidden bg-[radial-gradient(ellipse_at_top,#101a33_0%,#070a12_70%)] select-none">
          {lanes.map((packets, lane) => (
            <div key={lane} className="absolute top-0 bottom-0 w-1/3" style={{ left: `${lane * (100 / ARCADE_LANES)}%` }}>
              {packets.map((p) => {
                const isTarget = target?.uid === p.uid;
                const typedLen = isTarget ? st.input.length : 0;
                return (
                  <div
                    key={p.uid}
                    className="absolute left-1/2 -translate-x-1/2 px-2 py-1 font-terminal text-sm border whitespace-nowrap"
                    style={{
                      top: `${p.yPercent}%`,
                      borderColor: isTarget ? '#fbbf24' : '#334155',
                      color: isTarget ? '#fde68a' : '#e2e8f0',
                      background: isTarget ? 'rgba(251,191,36,0.12)' : 'rgba(2,6,23,0.75)',
                      textShadow: '0 0 6px rgba(56,189,248,0.6)',
                    }}
                  >
                    {isTarget && typedLen > 0 ? (
                      <>
                        <span className="text-emerald-400">{p.word.slice(0, typedLen)}</span>
                        <span>{p.word.slice(typedLen)}</span>
                      </>
                    ) : (
                      p.word
                    )}
                  </div>
                );
              })}
            </div>
          ))}
          {/* ligne de sol */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-red-500/60" />
          {st.phase !== 'PLAYING' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
              <div className="font-arcade text-lg text-amber-300">
                {st.phase === 'VICTORY' ? '🏆 TERMINAL CONQUÉRÉ !' : '💥 GAME OVER'}
              </div>
              <div className="font-terminal text-sm text-slate-200">
                Score final : {st.score} — {st.totalKills} commandes détruites — niveau {st.level}
              </div>
              <button
                type="button"
                onClick={() => {
                  stateRef.current = createArcadeGame(arcadeWords());
                  kick();
                  inputRef.current?.focus();
                }}
                className="px-4 py-2 border border-amber-400 text-amber-300 font-arcade text-xs hover:bg-amber-400/10"
              >
                REJOUER
              </button>
            </div>
          )}
        </div>

        {/* saisie + NEXT */}
        <div className="flex items-center gap-3 px-4 py-2 border-t border-amber-400/40 bg-[#111726]">
          <span className="font-terminal text-[10px] text-slate-400">NEXT&nbsp;:</span>
          {st.nextQueue.slice(0, NEXT_COUNT).map((w, i) => (
            <span key={i} className="font-terminal text-[11px] px-1.5 py-0.5 border border-slate-700 text-sky-300">{w}</span>
          ))}
          <input
            ref={inputRef}
            value={st.input}
            onChange={(e) => {
              const st2 = stateRef.current;
              if (st2.phase === 'PLAYING') typeArcade(st2, e.target.value);
              kick();
            }}
            placeholder="tapez une commande qui tombe… (jamais exécutée)"
            aria-label="Saisie arcade (aucune commande exécutée)"
            className="flex-1 bg-[#080c15] border border-slate-700 px-3 py-2 font-terminal text-sm text-amber-200 focus:outline-none focus:border-amber-400"
          />
          <span className="font-terminal text-[10px] text-slate-500">Échap : quitter</span>
        </div>
      </div>
    </div>
  );
}
