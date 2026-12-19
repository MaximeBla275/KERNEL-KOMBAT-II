import { useEffect, useRef, useState } from 'react';
import { readCommandDex } from '../client/commandDex';
import { DEX_CARDS } from '../shared/commandDexCatalog';
import { detectDexIntent, localDexReply, type DexIntent } from '../shared/dexTutor';
import { BESTIARY, type Creature } from '../shared/bestiary';
import { FIGHTER_MANIFEST_SHEET } from '../engine/spriteSheetLoader';
import { loadSpriteSheet } from '../engine/spriteManifestLoader';
import { tagFrames } from '../shared/spritesManifest';
import { TRAINING_SYSTEMS } from '../shared/trainingAffinities';

type Card = typeof DEX_CARDS[number];

const panel = 'min-w-0 rounded-lg border border-slate-600 bg-slate-950/60 p-4';
const guidePanel = 'flex min-w-0 flex-col gap-3 rounded-lg border border-cyan-500/60 bg-slate-950 p-4';
const tabButton = 'rounded-t-md border border-slate-600 px-4 py-2 text-sm font-bold text-slate-200 hover:text-white aria-pressed:border-amber-300 aria-pressed:bg-amber-300 aria-pressed:text-slate-950';

function CreatureSprite({ creature, className }: { creature: Creature; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const name = creature.artTag ? 'rpg_creatures' : FIGHTER_MANIFEST_SHEET[creature.fighterId];
    const ctx = ref.current?.getContext('2d');
    if (!name || !ctx) return;
    let active = true;
    ctx.clearRect(0, 0, 128, 128);
    void loadSpriteSheet(name).then(({ manifest, image }) => {
      const idle = tagFrames(manifest, creature.artTag ?? 'idle')[0];
      if (!active || !idle) return;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, idle.x, idle.y, idle.w, idle.h, 0, 0, 128, 128);
    }).catch(() => { /* Le nom et le contenu de la fiche restent lisibles. */ });
    return () => { active = false; };
  }, [creature]);

  return <canvas ref={ref} aria-hidden="true" width={128} height={128} className={'pixel-canvas block aspect-square ' + className} />;
}

function GuideHeading() {
  return <h3 className="border-b border-cyan-800 pb-2 font-mono font-bold text-cyan-300"><span aria-hidden="true">&gt;_ </span>Prof du Dex</h3>;
}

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
    <aside className={guidePanel}>
      <GuideHeading />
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
      <form className="mt-auto flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void ask(question); }}>
        <input aria-label="Question au guide" placeholder="Ta question…" maxLength={200} value={question} onChange={(e) => setQuestion(e.target.value)} className="min-w-[150px] flex-1 rounded border border-slate-600 bg-slate-900 px-2 py-2 text-sm" />
        <button type="submit" disabled={!question.trim() || pending} className="rounded border border-sky-700 px-3 py-2 text-sm text-sky-200 disabled:opacity-50">Envoyer</button>
      </form>
      <p className="text-xs text-slate-400">{token ? 'Le guide reçoit la fiche et le type de question, pas ta saisie.' : 'Mode invité : réponses de la fiche locale.'}</p>
    </aside>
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

