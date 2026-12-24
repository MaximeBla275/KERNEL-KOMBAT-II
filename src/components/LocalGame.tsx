import React, { useEffect, useState } from 'react';
import { getFighterById, getStageById } from '../data/fightersAndStages';
import { loadGameSettings, saveGameSettings } from '../client/settingsStorage';
import { loadArcadeRun } from '../client/arcadeStorage';
import { SCREEN_IMAGES } from '../data/screens';
import { soundEngine } from '../engine/soundEngine';
import { FighterId, GameMode, GameSettings, StageId } from '../types/game';
import type { LocalProfile } from '../client/profile';
import { ArcadeMode } from './arcadeRun/ArcadeMode';
import { BattleArena, MatchSummaryData } from './BattleArena';
import { CharacterSelect } from './CharacterSelect';
import { FighterPortrait } from './FighterPortrait';
import { IconSprite } from './IconSprite';
import { SettingsModal } from './SettingsModal';

/**
 * VERSION SOLO (100% local, aucun serveur ni compte requis).
 *
 * La simulation BattleArena tourne entièrement côté client ; en mode 'arcade',
 * le p2 est piloté par l'IA (typing de commandes, voir getCpuCommandPool).
 * Le mode 'arcade' de la boucle est le combat libre ; le parcours du mode Arcade
 * (7 combats, bonus, boss) est dans arcadeRun/ArcadeMode, qui réutilise cette arène.
 *
 * Le profil local (src/client/profile.ts) choisit le combattant du joueur 1
 * et son pseudo affiché dans l'écran VS et le HUD.
 *
 * Seam pour la future version RÉSEAU : même parcours d'écrans
 * (sélection -> arène -> fin de match), mais l'état du combat ne sera plus
 * local : il viendra du serveur via WebSocket (NetBattleState / NetBattleAttackEvent,
 * voir MinimalBattleScreen + server.ts). La sélection perso/stage et le parse
 * des commandes (commandParser) restent communs aux deux versions.
 */
