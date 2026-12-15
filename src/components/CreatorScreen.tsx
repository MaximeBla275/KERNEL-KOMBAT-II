// Créateur minimal de combattant : pseudo + choix d'un combattant existant + aperçu.
// Sauvegarde locale (localStorage) via src/client/profile.ts. Aucune inscription serveur.
import React, { useMemo, useState } from 'react';
import { FIGHTERS } from '../shared/fighters';
import { SCREEN_IMAGES } from '../data/screens';
import { FighterPortrait } from './FighterPortrait';
import { saveProfile, validatePseudo, type LocalProfile } from '../client/profile';

interface CreatorScreenProps {
  initial: LocalProfile | null;
  onSave: (profile: LocalProfile) => void;
  onBack: () => void;
}

export function CreatorScreen({ initial, onSave, onBack }: CreatorScreenProps) {
  const [pseudo, setPseudo] = useState(initial?.pseudo ?? '');
  const [fighterId, setFighterId] = useState<string>(initial?.fighterId ?? 'linus');
  const [touched, setTouched] = useState(false);

  const pseudoCheck = useMemo(() => validatePseudo(pseudo), [pseudo]);
  const fighter = FIGHTERS.find((f) => f.id === fighterId) ?? FIGHTERS[0];
  const canSave = pseudoCheck.ok && FIGHTERS.some((f) => f.id === fighterId);

  const handleSave = () => {
    setTouched(true);
    if (!pseudoCheck.ok) return;
    const profile: LocalProfile = {
      pseudo: pseudoCheck.pseudo,
      fighterId: fighter.id,
      createdAt: initial?.createdAt ?? Date.now(),
    };
    saveProfile(window.localStorage, profile);
    onSave(profile);
  };

  return (
    <div
      className="min-h-screen bg-[#0b0e17] bg-cover bg-center text-slate-100 flex flex-col items-center justify-center gap-6 relative px-4 py-8"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.select})` }}
    >
      <div className="absolute inset-0 bg-[#0b0e17]/80 pointer-events-none" />
      <div className="relative w-full max-w-3xl flex flex-col items-center gap-6">
        <h1 className="font-['Press_Start_2P'] text-base md:text-2xl text-emerald-400 text-center">
          {initial ? 'MON COMBATTANT' : 'CRÉER MON COMBATTANT'}
        </h1>

        <div className="w-full flex flex-col md:flex-row gap-6 items-center md:items-start">
          {/* Aperçu */}
          <div className="flex flex-col items-center gap-3 border border-emerald-400/50 bg-slate-950/80 p-4 w-64 shrink-0">
            <div className="border-4 border-amber-400 bg-slate-950 p-1">
              <FighterPortrait fighterId={fighter.id} size={96} />
            </div>
            <span className="font-['Press_Start_2P'] text-xs text-amber-300">{fighter.name}</span>
            <span className="font-['Press_Start_2P'] text-[8px] text-slate-400 text-center">
              {fighter.style} — {fighter.affinityLabel}
            </span>
            <div className="w-full mt-2 flex flex-col gap-1">
              {(['attack', 'defense', 'speed', 'special'] as const).map((k) => (
                <div key={k} className="flex items-center gap-2">
                  <span className="font-['Press_Start_2P'] text-[7px] text-slate-400 w-14">{k.toUpperCase()}</span>
                  <div className="flex-1 h-2 bg-slate-800">
                    <div
                      className="h-2 bg-emerald-400"
                      style={{ width: `${(fighter.stats[k] / 10) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Formulaire */}
          <div className="flex-1 w-full flex flex-col gap-4">
            <label className="flex flex-col gap-2">
              <span className="font-['Press_Start_2P'] text-[9px] text-slate-300">PSEUDO</span>
              <input
                value={pseudo}
                onChange={(e) => setPseudo(e.target.value)}
                onBlur={() => setTouched(true)}
                maxLength={18}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                placeholder="Ex. Azoth_01"
                className="bg-slate-950/90 border border-slate-600 focus:border-emerald-400/70 outline-none px-3 py-3 font-terminal text-sm text-slate-100"
              />
              {touched && !pseudoCheck.ok && (
                <span className="text-red-400 text-xs font-sans">{pseudoCheck.error}</span>
              )}
            </label>

            <div className="flex flex-col gap-2">
              <span className="font-['Press_Start_2P'] text-[9px] text-slate-300">COMBATTANT</span>
              <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                {FIGHTERS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFighterId(f.id)}
                    title={f.name}
                    className={
                      'flex flex-col items-center gap-1 border p-1 transition-colors ' +
                      (fighterId === f.id
                        ? 'border-emerald-400 bg-emerald-500/20'
                        : 'border-slate-700 bg-slate-950/70 hover:border-slate-500')
                    }
                  >
                    <FighterPortrait fighterId={f.id} size={40} />
                    <span className="font-['Press_Start_2P'] text-[6px] text-slate-300">{f.name}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 font-sans">
                Variante visuelle : aucune variante prête pour l'instant — le visuel du roster est utilisé.
              </p>
            </div>

            <div className="flex gap-3 mt-2">
              <button
                onClick={handleSave}
                disabled={!canSave}
                className="font-['Press_Start_2P'] text-[10px] px-5 py-3 bg-emerald-500/20 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {initial ? 'ENREGISTRER' : 'CRÉER'}
              </button>
              <button
                onClick={onBack}
                className="font-['Press_Start_2P'] text-[10px] px-5 py-3 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
              >
                RETOUR
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
