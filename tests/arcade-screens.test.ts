// Rendu des écrans du mode Arcade : textes, boutons et accessibilité.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ArcadeBonusIntro, ArcadeBonusResult, ArcadeContinue, ArcadeEnding, ArcadeGameOver, ArcadeResult, ArcadeVersus,
} from '../src/components/arcadeRun/ArcadeScreens';
import { ArcadeSetup } from '../src/components/arcadeRun/ArcadeSetup';
import { arcadeBattleOptions, arcadeSettings } from '../src/components/arcadeRun/battleSetup';
import { BattleArena } from '../src/components/BattleArena';
import { CharacterSelect } from '../src/components/CharacterSelect';
import { SettingsModal } from '../src/components/SettingsModal';
import { DEFAULT_SETTINGS, FIGHTERS } from '../src/data/fightersAndStages';
import { addRecord, emptyRecords } from '../src/shared/arcadeRun/records';
import { createArcadeRun, type ArcadeRun } from '../src/shared/arcadeRun/run';
import { createTally } from '../src/shared/arcadeRun/score';
import { t } from '../src/shared/content/i18n';
import type { FighterId } from '../src/types/game';

const noop = () => {};
const run = (fighterId: FighterId, patch: Partial<ArcadeRun> = {}): ArcadeRun => ({
  ...createArcadeRun({ fighterId, shell: 'linux', level: 'normal', now: 1, rand: () => 0 }), ...patch,
});
const won = { won: true, tally: { ...createTally(), damage: 294, secondsLeft: 60, fourStars: 2, syntaxErrors: 1 } };

