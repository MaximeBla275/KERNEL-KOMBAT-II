// Entrée du mode Arcade : perso, pack, difficulté, reprise de la partie et records locaux.
import { useEffect, useRef, type ReactNode } from 'react';
import { FIGHTERS, getFighterById } from '../../data/fightersAndStages';
import { SCREEN_IMAGES } from '../../data/screens';
import { ARCADE_LEVELS, type ArcadeLevel } from '../../shared/arcadeRun/difficulty';
import type { ArcadeRecords } from '../../shared/arcadeRun/records';
import { FIGHT_COUNT } from '../../shared/arcadeRun/route';
import type { ArcadeRun } from '../../shared/arcadeRun/run';
import { SHELL_PACK_META } from '../../shared/combat/commands/multiOsCommands';
import { t } from '../../shared/content/i18n';
import type { FighterId, ShellPack } from '../../types/game';
import { FighterPortrait } from '../FighterPortrait';
import { formatPoints, PRIMARY_BUTTON, SECONDARY_BUTTON } from './ArcadePanel';

const PACKS: ShellPack[] = ['linux', 'linux_turbo', 'windows', 'windows_turbo'];

export interface ArcadeChoice {
  fighterId: FighterId;
  shell: ShellPack;
  level: ArcadeLevel;
}

interface ArcadeSetupProps {
  choice: ArcadeChoice;
  saved: ArcadeRun | null;
  records: ArcadeRecords;
  onChange: (choice: ArcadeChoice) => void;
  onStart: () => void;
  onResume: () => void;
  onBack: () => void;
}

function Choices<T extends string>({ label, options, value, onSelect, render, grid }: {
  label: string; options: readonly T[]; value: T; onSelect: (value: T) => void; render: (option: T) => ReactNode; grid: string;
}) {
  return (
    <section aria-label={label} className="space-y-3">
      <h2 className="font-arcade text-[11px] text-slate-200">{label}</h2>
      <div className={`grid gap-2 ${grid}`}>
        {options.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={option === value}
            onClick={() => onSelect(option)}
            className={`min-h-11 border-2 p-2 text-xs font-semibold flex flex-col items-center justify-center gap-1 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-white ${
              option === value ? 'border-amber-400 bg-amber-400/15 text-amber-200' : 'border-slate-700 bg-[#0b0f1b] text-slate-200 hover:border-slate-400'
            }`}
          >
            {render(option)}
          </button>
        ))}
      </div>
    </section>
  );
}

function Records({ records }: { records: ArcadeRecords }) {
  const columns = ['rank', 'fighter', 'level', 'fights', 'continues', 'score'] as const;
  return (
    <section aria-label={t('arcade.records.title')} className="space-y-3">
      <h2 className="font-arcade text-[11px] text-slate-200">{t('arcade.records.title')}</h2>
      <p className="text-sm text-slate-300">
        {t('arcade.records.endings', { n: records.cleared.length, total: FIGHTERS.length })}
      </p>
      {records.top.length === 0 ? (
        <p className="text-sm text-slate-300">{t('arcade.records.empty')}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-terminal text-xs">
            <thead>
              <tr>{columns.map((column) => <th key={column} scope="col" className="py-1 pr-4 text-slate-300">{t(`arcade.records.${column}`)}</th>)}</tr>
            </thead>
            <tbody>
              {records.top.map((record, i) => (
                <tr key={record.id} className="border-t border-slate-800">
                  <td className="py-1 pr-4">{i + 1}</td>
                  <td className="py-1 pr-4">{getFighterById(record.fighterId).name}</td>
                  <td className="py-1 pr-4">{t(`arcade.level.${record.level}`)}</td>
                  <td className="py-1 pr-4">{record.fightsWon}/{FIGHT_COUNT}</td>
                  <td className="py-1 pr-4">{record.continuesUsed}</td>
                  <td className="py-1 pr-4 font-bold text-amber-200">{formatPoints(record.score)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function savedLine(run: ArcadeRun): string {
  return t(run.phase === 'ending' ? 'arcade.setup.saved_ending' : 'arcade.setup.saved_line', {
    perso: getFighterById(run.fighterId).name,
    niveau: t(`arcade.level.${run.level}`),
    n: run.step + 1,
    total: FIGHT_COUNT,
    score: formatPoints(run.score),
  });
}

export function ArcadeSetup({ choice, saved, records, onChange, onStart, onResume, onBack }: ArcadeSetupProps) {
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => { titleRef.current?.focus(); }, []);

  return (
    <main
      className="min-h-screen bg-[#0b0e17] bg-cover bg-center text-slate-100 relative p-4"
      style={{ backgroundImage: `url(${SCREEN_IMAGES.select})` }}
    >
      <div className="absolute inset-0 bg-[#0b0e17]/85 pointer-events-none" />
      <div className="relative mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 ref={titleRef} tabIndex={-1} className="font-arcade text-lg sm:text-2xl text-amber-400 focus:outline-none">{t('arcade.title')}</h1>
          <button type="button" onClick={onBack} className={SECONDARY_BUTTON}>{t('arcade.back')}</button>
        </div>
        <div className="text-sm text-slate-200 space-y-1">
          <p>{t('arcade.setup.intro')}</p>
          <p>{t('arcade.setup.rules')}</p>
        </div>

        {saved && (
          <section aria-label={t('arcade.setup.saved_title')} className="border-2 border-emerald-400 bg-[#0d1220] p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-arcade text-[11px] text-emerald-300">{t('arcade.setup.saved_title')}</h2>
              <p className="text-sm">{savedLine(saved)}</p>
              <p className="text-xs text-slate-300">{t('arcade.setup.erase_note')}</p>
            </div>
            <button type="button" onClick={onResume} className={PRIMARY_BUTTON}>{t('arcade.setup.resume')}</button>
          </section>
        )}

        <Choices
          label={t('arcade.setup.fighter')}
          options={FIGHTERS.map(({ id }) => id)}
          value={choice.fighterId}
          onSelect={(fighterId) => onChange({ ...choice, fighterId })}
          grid="grid-cols-3 sm:grid-cols-4 md:grid-cols-6"
          render={(id) => (
            <>
              <FighterPortrait fighterId={id} size={64} />
              <span>{getFighterById(id).name}</span>
              {records.cleared.includes(id) && <span className="text-emerald-300">{t('arcade.setup.cleared')}</span>}
            </>
          )}
        />
        <Choices
          label={t('arcade.setup.shell')}
          options={PACKS}
          value={choice.shell}
          onSelect={(shell) => onChange({ ...choice, shell })}
          grid="grid-cols-2 sm:grid-cols-4"
          render={(pack) => SHELL_PACK_META[pack].shortLabel}
        />
        <Choices
          label={t('arcade.level.label')}
          options={ARCADE_LEVELS}
          value={choice.level}
          onSelect={(level) => onChange({ ...choice, level })}
          grid="grid-cols-3"
          render={(level) => t(`arcade.level.${level}`)}
        />
        <div className="flex justify-center">
          <button type="button" onClick={onStart} className={PRIMARY_BUTTON}>{t('arcade.setup.start')}</button>
        </div>
        <Records records={records} />
      </div>
    </main>
  );
}
