// Écran d'accueil de la démo : logo, Jouer en solo, Créer mon combattant.
// « Jouer en ligne » n'est PAS proposé comme disponible (recette réseau non passée).
import React from 'react';
import { FIGHTERS } from '../shared/fighters';
import { SCREEN_IMAGES } from '../data/screens';
import { FighterPortrait } from './FighterPortrait';
import type { LocalProfile } from '../client/profile';

interface HomeScreenProps {
  profile: LocalProfile | null;
  onPlaySolo: () => void;
  onCreate: () => void;
}

export function HomeScreen({ profile, onPlaySolo, onCreate }: HomeScreenProps) {
  const fighter = profile ? FIGHTERS.find((f) => f.id === profile.fighterId) : null;
  return (
    <div
      className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col items-center justify-center gap-6 relative px-4"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(251,191,36,0.08),transparent_60%)] pointer-events-none" />
      <div className="relative text-center flex flex-col items-center gap-4">
        <img
          src={SCREEN_IMAGES.logo}
          alt="KERNEL KOMBAT II — SYSADMIN EDITION"
          className="w-72 md:w-[26rem] max-w-full h-auto"
          style={{ imageRendering: 'pixelated' }}
        />
        <p className="font-['Press_Start_2P'] text-[9px] text-slate-200">SYSADMIN EDITION</p>
        {profile && fighter && (
          <div className="flex items-center gap-3 border border-amber-400/50 bg-slate-950/70 px-4 py-2">
            <FighterPortrait fighterId={profile.fighterId} size={40} />
            <span className="font-['Press_Start_2P'] text-[10px] text-amber-300">
              {profile.pseudo} · {fighter.name}
            </span>
          </div>
        )}
      </div>
      <div className="relative flex flex-col gap-4 w-80 max-w-full">
        <button
          onClick={onPlaySolo}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-amber-500/15 border border-amber-400/60 text-amber-300 hover:bg-amber-500/30 transition-colors text-left"
        >
          {profile ? 'JOUER EN SOLO' : 'JOUER EN SOLO'}
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            {profile
              ? `Combat libre contre l'IA avec ${profile.pseudo} — aucun compte requis`
              : 'Combat libre contre l\'IA — crée d\'abord ton combattant'}
          </span>
        </button>
        <button
          onClick={onCreate}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-emerald-500/15 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30 transition-colors text-left"
        >
          {profile ? 'MON COMBATTANT' : 'CRÉER MON COMBATTANT'}
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            Pseudo + perso, sauvegardé locally sur cet appareil
          </span>
        </button>
        <button
          disabled
          aria-disabled="true"
          title="Recette réseau en cours"
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-slate-500/10 border border-slate-600/60 text-slate-500 cursor-not-allowed text-left"
        >
          JOUER EN LIGNE
          <span className="block mt-3 text-[8px] text-slate-500 font-sans">
            Indisponible pour l'instant — recette multijoueur en cours
          </span>
        </button>
      </div>
    </div>
  );
}