export function CommandDex({ token, onBack, backLabel = 'Retour aux exercices' }: { token?: string; onBack: () => void; backLabel?: string }) {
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
  const unlocked = creature && ids.has('monstre:' + creature.id) ? creature : null;
  return (
    <section aria-label="Commande-Dex" className="overflow-hidden rounded-xl border border-cyan-400/70 bg-[#0a1426] text-slate-100 shadow-[0_0_24px_#22d3ee22]">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <h2 className="font-mono text-2xl font-black uppercase tracking-widest text-white sm:text-3xl"><span aria-hidden="true" className="mr-3 text-cyan-300">&gt;_</span>KernelDex</h2>
        <button type="button" className="rounded border border-slate-500 px-3 py-2 text-sm text-slate-200 hover:border-cyan-300" onClick={onBack}>{backLabel}</button>
      </header>
      <nav aria-label="Onglets du KernelDex" className="flex gap-2 border-b border-slate-500 px-4 sm:px-6">
        <button type="button" aria-pressed={tab === 'bestiary'} className={tabButton} onClick={() => setTab('bestiary')}>Bestiaire</button>
        <button type="button" aria-pressed={tab === 'commands'} className={tabButton} onClick={() => setTab('commands')}>Commandes</button>
      </nav>
      <div className="grid items-stretch gap-3 p-4 sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)_minmax(0,1.1fr)]">
      {tab === 'bestiary' ? (
        <>
          <div className={panel}>
            <h3 className="font-bold text-white">Rencontres</h3>
            <p className="mb-3 text-xs text-slate-400">{knownCreatures} / {BESTIARY.length} créatures découvertes</p>
            <ul className="space-y-2">
              {BESTIARY.map((item, index) => {
                const known = ids.has('monstre:' + item.id);
                return <li key={item.id}>
                  <button type="button" aria-pressed={creatureId === item.id} onClick={() => setCreatureId(item.id)} className="flex min-h-14 w-full items-center gap-2 rounded border border-slate-600 px-2 py-1 text-left text-sm hover:border-cyan-300 aria-pressed:border-amber-300 aria-pressed:bg-amber-400/10">
                    {known ? <CreatureSprite creature={item} className="w-10 shrink-0" /> : <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded bg-slate-800 font-mono text-lg text-slate-400">?</span>}
                    {known ? item.name : 'Créature inconnue ' + (index + 1)}
                  </button>
                </li>;
              })}
            </ul>
          </div>
          {unlocked ? (
            <article className={panel + ' space-y-3'}>
              <div className="grid place-items-center rounded border border-cyan-900 bg-[radial-gradient(ellipse_at_bottom,#12324b,transparent_72%)]">
                <CreatureSprite creature={unlocked} className="w-full max-w-48" />
              </div>
              <p className="font-mono text-xs font-bold uppercase text-emerald-300">Combattue · {unlocked.location}</p>
              <h3 className="font-mono text-xl font-black text-white">{unlocked.name}</h3>
              <p className="text-sm text-slate-200">{unlocked.description}</p>
              <h4 className="font-semibold text-amber-200">Commandes conseillées</h4>
              <div className="flex flex-wrap gap-2">
                {unlocked.commands.map(cmd => <code key={cmd} className="rounded border border-slate-600 px-2 py-1 text-emerald-300">{cmd}</code>)}
              </div>
            </article>
          ) : (
            <article className={panel + ' border-dashed'}>
              <h3 className="font-semibold text-slate-200">Fiche verrouillée</h3>
              <p className="mt-1 text-sm text-slate-400">Depuis le Root Café, pars en expédition au Champ de Bugs. Termine le duel contre cette créature, même si tu perds, pour ouvrir sa fiche.</p>
            </article>
          )}
          <aside className={guidePanel + ' md:col-span-2 lg:col-span-1'}>
            <GuideHeading />
            <p className="rounded border border-cyan-800 bg-cyan-950/40 p-3 text-sm text-cyan-100">{unlocked ? unlocked.tactic : 'Termine une rencontre pour découvrir les conseils adaptés à la créature.'}</p>
            <button type="button" onClick={() => setTab('commands')} className="mt-auto self-start rounded border border-cyan-700 px-3 py-2 text-sm text-cyan-200 hover:border-cyan-300">En savoir plus dans Commandes</button>
          </aside>
        </>
      ) : (
        <>
            <div className={panel + ' space-y-3'}>
              <p className="text-xs text-slate-300">{discovered.length} / {DEX_CARDS.length} commandes découvertes · progression sur ce navigateur</p>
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
              <article aria-label="Fiche de la commande" className={panel + ' space-y-3'}>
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
            {!selected && <article className={panel}>Sélectionne une commande pour afficher sa fiche.</article>}
            <div className="grid min-w-0 md:col-span-2 lg:col-span-1">
              {selected ? <DexTutorChat key={selected.id} card={selected} token={token} /> : <aside className={guidePanel}>
                <GuideHeading />
                <p className="text-sm text-slate-300">Découvre une commande pour me poser une question.</p>
              </aside>}
            </div>
        </>
      )}
      </div>
    </section>
  );
}