/** Texte lu à l'écran : balises retirées, entités et espaces normalisés. */
const text = (element: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(element)
  .replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ');

afterEach(() => vi.unstubAllGlobals());

describe('écrans', () => {
  it('VS : numéro du combat, rival, répliques dans l’ordre et décor réellement utilisé', () => {
    const html = text(createElement(ArcadeVersus, { run: run('linus', { step: 5 }), playerName: 'Enzo', onStart: noop, onQuit: noop }));
    expect(html).toContain('COMBAT 6/7 — RIVAL');
    const quotes = ["C'est GNU/Linux.", "C'est Linux.", 'GNU/…', 'FIGHT.'].map((q) => html.indexOf(q));
    expect(quotes.every((at, i) => at > 0 && (i === 0 || at > quotes[i - 1]))).toBe(true);
    expect(html).toContain('REDMOND CATHEDRAL');
    expect(text(createElement(ArcadeVersus, { run: run('tux', { step: 2 }), playerName: 'Tux', onStart: noop, onQuit: noop }))).toContain("J'ai traceroute, merci.");
  });

  it('VS : boss nommé Linus « Kernel Panic » pour le camp Windows', () => {
    const html = text(createElement(ArcadeVersus, { run: run('bsod', { step: 6 }), playerName: 'BSOD', onStart: noop, onQuit: noop }));
    expect(html).toContain('COMBAT 7/7 — BOSS FINAL');
    expect(html).toContain('LINUS « KERNEL PANIC »');
  });

  it('résultat : une ligne par règle et un total juste', () => {
    const html = text(createElement(ArcadeResult, { run: run('linus', { phase: 'result', lastFight: won, score: 7940 }), playerName: 'Linus', onNext: noop }));
    expect(html).toContain('Dégâts infligés : 294 2 940');
    expect(html).toContain('Aucune erreur de syntaxe 0');
    expect(html).toContain('Total du combat 7 940');
    expect(html).toContain('COMBAT SUIVANT');
    expect(html).not.toContain('Boss battu');
    expect(text(createElement(ArcadeResult, { run: run('linus', { step: 2, phase: 'result', lastFight: won }), playerName: 'Linus', onNext: noop }))).toContain('NIVEAU BONUS');
    const boss = text(createElement(ArcadeResult, { run: run('linus', { step: 6, phase: 'result', lastFight: won }), playerName: 'Linus', onNext: noop }));
    expect(boss).toContain('Boss battu sans continuer 50 000');
    expect(boss).toContain('VOIR LA FIN');
  });

  it('Continue ? : minuteur nommé, départ à 10, crédits et avertissement', () => {
    const lost = { won: false, tally: createTally() };
    const props = { onAccept: noop, onDecline: noop };
    const raw = renderToStaticMarkup(createElement(ArcadeContinue, { run: run('linus', { phase: 'continue', lastFight: lost }), ...props }));
    expect(raw).toMatch(/role="timer" aria-label="Secondes restantes pour continuer"[^>]*>10</);
    expect(raw).toContain('CONTINUER (3 crédits)');
    expect(raw).toContain('remet le score à 0');
    expect(raw).not.toContain('animate-');
    expect(text(createElement(ArcadeContinue, { run: run('linus', { phase: 'continue', lastFight: lost, continuesUsed: 2 }), ...props }))).toContain('dernier crédit');
  });

  it('Game Over, bonus et record', () => {
    const over = text(createElement(ArcadeGameOver, { run: run('arch', { phase: 'game_over', step: 3, score: 4200 }), isBest: true, onRestart: noop, onExit: noop }));
    expect(over).toContain('Défaite au combat 4/7 contre BSOD.');
    expect(over).toContain('Meilleur score');
    expect(text(createElement(ArcadeBonusIntro, { run: run('clippy', { step: 2 }), onStart: noop, onQuit: noop }))).toContain('Rack Linux 42U');
    const bonus = text(createElement(ArcadeBonusResult, { run: run('linus', { step: 2, phase: 'bonus_result', bonusPct: 40 }), onNext: noop }));
    expect(bonus).toContain('40 % du rack détruit');
    expect(bonus).toContain('8 000 points');
  });

  it.each(FIGHTERS.map(({ id }) => id))('fin de %s', (id) => {
    const html = text(createElement(ArcadeEnding, { run: run(id, { step: 6, phase: 'ending', lastFight: won }), isBest: false, onDone: noop }));
    expect(html).toContain(t(`arcade.endings.${id}`));
    // Le camp Windows a ensuite la fin commune de Linus.
    expect(html).toContain(FIGHTERS.find((f) => f.id === id)!.faction === 'windows' ? 'SUITE' : 'TERMINER');
  });

  it('entrée : 12 persos, 4 packs, 3 difficultés, reprise et records', () => {
    const records = addRecord(emptyRecords(), run('tux', { phase: 'ending', step: 6, score: 90_000 }), 1);
    const props = {
      choice: { fighterId: 'linus' as const, shell: 'linux' as const, level: 'normal' as const },
      saved: run('tux', { step: 3, score: 1200 }), records,
      onChange: noop, onStart: noop, onResume: noop, onBack: noop,
    };
    const raw = renderToStaticMarkup(createElement(ArcadeSetup, props));
    expect(raw.match(/aria-pressed=/g)).toHaveLength(19);
    expect(raw.match(/aria-pressed="true"/g)).toHaveLength(3);
    const html = text(createElement(ArcadeSetup, props));
    expect(html).toContain('TUX · Normal · combat 4/7 · score 1 200');
    expect(html).toContain('Fins débloquées : 1/12');
    expect(html).toContain('90 000');
    expect(text(createElement(ArcadeSetup, { ...props, saved: null, records: emptyRecords() }))).toContain('Aucun score pour le moment.');
  });
});

describe('arène et menu', () => {
  const arena = (r: ArcadeRun, p2Id: FighterId) => {
    vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: noop } });
    const bonus = r.phase === 'bonus';
    return text(createElement(BattleArena, {
      p1Id: r.fighterId, p2Id, stageId: bonus ? 'windows_rack' : 'openspace', mode: bonus ? 'bonus_rack' : 'arcade',
      settings: arcadeSettings(DEFAULT_SETTINGS, r), arcade: arcadeBattleOptions(r),
      onOpenSettings: noop, onExitToSelect: noop, onMatchEnd: noop,
    }));
  };

  it('le HUD montre les PV du tableau, et FINAL BOSS seulement au combat 7', () => {
    expect(arena(run('linus', { step: 6, phase: 'fight' }), 'gates')).toMatch(/182\/182.*FINAL BOSS/);
    const rival = arena(run('ballmer', { step: 5, phase: 'fight' }), 'gates');
    expect(rival).toContain('161/161');
    expect(rival).not.toContain('FINAL BOSS');
  });

  it('le rack dure 30 s et prend l’habillage du camp d’en face', () => {
    const linux = arena(run('clippy', { step: 2, phase: 'bonus' }), 'tux');
    expect(linux).toContain('BONUS 30S');
    expect(linux).toContain('RACK LINUX 42U');
    expect(linux).not.toMatch(/windows/i);
    expect(arena(run('linus', { step: 2, phase: 'bonus' }), 'cortana')).toContain('RACK WINDOWS 42U');
  });

  it('le menu solo garde combat libre, versus et rack, et ajoute le mode Arcade', () => {
    const props = {
      p1Id: 'linus' as const, p2Id: 'ballmer' as const, stageId: 'datacenter' as const, mode: 'arcade' as const,
      settings: DEFAULT_SETTINGS, onSelectP1: noop, onSelectP2: noop, onSelectStage: noop, onSelectMode: noop,
      onUpdateSettings: noop, onOpenSettings: noop, onStartMatch: noop, onOpenArcade: noop, hasArcadeRun: false,
    };
    const html = text(createElement(CharacterSelect, props));
    for (const label of ['Mode Arcade', 'Combat libre vs IA', '2P Local Versus', 'Bonus : Rack Windows']) expect(html).toContain(label);
    expect(text(createElement(CharacterSelect, { ...props, hasArcadeRun: true }))).toContain('Mode Arcade · en cours');
  });

  it('les réglages cachent les règles du combat pendant une partie, pas en combat libre', () => {
    const props = { open: true, settings: DEFAULT_SETTINGS, onChange: noop, onClose: noop };
    expect(text(createElement(SettingsModal, props))).toContain('Vitesse du jeu');
    const locked = text(createElement(SettingsModal, { ...props, combatLockedNote: t('arcade.fight.settings_note') }));
    expect(locked).toContain('les règles du combat sont fixes');
    expect(locked).not.toContain('Vitesse du jeu');
    expect(locked).toContain('Musique');
  });
});
