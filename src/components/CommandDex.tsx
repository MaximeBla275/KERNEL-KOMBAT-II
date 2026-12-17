import { useState } from 'react';
import { readCommandDex } from '../client/commandDex';
import { DEX_CARDS } from '../shared/commandDexCatalog';
import { detectDexIntent, localDexReply, type DexIntent } from '../shared/dexTutor';
import { BESTIARY } from '../shared/bestiary';
import { FighterPortrait } from './FighterPortrait';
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
      <h3 className="font-semibold text-sky-200">Prof du Dex</h3>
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

const CATEGORIES = ['Fichiers', 'Réseau', 'Journaux', 'Services', 'Droits et intégrité', 'Système'] as const;
type Category = typeof CATEGORIES[number];

function category(card: Card): Category {
  const cmd = card.command.toLowerCase();
  if (/^(cat|grep|du|df|pwd|get-location|get-childitem|get-volume|diskutil)\b/.test(cmd) || /^ls(?! -le)\b/.test(cmd)) return 'Fichiers';
  if (/^(ip |networksetup|ipconfig|show ip |show vlan |show ntp )/.test(cmd)) return 'Réseau';
  if (/^(journalctl|show logging|get-winevent)\b/.test(cmd)) return 'Journaux';
  if (/^(systemctl|get-service)\b/.test(cmd)) return 'Services';
  if (/^(id|stat|ls -le|sha256sum|shasum|whoami|csrutil|get-acl|get-filehash|show users|show access-lists)\b/.test(cmd)) return 'Droits et intégrité';
  return 'Système';
}

