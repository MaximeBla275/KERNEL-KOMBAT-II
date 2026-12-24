// Parcours du mode Arcade : relie l'état pur (src/shared/arcadeRun/) aux écrans, à l'arène et à la sauvegarde.
import { useEffect, useMemo, useRef, useState } from 'react';
import { clearArcadeRun, loadArcadeRecords, loadArcadeRun, recordArcadeRun, saveArcadeRun } from '../../client/arcadeStorage';
import type { LocalProfile } from '../../client/profile';
import { getFighterById } from '../../data/fightersAndStages';
import { soundEngine } from '../../engine/soundEngine';
import { isKernelPanic } from '../../shared/arcadeRun/route';
import {
  acceptContinue, advanceRun, createArcadeRun, currentOpponent, declineContinue, finishBonus, finishFight,
  startBonus, startFight, type ArcadeRun,
} from '../../shared/arcadeRun/run';
import { t } from '../../shared/content/i18n';
import type { GameSettings } from '../../types/game';
import { BattleArena, type MatchSummaryData } from '../BattleArena';
import { SettingsModal } from '../SettingsModal';
import {
  ArcadeBonusIntro, ArcadeBonusResult, ArcadeContinue, ArcadeEnding, ArcadeGameOver, ArcadeResult, ArcadeVersus,
} from './ArcadeScreens';
import { ArcadeSetup, type ArcadeChoice } from './ArcadeSetup';
import { arcadeBattleOptions, arcadeSettings } from './battleSetup';

interface ArcadeModeProps {
  profile: LocalProfile | null;
  settings: GameSettings;
  onSettingsChange: (settings: GameSettings) => void;
  onExit: () => void;
}

export function ArcadeMode({ profile, settings, onSettingsChange, onExit }: ArcadeModeProps) {
  const [run, setRun] = useState<ArcadeRun | null>(null);
  const [saved, setSaved] = useState(() => loadArcadeRun());
  const [records, setRecords] = useState(() => loadArcadeRecords());
  const [choice, setChoice] = useState<ArcadeChoice>({
    fighterId: profile?.fighterId ?? 'linus',
    shell: settings.p1Shell,
    level: 'normal',
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const runRef = useRef(run);
  /** Change à chaque combat lancé ou quitté : une fin de combat en retard est ignorée. */
  const [battleId, setBattleId] = useState(0);
  const battleIdRef = useRef(battleId);

  const inBattle = run?.phase === 'fight' || run?.phase === 'bonus';
  useEffect(() => {
    if (!inBattle) soundEngine.setMusicTrack('select');
  }, [inBattle]);

  const show = (next: ArcadeRun | null) => {
    runRef.current = next;
    setRun(next);
  };

  /** Applique une transition et l'enregistre. Une partie finie entre dans les records une seule fois. */
  const commit = (transition: (run: ArcadeRun) => ArcadeRun) => {
    const current = runRef.current;
    if (!current) return;
    const next = transition(current);
    if (next === current) return;
    if (next.phase === 'game_over' || next.phase === 'ending') setRecords(recordArcadeRun(next, Date.now()));
    if (next.phase === 'game_over') clearArcadeRun();
    else saveArcadeRun(next);
    show(next);
  };

  const press = (transition: (run: ArcadeRun) => ArcadeRun) => () => {
    soundEngine.menuSelect();
    commit(transition);
  };

  const newBattle = () => {
    battleIdRef.current += 1;
    setBattleId(battleIdRef.current);
    setSettingsOpen(false);
  };

  const enterBattle = (transition: (run: ArcadeRun) => ArcadeRun) => () => {
    newBattle();
    press(transition)();
  };

  const start = () => {
    soundEngine.unlock();
    soundEngine.menuSelect();
    const next = createArcadeRun({ ...choice, now: Date.now(), rand: Math.random });
    saveArcadeRun(next);
    show(next);
  };

  const resume = () => {
    if (!saved) return;
    soundEngine.unlock();
    soundEngine.menuSelect();
    setChoice({ fighterId: saved.fighterId, shell: saved.shell, level: saved.level });
    show(saved);
  };

  /** La partie reste enregistrée : le combat interrompu se rejouera depuis son début. */
  const leave = () => {
    newBattle();
    show(null);
    setSaved(loadArcadeRun());
  };

  // Préparées une fois par combat : la boucle attend des options stables, même si le son est réglé entre-temps.
  const battleOptions = useMemo(() => (inBattle && run ? arcadeBattleOptions(run) : null), [inBattle, run]);
  const battleSettings = useMemo(() => (run ? arcadeSettings(settings, run) : settings), [run, settings]);

  if (!run) {
    return (
      <ArcadeSetup
        choice={choice}
        saved={saved}
        records={records}
        onChange={(next) => { soundEngine.menuMove(); setChoice(next); }}
        onStart={start}
        onResume={resume}
        onBack={onExit}
      />
    );
  }

  const playerName = profile?.pseudo ?? getFighterById(run.fighterId).name;
  const isBest = records.top[0]?.id === run.id;

  if (battleOptions) {
    const opponent = currentOpponent(run);
    const onMatchEnd = ({ winner, arcade }: MatchSummaryData) => {
      if (battleIdRef.current !== battleId || !arcade) return;
      commit((current) => current.phase === 'bonus'
        ? finishBonus(current, arcade.rackPct)
        : finishFight(current, winner === 'p1', arcade.tally, Math.random));
    };
    return (
      <>
        <BattleArena
          key={battleId}
          p1Id={run.fighterId}
          p2Id={opponent.fighterId}
          stageId={run.phase === 'bonus' ? 'windows_rack' : opponent.stageId}
          mode={run.phase === 'bonus' ? 'bonus_rack' : 'arcade'}
          settings={battleSettings}
          p1Name={profile?.pseudo}
          p2Name={isKernelPanic(opponent) ? t('arcade.boss_name') : undefined}
          arcade={battleOptions}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitToSelect={leave}
          onMatchEnd={onMatchEnd}
        />
        <SettingsModal
          open={settingsOpen}
          settings={settings}
          onChange={onSettingsChange}
          onClose={() => setSettingsOpen(false)}
          combatLockedNote={t('arcade.fight.settings_note')}
        />
      </>
    );
  }

  // La clé redonne le focus au titre à chaque changement d'écran.
  const key = `${run.phase}-${run.step}-${run.continuesUsed}`;
  switch (run.phase) {
    case 'result':
      return <ArcadeResult key={key} run={run} playerName={playerName} onNext={press(advanceRun)} />;
    case 'continue':
      return <ArcadeContinue key={key} run={run} onAccept={press(acceptContinue)} onDecline={() => commit(declineContinue)} />;
    case 'game_over':
      return <ArcadeGameOver key={key} run={run} isBest={isBest} onRestart={start} onExit={leave} />;
    case 'bonus_intro':
      return <ArcadeBonusIntro key={key} run={run} onStart={enterBattle(startBonus)} onQuit={leave} />;
    case 'bonus_result':
      return <ArcadeBonusResult key={key} run={run} onNext={press(advanceRun)} />;
    case 'ending':
      return <ArcadeEnding key={key} run={run} isBest={isBest} onDone={() => { clearArcadeRun(); leave(); }} />;
    default:
      return <ArcadeVersus key={key} run={run} playerName={playerName} onStart={enterBattle(startFight)} onQuit={leave} />;
  }
}
