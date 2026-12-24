// Écrans entre deux combats du mode Arcade (docs/ARCADE.md). Tous les textes viennent de fr.json.
import { useEffect, useRef, useState } from 'react';
import { getFighterById, getStageById } from '../../data/fightersAndStages';
import { SCREEN_IMAGES, STAGE_IMAGES } from '../../data/screens';
import { versusLines } from '../../shared/arcadeRun/dialogue';
import { FIGHT_COUNT, isKernelPanic, rackTheme, type ArcadeOpponent } from '../../shared/arcadeRun/route';
import {
  BONUS_SECONDS, continueSeconds, continuesLeft, currentOpponent, isContinueExpired, lastFightLines, type ArcadeRun,
} from '../../shared/arcadeRun/run';
import { rackPoints, totalPoints, type ScoreLine } from '../../shared/arcadeRun/score';
import { t } from '../../shared/content/i18n';
import type { FighterId } from '../../types/game';
import { FighterPortrait } from '../FighterPortrait';
import { ArcadePanel, formatPoints, RunStatus } from './ArcadePanel';

export function opponentName(opponent: ArcadeOpponent): string {
  return isKernelPanic(opponent) ? t('arcade.boss_name') : getFighterById(opponent.fighterId).name;
}

function fightVars(run: ArcadeRun) {
  return { n: run.step + 1, total: FIGHT_COUNT, adversaire: opponentName(currentOpponent(run)) };
}

function Status({ run }: { run: ArcadeRun }) {
  return <RunStatus score={run.score} credits={continuesLeft(run)} level={t(`arcade.level.${run.level}`)} />;
}

function Quote({ fighterId, name, text }: { fighterId: FighterId; name: string; text: string }) {
  return (
    <p className="flex items-center gap-3 text-left text-sm sm:text-base">
      <FighterPortrait fighterId={fighterId} size={40} />
      <span>
        <strong className="text-amber-200">{name}</strong> : « {text} »
      </span>
    </p>
  );
}

interface ScreenProps {
  run: ArcadeRun;
  playerName: string;
}

export function ArcadeVersus({ run, playerName, onStart, onQuit }: ScreenProps & { onStart: () => void; onQuit: () => void }) {
  const opponent = currentOpponent(run);
  const names: Partial<Record<FighterId, string>> = { [opponent.fighterId]: opponentName(opponent), [run.fighterId]: playerName };
  const sides = [
    { id: run.fighterId, name: playerName, border: 'border-amber-400', text: 'text-amber-300', flip: false },
    { id: opponent.fighterId, name: opponentName(opponent), border: 'border-sky-400', text: 'text-sky-300', flip: true },
  ];
  return (
    <ArcadePanel
      title={t(`arcade.vs.${opponent.role}`, fightVars(run))}
      background={SCREEN_IMAGES.vs}
      primary={{ label: t('arcade.vs.go'), onClick: onStart }}
      secondary={{ label: t('arcade.fight.quit'), onClick: onQuit }}
    >
      <div className="flex w-full items-center justify-center gap-3 sm:gap-10">
        {sides.map(({ id, name, border, text, flip }, i) => (
          <div key={id} className={`flex min-w-0 flex-1 flex-col items-center gap-3 ${i === 1 ? 'order-3' : 'order-1'}`}>
            <div className={`border-4 ${border} bg-slate-950 p-1`}>
              <FighterPortrait fighterId={id} size={96} flipX={flip} />
            </div>
            <span className={`max-w-full break-words font-arcade text-[10px] sm:text-xs leading-relaxed ${text}`}>{name}</span>
          </div>
        ))}
        <img src={SCREEN_IMAGES.vsBanner} alt="VS" className="order-2 h-16 sm:h-28 w-auto pixel-canvas" />
      </div>
      <div className="flex flex-col gap-3">
        {versusLines(run.fighterId, opponent.fighterId).map(({ speaker, key }) => (
          // Les accents graves marquent du code dans TEXTES.md : ils ne se lisent pas à l'écran.
          <Quote key={key} fighterId={speaker} name={names[speaker] ?? getFighterById(speaker).name} text={t(key).replaceAll('`', '')} />
        ))}
      </div>
      <p className="font-terminal text-xs text-slate-300">{t('arcade.vs.place', { lieu: getStageById(opponent.stageId).name })}</p>
      <Status run={run} />
    </ArcadePanel>
  );
}

