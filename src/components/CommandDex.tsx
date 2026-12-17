import { useState } from 'react';
import { readCommandDex } from '../client/commandDex';
import { DEX_CARDS } from '../shared/commandDexCatalog';
import { detectDexIntent, localDexReply, type DexIntent } from '../shared/dexTutor';
import { TRAINING_SYSTEMS } from '../shared/trainingAffinities';

type Card = typeof DEX_CARDS[number];

function DexTutorChat({ card, token }: { card: Card; token?: string }) {
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<{ question: string; text: string; generated: boolean }[]>([]);

  async function ask(raw: string, suggested?: DexIntent) {
    const text = raw.trim();
    if (!text || pending) return;
    const intent = suggested ?? detectDexIntent(text);
    setQuestion('');
    if (!intent) {
      setMessages(previous => [...previous.slice(-5), { question: text, text: 'Je peux expliquer la commande, ses options, son exemple ou un piège fréquent.', generated: false }]);
      return;
    }
    setPending(true);
    let response = { text: localDexReply(card, intent), generated: false };
    try {
      if (token) {
        const res = await fetch('/api/commande-dex/expliquer', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: card.id, intent }),
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok) {
          const data = await res.json();
          if (typeof data.text === 'string') response = { text: data.text, generated: data.generated === true };
        }
      }
    } catch { /* La fiche locale reste disponible. */ }
    finally {
      setMessages(previous => [...previous.slice(-5), { question: text, ...response }]);
      setPending(false);
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-sky-700/70 bg-slate-950/60 p-4">
      <div>
        <h3 className="font-semibold text-sky-200">Guide des commandes</h3>
        <code className="mt-1 block break-words text-sm text-amber-200">{card.command}</code>
        <p className="mt-1 text-sm text-slate-300">{card.explanation}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {([['explain', 'À quoi ça sert ?'], ['options', 'Les options'], ['example', 'Un exemple'], ['mistake', 'Piège fréquent']] as const).map(([intent, label]) => (
          <button type="button" disabled={pending} key={intent} onClick={() => void ask(label, intent)} className="rounded border border-slate-600 px-2 py-1 text-xs text-slate-200 hover:border-sky-400 disabled:opacity-50">{label}</button>
        ))}
      </div>
      <div role="log" aria-live="polite" className="max-h-44 space-y-3 overflow-y-auto">
        {messages.map((entry, i) => <div key={i} className="text-sm">
          <p className="break-words text-slate-300">Toi : {entry.question}</p>
          <p className="mt-1 break-words text-sky-200">{entry.generated ? 'Guide Mistral' : 'Fiche locale'} : {entry.text}</p>
        </div>)}
        {pending && <p className="text-sm text-slate-400">Le guide réfléchit…</p>}
      </div>
      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void ask(question); }}>
        <input aria-label="Question au guide" placeholder="Par exemple : à quoi sert cette option ?" maxLength={200} value={question} onChange={(e) => setQuestion(e.target.value)} className="min-w-[150px] flex-1 rounded border border-slate-600 bg-slate-900 px-2 py-2 text-sm" />
        <button type="submit" disabled={!question.trim() || pending} className="rounded border border-sky-700 px-3 py-2 text-sm text-sky-200 disabled:opacity-50">Envoyer</button>
      </form>
      <p className="text-xs text-slate-400">{token ? 'Le guide reçoit la fiche et le type de question, pas ta saisie.' : 'Mode invité : réponses de la fiche locale.'}</p>
    </div>
  );
}

export function CommandDex({ token }: { token?: string }) {
  const ids = new Set(readCommandDex());
  const discovered = DEX_CARDS.filter(card => ids.has(card.id));
  const [selectedId, setSelectedId] = useState(discovered[0]?.id);
  const selected = discovered.find(card => card.id === selectedId);
  const groups = TRAINING_SYSTEMS.map(system => ({
    ...system, cards: discovered.filter(card => card.system === system.id),
  })).filter(group => group.cards.length > 0);
  return (
    <section aria-label="Commande-Dex" className="space-y-4 rounded-lg border border-sky-800 bg-slate-900 p-4 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-sky-200">Commande-Dex</h2>
        <p className="mt-1 text-sm text-slate-300">{discovered.length} / {DEX_CARDS.length} entrées découvertes</p>
        <p className="mt-1 text-xs text-slate-400">Débloque des entrées en réussissant un exercice sans afficher la réponse, ou en validant une commande prise en charge en combat local. Progression sur ce navigateur.</p>
      </div>
      {groups.length === 0 && <p className="text-sm text-slate-400">Aucune commande découverte. Réussis un premier exercice pour remplir ton carnet.</p>}
      {groups.map(group => (
        <div key={group.id}>
          <h3 className="mb-1 text-sm font-semibold text-slate-200">{group.label}</h3>
          <ul className="divide-y divide-slate-700">
            {group.cards.map(card => (
              <li key={card.id}>
                <button type="button" aria-pressed={selectedId === card.id} className="flex w-full items-start justify-between gap-3 rounded px-2 py-2 text-left text-sm hover:bg-sky-900/30 aria-pressed:bg-sky-900/30" onClick={() => setSelectedId(card.id)}>
                  <code className="min-w-0 break-words text-amber-200">{card.command}</code>
                  <span className="shrink-0 text-xs text-slate-400">{card.source}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {selected && <DexTutorChat key={selected.id} card={selected} token={token} />}
    </section>
  );
}
