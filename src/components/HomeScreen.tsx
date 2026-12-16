// Écran d'accueil : Créer un compte et jouer / Se connecter / Installer le jeu / Solo rapide.
import React, { useEffect, useState } from 'react';
import { FIGHTERS } from '../shared/fighters';
import { SCREEN_IMAGES } from '../data/screens';
import { FighterPortrait } from './FighterPortrait';
import type { LocalProfile } from '../client/profile';
import { installState, onInstallStateChange, promptInstall, type InstallState } from '../client/pwa';

interface HomeScreenProps {
  profile: LocalProfile | null;
  onPlaySolo: () => void;
  /** Connexion / inscription -> salon en ligne (?mode=world après auth). */
  onAccount: () => void;
  /** Ouvre les réglages (volume musique/SFX, etc.). */
  onOpenSettings?: () => void;
  /** Aventure solo (RPG simple sur la Route 01). */
  onPlayAdventure?: () => void;
}

export function HomeScreen({ profile, onPlaySolo, onAccount, onOpenSettings, onPlayAdventure }: HomeScreenProps) {
  const fighter = profile ? FIGHTERS.find((f) => f.id === profile.fighterId) : null;
  const [install, setInstall] = useState<InstallState>(installState());
  const [installMsg, setInstallMsg] = useState('');

  useEffect(() => onInstallStateChange(setInstall), []);

  const handleInstall = async () => {
    const ok = await promptInstall();
    if (!ok) {
      setInstallMsg(
        install.installed
          ? 'Le jeu est déjà installé (icône sur l’écran d’accueil).'
          : 'Installation non proposée par ce navigateur : menu ⋮ → « Installer KERNEL KOMBAT II » (ou « Ajouter à l’écran d’accueil » sur mobile).'
      );
    } else {
      setInstallMsg('Installation lancée !');
    }
  };

  return (
    <div className="min-h-screen bg-[#0b0e17] text-slate-100 flex flex-col items-center justify-center gap-6 relative px-4">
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
          onClick={onAccount}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-sky-500/15 border border-sky-400/60 text-sky-300 hover:bg-sky-500/30 transition-colors text-left"
        >
          CRÉER UN COMPTE ET JOUER
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            Inscription / connexion puis salon en ligne (chat, monde, duels)
          </span>
        </button>
        <button
          onClick={onAccount}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-sky-500/10 border border-sky-400/40 text-sky-200 hover:bg-sky-500/20 transition-colors text-left"
        >
          SE CONNECTER
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            Compte existant — retour au salon
          </span>
        </button>
        <button
          onClick={onPlaySolo}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-amber-500/15 border border-amber-400/60 text-amber-300 hover:bg-amber-500/30 transition-colors text-left"
        >
          SOLO RAPIDE
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            Combat contre l'IA, sans compte{profile ? ` — ${profile.pseudo}` : ''}
          </span>
        </button>
        {onPlayAdventure && (
          <button
            onClick={onPlayAdventure}
            className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-violet-500/15 border border-violet-400/60 text-violet-300 hover:bg-violet-500/30 transition-colors text-left"
          >
            AVENTURE (RPG)
            <span className="block mt-3 text-[8px] text-slate-300 font-sans">
              Route 01 : combats sauvages, dresseurs, puis le boss — sans compte
            </span>
          </button>
        )}
        <button
          onClick={handleInstall}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-emerald-500/15 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30 transition-colors text-left"
        >
          {install.installed ? 'JEU INSTALLÉ' : install.canInstall ? 'INSTALLER LE JEU' : 'INSTALLER LE JEU'}
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            {install.installed
              ? 'Déjà installé — retrouve-le sur l’écran d’accueil'
              : 'Version installable (PWA) sur ce domaine — duel et chat exigent Internet'}
          </span>
        </button>
        {installMsg && (
          <p className="text-[11px] text-slate-300 font-sans bg-slate-900/80 border border-slate-700 px-3 py-2">
            {installMsg}
          </p>
        )}
      </div>
      <footer className="relative pb-4 text-sm text-slate-400 flex items-center gap-4">
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="font-['Press_Start_2P'] text-[8px] px-3 py-2 bg-slate-800/80 border border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            RÉGLAGES
          </button>
        )}
        <a href="/mentions-legales.html" className="underline underline-offset-4 hover:text-slate-100">
          Mentions légales
        </a>
      </footer>
    </div>
  );
}