function ScoreTable({ lines }: { lines: ScoreLine[] }) {
  return (
    <table className="w-full max-w-lg text-left font-terminal text-sm">
      <caption className="pb-2 text-slate-300">{t('arcade.result.detail')}</caption>
      <tbody>
        {lines.map(({ id, count, points }) => (
          <tr key={id} className={`border-t border-slate-700 ${points > 0 ? '' : 'text-slate-400'}`}>
            <th scope="row" className="py-1.5 pr-4 font-normal">{t(`arcade.score.${id}`, { n: count })}</th>
            <td className="py-1.5 text-right tabular-nums">{formatPoints(points)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-amber-400 font-bold text-amber-200">
          <th scope="row" className="py-2 pr-4">{t('arcade.result.fight_total')}</th>
          <td className="py-2 text-right tabular-nums">{formatPoints(totalPoints(lines))}</td>
        </tr>
      </tfoot>
    </table>
  );
}

export function ArcadeResult({ run, playerName, onNext }: ScreenProps & { onNext: () => void }) {
  const opponent = currentOpponent(run);
  const next = run.step === FIGHT_COUNT - 1 ? 'to_ending' : run.step === 2 ? 'to_bonus' : 'next';
  return (
    <ArcadePanel
      title={t('arcade.result.title')}
      background={SCREEN_IMAGES.victoryCyber}
      primary={{ label: t(`arcade.result.${next}`), onClick: onNext }}
    >
      <p>{t('arcade.result.subtitle', fightVars(run))}</p>
      <div className="flex flex-col gap-3">
        <Quote fighterId={run.fighterId} name={playerName} text={t(`fighter.${run.fighterId}.victory_${run.victoryLine}`)} />
        <Quote fighterId={opponent.fighterId} name={opponentName(opponent)} text={t(`fighter.${opponent.fighterId}.defeat`)} />
      </div>
      <ScoreTable lines={lastFightLines(run)} />
      <Status run={run} />
    </ArcadePanel>
  );
}

export function ArcadeContinue({ run, onAccept, onDecline }: {
  run: ArcadeRun; onAccept: () => void; onDecline: () => void;
}) {
  const opponent = currentOpponent(run);
  const [elapsed, setElapsed] = useState(0);
  const declineRef = useRef(onDecline);
  declineRef.current = onDecline;

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const next = Date.now() - startedAt;
      setElapsed(next);
      if (isContinueExpired(next)) {
        window.clearInterval(timer);
        declineRef.current();
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, []);

  const credits = continuesLeft(run);
  return (
    <ArcadePanel
      title={t('arcade.continue.title')}
      background={SCREEN_IMAGES.defeatCyber}
      primary={{
        label: credits > 1 ? t('arcade.continue.accept', { n: credits }) : t('arcade.continue.accept_last'),
        onClick: onAccept,
      }}
      secondary={{ label: t('arcade.continue.decline'), onClick: onDecline }}
    >
      <div role="timer" aria-label={t('arcade.continue.timer')} className="font-arcade text-5xl sm:text-7xl text-red-400 tabular-nums">
        {continueSeconds(elapsed)}
      </div>
      <p>{t('arcade.continue.lost', fightVars(run))}</p>
      <Quote
        fighterId={opponent.fighterId}
        name={opponentName(opponent)}
        text={t(`fighter.${opponent.fighterId}.victory_${run.victoryLine}`)}
      />
      <p className="text-sm text-slate-200">{t('arcade.continue.warning')}</p>
      <Status run={run} />
    </ArcadePanel>
  );
}

export function ArcadeGameOver({ run, isBest, onRestart, onExit }: {
  run: ArcadeRun; isBest: boolean; onRestart: () => void; onExit: () => void;
}) {
  return (
    <ArcadePanel
      title={t('arcade.game_over.title')}
      background={SCREEN_IMAGES.defeatCyber}
      primary={{ label: t('arcade.game_over.again'), onClick: onRestart }}
      secondary={{ label: t('arcade.back'), onClick: onExit }}
    >
      <Quote fighterId={run.fighterId} name={getFighterById(run.fighterId).name} text={t(`fighter.${run.fighterId}.defeat`)} />
      <p>{t('arcade.game_over.reached', fightVars(run))}</p>
      <p className="font-arcade text-sm text-amber-300">{t('arcade.game_over.score', { score: formatPoints(run.score) })}</p>
      {isBest && <p className="font-bold text-emerald-300">{t('arcade.game_over.best')}</p>}
    </ArcadePanel>
  );
}

export function ArcadeBonusIntro({ run, onStart, onQuit }: { run: ArcadeRun; onStart: () => void; onQuit: () => void }) {
  return (
    <ArcadePanel
      title={t('arcade.bonus.title')}
      background={STAGE_IMAGES.windows_rack}
      primary={{ label: t('arcade.bonus.go'), onClick: onStart }}
      secondary={{ label: t('arcade.fight.quit'), onClick: onQuit }}
    >
      <p className="font-arcade text-xs text-sky-300">{t(`arcade.bonus.target_${rackTheme(run.fighterId)}`)}</p>
      <p>{t('arcade.bonus.rules', { n: BONUS_SECONDS })}</p>
      <p>{t('arcade.bonus.rules_stars')}</p>
      <Status run={run} />
    </ArcadePanel>
  );
}

export function ArcadeBonusResult({ run, onNext }: { run: ArcadeRun; onNext: () => void }) {
  const pct = run.bonusPct ?? 0;
  return (
    <ArcadePanel
      title={pct === 100 ? t('arcade.bonus.down') : t('arcade.bonus.title')}
      background={STAGE_IMAGES.windows_rack}
      primary={{ label: t('arcade.bonus.next'), onClick: onNext }}
    >
      <p className="font-arcade text-sm text-sky-300">{t('arcade.bonus.result', { n: pct })}</p>
      <p>{t('arcade.bonus.points', { points: formatPoints(rackPoints(pct)) })}</p>
      <Status run={run} />
    </ArcadePanel>
  );
}

/** Fin du perso, puis la fin commune de Linus « Kernel Panic » pour le camp Windows. */
export function ArcadeEnding({ run, isBest, onDone }: { run: ArcadeRun; isBest: boolean; onDone: () => void }) {
  const [showBoss, setShowBoss] = useState(false);
  const hasBossEnding = isKernelPanic(currentOpponent(run));
  const hero = showBoss ? 'linus' : run.fighterId;
  return (
    <ArcadePanel
      key={hero}
      title={showBoss ? t('arcade.boss_name') : t('arcade.ending.title', { perso: getFighterById(run.fighterId).name })}
      background={STAGE_IMAGES[currentOpponent(run).stageId]}
      primary={hasBossEnding && !showBoss
        ? { label: t('arcade.ending.next'), onClick: () => setShowBoss(true) }
        : { label: t('arcade.ending.done'), onClick: onDone }}
    >
      <div className="border-4 border-amber-400 bg-slate-950 p-1">
        <FighterPortrait fighterId={hero} size={144} />
      </div>
      <p className="max-w-xl text-base sm:text-lg leading-relaxed">
        {t(`arcade.endings.${showBoss ? 'kernel_panic' : run.fighterId}`)}
      </p>
      <p className="font-arcade text-xs text-amber-300">{t('arcade.ending.score', { score: formatPoints(run.score) })}</p>
      {isBest && <p className="font-bold text-emerald-300">{t('arcade.game_over.best')}</p>}
    </ArcadePanel>
  );
}