export function LocalGame({
  profile,
  onExitToHome,
}: {
  profile: LocalProfile | null;
  onExitToHome: () => void;
}) {
  const [screen, setScreen] = useState<'select' | 'vs' | 'battle' | 'over' | 'arcade'>('select');
  const [matchId, setMatchId] = useState(0);
  const [p1Id, setP1Id] = useState<FighterId>(profile?.fighterId ?? 'linus');
  const [p2Id, setP2Id] = useState<FighterId>('ballmer');
  const [stageId, setStageId] = useState<StageId>('datacenter');
  const [mode, setMode] = useState<GameMode>('arcade');
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  useEffect(() => { saveGameSettings(settings); }, [settings]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [summary, setSummary] = useState<MatchSummaryData | null>(null);

  useEffect(() => {
    soundEngine.setMusicTrack('select');
  }, []);

  // Écran VS (dessin INSERT COIN) avant chaque match
  useEffect(() => {
    if (screen !== 'vs') return;
    const t = window.setTimeout(() => setScreen('battle'), 2600);
    return () => window.clearTimeout(t);
  }, [screen, matchId]);

  const startMatch = () => {
    soundEngine.menuSelect();
    setMatchId((n) => n + 1);
    setScreen('vs');
  };

  const replay = () => {
    soundEngine.menuSelect();
    setMatchId((n) => n + 1);
    setScreen('vs');
  };

  const header = (
    <div className="flex items-center justify-between px-4 py-2 bg-slate-950/80 border-b border-slate-800">
      <span className="font-['Press_Start_2P'] text-[10px] text-amber-400">
        KERNEL KOMBAT II — SOLO{profile ? ` — ${profile.pseudo}` : ''}
      </span>
      <button
        onClick={onExitToHome}
        className="font-['Press_Start_2P'] text-[9px] px-3 py-2 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700"
      >
        ACCUEIL
      </button>
    </div>
  );

  if (screen === 'arcade') {
    return (
      <ArcadeMode
        profile={profile}
        settings={settings}
        onSettingsChange={setSettings}
        onExit={() => setScreen('select')}
      />
    );
  }

  if (screen === 'vs') {
    const p1 = getFighterById(p1Id);
    const p2 = getFighterById(p2Id);
    return (
      <div
        className="min-h-screen bg-[#0b0e17] bg-cover bg-center relative flex flex-col items-center justify-center"
        style={{ backgroundImage: `url(${SCREEN_IMAGES.vs})` }}
      >
        <div className="absolute inset-0 bg-black/45 pointer-events-none" />
        <div className="relative flex items-center gap-8 md:gap-14">
          <div className="flex flex-col items-center gap-3">
            <div className="border-4 border-amber-400 bg-slate-950 p-1 shadow-[0_0_24px_rgba(251,191,36,0.35)]">
              <FighterPortrait fighterId={p1Id} size={128} />
            </div>
            <span className="font-['Press_Start_2P'] text-xs text-amber-300 drop-shadow">
              {profile?.pseudo ?? p1.name}
            </span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <img
              src={SCREEN_IMAGES.vsBanner}
              alt="VS"
              className="h-24 md:h-36 w-auto"
              style={{ imageRendering: 'pixelated' }}
            />
            <IconSprite sheet="vfx_eclair_vs" tag="vs" size={56} animated className="opacity-90" />
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="border-4 border-sky-400 bg-slate-950 p-1 shadow-[0_0_24px_rgba(56,189,248,0.35)]">
              <FighterPortrait fighterId={p2Id} size={128} />
            </div>
            <span className="font-['Press_Start_2P'] text-xs text-sky-300 drop-shadow">{p2.name}</span>
          </div>
        </div>
        <p className="relative mt-8 font-['Press_Start_2P'] text-[9px] text-slate-100 animate-pulse">
          PREPARE FOR BATTLE!
        </p>
      </div>
    );
  }

  if (screen === 'battle') {
    return (
      <>
        <BattleArena
          key={matchId}
          p1Id={p1Id}
          p2Id={p2Id}
          stageId={stageId}
          mode={mode}
          settings={settings}
          p1Name={profile?.pseudo}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitToSelect={() => setScreen('select')}
          onMatchEnd={(s) => {
            setSummary(s);
            setScreen('over');
          }}
        />
        <SettingsModal open={settingsOpen} settings={settings} onChange={setSettings} onClose={() => setSettingsOpen(false)} />
      </>
    );
  }

  if (screen === 'over' && summary) {
    const winnerName =
      summary.winner === 'p1'
        ? profile?.pseudo ?? getFighterById(summary.p1Id).name
        : summary.winner === 'p2'
          ? getFighterById(summary.p2Id).name
          : 'ÉGALITÉ';
    const overBg =
      summary.winner === 'p1' ? SCREEN_IMAGES.victoryCyber : SCREEN_IMAGES.defeatCyber;
    const overBanner =
      summary.winner === 'p1'
        ? SCREEN_IMAGES.bannerWin
        : summary.winner === 'p2'
          ? SCREEN_IMAGES.bannerLose
          : SCREEN_IMAGES.bannerDraw;
    return (
      <div
        className="min-h-screen bg-[#0b0e17] bg-cover bg-center text-slate-100 flex flex-col relative"
        style={{ backgroundImage: `url(${overBg})` }}
      >
        <div className="absolute inset-0 bg-black/60 pointer-events-none" />
        {header}
        <div className="relative flex-1 flex flex-col items-center justify-center gap-6">
          <img
            src={overBanner}
            alt={summary.winner === 'p1' ? 'YOU WIN' : summary.winner === 'p2' ? 'YOU LOSE' : 'DRAW'}
            className="w-72 md:w-96 max-w-full h-auto"
            style={{ imageRendering: 'pixelated' }}
          />
          <div className="flex items-center gap-4">
            <IconSprite
              sheet={summary.winner === 'p1' ? 'icons_arcade' : summary.winner === 'p2' ? 'icons_sociales' : 'icons_arcade'}
              tag={summary.winner === 'p1' ? 'trophee' : summary.winner === 'p2' ? 'bulle_croix' : 'piece_or'}
              size={56}
            />
            <h1 className="font-['Press_Start_2P'] text-xl md:text-3xl text-amber-400">MATCH TERMINÉ</h1>
          </div>
          <p className="font-['Press_Start_2P'] text-sm text-emerald-400">Vainqueur : {winnerName}</p>
          <div className="font-['Press_Start_2P'] text-[10px] text-slate-300 flex flex-col gap-2 text-center leading-relaxed">
            <span>Rounds — {getFighterById(summary.p1Id).name} {summary.p1Rounds} : {summary.p2Rounds} {getFighterById(summary.p2Id).name}</span>
            <span>Score : {summary.p1Score}</span>
            <span>Dégâts : {summary.p1Damage} — Commandes : {summary.p1Commands} — Meilleur coup : {summary.highestHit}</span>
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            <button onClick={replay} className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-amber-500/20 border border-amber-400/60 text-amber-300 hover:bg-amber-500/30">
              REVANCHE
            </button>
            <button onClick={onExitToHome} className="font-['Press_Start_2P'] text-[10px] px-4 py-3 bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700">
              ACCUEIL
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#0b0e17] bg-cover bg-center text-slate-100 flex flex-col relative"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.select})` }}
    >
      <div className="absolute inset-0 bg-[#0b0e17]/75 pointer-events-none" />
      <div className="relative flex flex-col flex-1">
        {header}
        <div className="flex-1 flex flex-col">
          <CharacterSelect
          p1Id={p1Id}
          p2Id={p2Id}
          stageId={stageId}
          mode={mode}
          settings={settings}
          onSelectP1={setP1Id}
          onSelectP2={setP2Id}
          onSelectStage={setStageId}
          onSelectMode={setMode}
          onUpdateSettings={setSettings}
          onOpenSettings={() => setSettingsOpen(true)}
          onStartMatch={startMatch}
          onOpenArcade={() => {
            soundEngine.unlock();
            soundEngine.menuSelect();
            setScreen('arcade');
          }}
          hasArcadeRun={loadArcadeRun() !== null}
        />
        </div>
      </div>
      <SettingsModal open={settingsOpen} settings={settings} onChange={setSettings} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
