import { recordTrainingDiscovery } from '../client/commandDex';
import { CommandDex } from './CommandDex';
import { useState } from 'react';
import { matchesTrainingAnswer, TRAINING_CARDS, TRAINING_LEVELS, type TrainingLevel, type TrainingMode } from '../data/training';
import { TRAINING_SYSTEMS, type TrainingSystem } from '../shared/trainingAffinities';

const control = 'rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-100';
const action = 'rounded-md border border-amber-400/50 px-3 py-2 text-sm text-amber-200 hover:bg-amber-400/10';
type Filter = 'all' | 'affinities' | TrainingSystem;

export function TrainingScreen({ affinities = [], onClose, embedded = false, token }: {
  affinities?: readonly TrainingSystem[];
  onClose: () => void;
  embedded?: boolean;
  token?: string;
}) {
  const [showDex, setShowDex] = useState(false);
  const [mode, setMode] = useState<TrainingMode>('tssr');
  const [system, setSystem] = useState<Filter>(affinities.length ? 'affinities' : 'all');
  const [level, setLevel] = useState<TrainingLevel | 'all'>('all');
  const [pos, setPos] = useState(0);
  const [answer, setAnswer] = useState('');
  const [hintUsed, setHintUsed] = useState(false);
  const [feedback, setFeedback] = useState<'idle' | 'correct' | 'incorrect' | 'revealed'>('idle');
  const [passed, setPassed] = useState<ReadonlySet<string>>(() => new Set());
  const deck = TRAINING_CARDS.filter(card =>
    card.mode === mode && (level === 'all' || card.level === level) &&
    (system === 'all' || (system === 'affinities' ? affinities.includes(card.system) : card.system === system))
  );
  const card = deck.length ? deck[pos % deck.length] : undefined;

  function reset(next = 0) {
    setPos(next);
    setAnswer('');
    setHintUsed(false);
    setFeedback('idle');
  }

  return (
    <section aria-label="Atelier de commandes" className={embedded ? 'space-y-4' : 'min-h-screen bg-slate-950 px-4 py-8 text-slate-100'}>
      <div className={`mx-auto space-y-5 ${showDex ? 'max-w-6xl' : 'max-w-2xl'}`}>
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-amber-300">Root Café · entraînement</p>
            <h1 className="mt-2 text-2xl font-bold">Atelier de commandes</h1>
          </div>
          <button type="button" className={action} onClick={onClose}>{embedded ? 'Retour à ma fiche' : 'Retour à l’accueil'}</button>
        </header>
        <button type="button" className={action} aria-pressed={showDex} onClick={() => setShowDex(current => !current)}>
          {showDex ? 'Retour aux exercices' : 'Ouvrir le Commande-Dex'}
        </button>
        {showDex ? <CommandDex token={token} /> : <>
        <p className="text-sm text-slate-400">Tape la commande attendue. C’est une simulation : rien n’est exécuté sur ta machine ni sur un autre système.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm">Parcours
            <select aria-label="Parcours" className={control} value={mode} onChange={(e) => { setMode(e.target.value as TrainingMode); reset(); }}>
              <option value="tssr">TSSR · support et administration</option>
              <option value="defense">Sécurité défensive</option>
            </select>
          </label>
          <label className="grid gap-1 text-sm">Système
            <select aria-label="Système" className={control} value={system} onChange={(e) => { setSystem(e.target.value as Filter); reset(); }}>
              <option value="all">Tous les systèmes</option>
              {affinities.length > 0 && <option value="affinities">Mes affinités</option>}
              {TRAINING_SYSTEMS.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">Niveau
            <select aria-label="Niveau" className={control} value={level} onChange={(e) => { setLevel(e.target.value as TrainingLevel | 'all'); reset(); }}>
              <option value="all">Tous les niveaux</option>
              {TRAINING_LEVELS.map(item => <option key={item}>{item}</option>)}
            </select>
          </label>
        </div>
        {card ? (
          <form className="space-y-4 rounded-lg border border-slate-700 bg-slate-900/70 p-4 sm:p-6" onSubmit={(e) => {
            e.preventDefault();
            if (!answer.trim() || feedback === 'correct' || feedback === 'revealed') return;
            if (matchesTrainingAnswer(card, answer)) {
              if (!hintUsed) {
                recordTrainingDiscovery(card.id);
                setPassed(current => new Set([...current, card.id]));
              }
              setFeedback('correct');
            } else setFeedback('incorrect');
          }}>
            <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-400">
              <span>{TRAINING_SYSTEMS.find(s => s.id === card.system)?.label} · {card.level}</span>
              <span>{pos % deck.length + 1} / {deck.length} · {deck.filter(item => passed.has(item.id)).length} réussi(s)</span>
            </div>
            <p className="text-base font-semibold">{card.question}</p>
            <label className="grid gap-1 text-sm">Ta commande
              <input aria-label="Ta commande" value={answer} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={180} className={control + ' w-full font-mono'} onChange={(e) => { setAnswer(e.target.value); setFeedback('idle'); }} />
            </label>
            <div aria-live="polite" className="space-y-1 text-sm">
              {feedback === 'incorrect' && <p className="text-amber-200">Pas encore. Vérifie le nom, les options et leur ordre, ou affiche la correction.</p>}
              {(feedback === 'correct' || feedback === 'revealed') && (
                <div className="space-y-2">
                  <p className={feedback === 'correct' ? 'text-emerald-300' : 'text-sky-300'}>{feedback === 'correct' ? 'Correct.' : 'Correction'}</p>
                  <code className="block break-words rounded bg-slate-950 p-2 text-amber-200">{card.command}</code>
                  <p className="text-slate-300">{card.explanation}</p>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={action}>Valider</button>
              <button type="button" className={action} onClick={() => { setHintUsed(true); setFeedback('revealed'); }}>Voir la correction</button>
              <button type="button" className={action} onClick={() => reset(pos + 1)}>Exercice suivant</button>
            </div>
          </form>
        ) : <p role="status" className="rounded border border-slate-700 p-4">Aucun exercice ne correspond à ces filtres. Change de système ou de niveau.</p>}
        </>}
      </div>
    </section>
  );
}
