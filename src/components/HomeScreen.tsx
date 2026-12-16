// Écran d'accueil : Créer un compte et jouer / Se connecter / Installer le jeu / Solo rapide.
import React, { useEffect, useState } from 'react';
import { SCREEN_IMAGES } from '../data/screens';
import type { AuthMode } from './AuthScreen';
import { installState, onInstallStateChange, promptInstall, type InstallState } from '../client/pwa';

interface HomeScreenProps {
  onPlaySolo: () => void;
  /** Connexion / inscription -> salon en ligne (?mode=world après auth). */
  onAccount: (mode: AuthMode) => void;
}

export function HomeScreen({ onPlaySolo, onAccount }: HomeScreenProps) {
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
      </div>
      <div className="relative flex flex-col gap-4 w-80 max-w-full">
        <button
          onClick={() => onAccount('register')}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-sky-500/15 border border-sky-400/60 text-sky-300 hover:bg-sky-500/30 transition-colors text-left"
        >
          CRÉER UN COMPTE ET JOUER
          <span className="block mt-3 text-[8px] text-slate-300 font-sans">
            Nouveau joueur ? Crée ton compte pour rejoindre le salon.
          </span>
        </button>
        <button
          onClick={() => onAccount('login')}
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
            Combat contre l’IA, sans compte
          </span>
        </button>
        <button
          onClick={handleInstall}
          className="font-['Press_Start_2P'] text-[11px] px-6 py-5 bg-emerald-500/15 border border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30 transition-colors text-left"
        >
          {install.installed ? 'JEU INSTALLÉ' : 'INSTALLER LE JEU'}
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
      <footer className="relative pb-4 text-sm text-slate-400">
        <a href="/mentions-legales.html" className="underline underline-offset-4 hover:text-slate-100">
          Mentions légales
        </a>
      </footer>
    </div>
  );
}