export function CommandDex({ token }: { token?: string }) {
  const ids = new Set(readCommandDex());
  const discovered = DEX_CARDS.filter(card => ids.has(card.id));
  const [tab, setTab] = useState<'commands' | 'bestiary'>('commands');
  const [selectedId, setSelectedId] = useState(discovered[0]?.id);
  const [system, setSystem] = useState('all');
  const [kind, setKind] = useState('all');
  const [creatureId, setCreatureId] = useState<string>(BESTIARY[0].id);
  const creature = BESTIARY.find(entry => entry.id === creatureId);
  const visible = discovered.filter(card => (system === 'all' || card.system === system) && (kind === 'all' || category(card) === kind));
  const selected = visible.find(card => card.id === selectedId) ?? visible[0];
  const knownCreatures = BESTIARY.filter(entry => ids.has('monstre:' + entry.id)).length;
  const selector = 'min-w-0 rounded border border-slate-600 bg-slate-950 px-2 py-1 text-slate-100';
  return (
    <section aria-label="Commande-Dex" className="space-y-4 rounded-lg border border-sky-800 bg-slate-900 p-4 sm:p-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-amber-300">Root Café · Carnet d’exploration</p>
        <h2 className="mt-1 text-xl font-bold text-sky-200">KernelDex</h2>
      </div>
      <nav aria-label="Onglets du KernelDex" className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={tab === 'bestiary'} className="rounded border border-slate-600 px-3 py-1 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-200" onClick={() => setTab('bestiary')}>Bestiaire</button>
        <button type="button" aria-pressed={tab === 'commands'} className="rounded border border-slate-600 px-3 py-1 text-sm aria-pressed:border-amber-300 aria-pressed:text-amber-200" onClick={() => setTab('commands')}>Commandes</button>
      </nav>
      {tab === 'bestiary' ? (
        <div className="grid gap-3 md:grid-cols-[minmax(150px,1fr)_2fr]">
          <div className="space-y-2">
            <p className="text-sm text-slate-300">{knownCreatures} / {BESTIARY.length} créatures découvertes</p>
            {BESTIARY.map((item, index) => {
              const known = ids.has('monstre:' + item.id);
              return <button type="button" key={item.id} aria-pressed={creatureId === item.id} onClick={() => setCreatureId(item.id)} className="block w-full rounded border border-slate-700 px-2 py-2 text-left text-xs aria-pressed:border-amber-400">
                {known ? item.name : 'Créature inconnue ' + (index + 1)}
              </button>;
            })}
          </div>
          {creature && ids.has('monstre:' + creature.id) ? (
            <article className="space-y-2 rounded-lg border border-slate-700 bg-slate-950/60 p-4">
              <FighterPortrait fighterId={creature.fighterId} size={96} />
              <h3 className="font-bold text-amber-200">{creature.name}</h3>
              <p className="text-xs text-slate-400">{creature.location} · Combattue</p>
              <p className="text-sm text-slate-200">{creature.description}</p>
              <h4 className="font-semibold text-sky-200">Comment la combattre</h4>
              <p className="text-sm text-slate-200">{creature.tactic}</p>
              <p className="text-sm text-slate-300">Commandes utiles : {creature.commands.map(cmd => <code key={cmd} className="mr-1 rounded bg-slate-800 px-2 py-1 text-amber-200">{cmd}</code>)}</p>
            </article>
          ) : (
            <article className="rounded-lg border border-dashed border-slate-600 bg-slate-950/50 p-4">
              <h3 className="font-semibold text-slate-200">Fiche verrouillée</h3>
              <p className="mt-1 text-sm text-slate-400">Depuis le Root Café, pars en expédition au Champ de Bugs. Termine le duel contre cette créature, même si tu perds, pour ouvrir sa fiche.</p>
            </article>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-slate-300">{discovered.length} / {DEX_CARDS.length} commandes découvertes · progression sur ce navigateur</p>
          <div className="grid gap-3 lg:grid-cols-[minmax(150px,1fr)_minmax(180px,1.3fr)_minmax(235px,1.5fr)]">
            <div className="min-w-0 space-y-3">
              <label className="grid gap-1 text-xs">Système
                <select aria-label="Système du Dex" value={system} onChange={(e) => setSystem(e.target.value)} className={selector}>
                  <option value="all">Tous les systèmes</option>
                  {TRAINING_SYSTEMS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-xs">Catégorie
                <select aria-label="Catégorie du Dex" value={kind} onChange={(e) => setKind(e.target.value)} className={selector}>
                  <option value="all">Toutes</option>
                  {CATEGORIES.map(item => <option key={item}>{item}</option>)}
                </select>
              </label>
              {!visible.length && <p className="text-sm text-slate-400">{discovered.length ? 'Aucune commande ne correspond aux filtres.' : 'Valide un exercice ou une commande de combat local pour remplir le carnet.'}</p>}
              <ul className="max-h-64 divide-y divide-slate-700 overflow-y-auto">
                {visible.map(card => (
                  <li key={card.id}>
                    <button type="button" aria-pressed={selected?.id === card.id} className="flex w-full flex-wrap justify-between gap-1 rounded px-2 py-2 text-left text-sm hover:bg-sky-900/30 aria-pressed:bg-sky-900/30" onClick={() => setSelectedId(card.id)}>
                      <code className="min-w-0 break-words text-amber-200">{card.command}</code>
                      <span className="shrink-0 text-xs text-slate-400">{card.source}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {selected && (
              <article aria-label="Fiche de la commande" className="min-w-0 space-y-3 rounded-lg border border-slate-700 bg-slate-950/60 p-4">
                <p className="text-xs uppercase tracking-widest text-emerald-300">Découverte</p>
                <h3 className="break-words font-mono font-semibold text-amber-200">{selected.command}</h3>
                <p className="text-xs text-slate-400">{TRAINING_SYSTEMS.find(s => s.id === selected.system)?.label} · {category(selected)}</p>
                <p className="text-sm text-slate-300">{selected.explanation}</p>
                {selected.example && selected.example !== selected.command && <div>
                  <h4 className="text-sm font-semibold">Exemple</h4>
                  <code className="mt-1 block break-words rounded bg-slate-900 p-2 text-sm text-sky-200">{selected.example}</code>
                </div>}
              </article>
            )}
            {selected && <DexTutorChat key={selected.id} card={selected} token={token} />}
          </div>
        </>
      )}
    </section>
  );
}
