// Lot C — boîte de dialogue PNJ (E près d'un PNJ). Échap ferme et rend les contrôles.
import React, { useEffect, useRef, useState } from 'react';

export interface NpcDialogMessage {
  from: string; // 'moi' | nom du PNJ
  text: string;
  generated?: boolean; // true = réponse LLM (affichée comme générée)
}

interface Props {
  name: string;
  messages: NpcDialogMessage[];
  onSend: (text: string) => void;
  onClose: () => void;
}

export function NpcDialog({ name, messages, onSend, onClose }: Props) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);
  useEffect(() => {
    listRef.current?.scrollTo(0, listRef.current.scrollHeight);
  }, [messages]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Une fenêtre modale ouverte par-dessus reçoit Échap avant ce dialogue.
      if (e.code === 'Escape' && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div className="absolute bottom-16 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,520px)] border-2 border-sky-400/60 bg-[#0b0e17]/95 shadow-2xl"
      role="dialog" aria-modal="true" aria-label={`Dialogue avec ${name}`}>
      <div className="flex items-center justify-between px-3 py-2 border-b border-sky-400/40 bg-[#111726]">
        <span className="font-arcade text-[11px] text-sky-300">💬 {name}</span>
        <button type="button" onClick={onClose} aria-label="Fermer le dialogue"
          className="px-2 py-1 border border-slate-600 text-slate-300 hover:bg-slate-700 font-terminal text-[10px]">
          ÉCHAP — FERMER
        </button>
      </div>
      <div ref={listRef} className="max-h-48 overflow-y-auto px-3 py-2 space-y-1.5">
        {messages.length === 0 && (
          <div className="text-[11px] text-slate-500 font-sans">Parlez à {name}… (texte adressé au PNJ uniquement)</div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`text-xs font-sans ${m.from === 'moi' ? 'text-right text-slate-300' : 'text-left text-sky-200'}`}>
            <span className="font-semibold">{m.from === 'moi' ? 'Moi' : m.from}</span>
            {m.generated === true && <span className="ml-1 text-[9px] text-amber-400/80">(généré)</span>}
            <span className="ml-1.5">{m.text}</span>
          </div>
        ))}
      </div>
      <form
        aria-describedby="npc-privacy-note"
        className="flex gap-2 px-3 py-2 border-t border-sky-400/40"
        onSubmit={(e) => {
          e.preventDefault();
          const t = draft.trim();
          if (!t) return;
          setDraft('');
          onSend(t);
        }}
      >
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={200}
          placeholder={`Parler à ${name}…`}
          aria-label={`Message pour ${name}`}
          className="flex-1 bg-[#080c15] border border-slate-700 px-3 py-1.5 text-xs font-sans text-slate-100 focus:outline-none focus:border-sky-400"
        />
        <button type="submit" className="px-3 py-1.5 border border-sky-400 text-sky-300 text-xs font-arcade hover:bg-sky-400/10">
          ENVOYER
        </button>
      </form>
      <p id="npc-privacy-note" className="px-3 pb-2 text-[10px] text-slate-400">
        Si le dialogue IA est activé, ce message est envoyé à Mistral. N’envoyez aucune donnée personnelle ni secret.
      </p>
    </div>
  );
}
