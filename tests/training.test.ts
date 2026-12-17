import { expect, it } from 'vitest';
import { TRAINING_CARDS, TRAINING_LEVELS, matchesTrainingAnswer } from '../src/data/training';
import { normalizeTrainingSystems, TRAINING_SYSTEMS } from '../src/shared/trainingAffinities';

it('propose chaque système dans les deux parcours et aux quatre niveaux', () => {
  const ids = TRAINING_CARDS.map(card => card.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const { id } of TRAINING_SYSTEMS) {
    for (const mode of ['tssr', 'defense']) {
      const cards = TRAINING_CARDS.filter(card => card.system === id && card.mode === mode);
      expect(new Set(cards.map(card => card.level))).toEqual(new Set(TRAINING_LEVELS));
      expect(cards.every(card => matchesTrainingAnswer(card, card.command))).toBe(true);
    }
  }
});

it('compare la saisie comme du texte sans accepter les suffixes ni les options manquantes', () => {
  const mac = TRAINING_CARDS.find(card => card.id === 'macos-version')!;
  expect(matchesTrainingAnswer(mac, ' sw_vers  -productVersion ')).toBe(true);
  expect(matchesTrainingAnswer(mac, 'sw_vers')).toBe(false);
  expect(matchesTrainingAnswer(mac, 'sw_vers -productVersion; pwd')).toBe(false);
  expect(matchesTrainingAnswer(mac, 'SW_VERS -productVersion')).toBe(false);
  const win = TRAINING_CARDS.find(card => card.id === 'windows-location')!;
  expect(matchesTrainingAnswer(win, 'get-location')).toBe(true);
});

it('normalise les affinités des anciens profils et élimine les doublons', () => {
  expect(normalizeTrainingSystems(undefined)).toEqual([]);
  expect(normalizeTrainingSystems('macos')).toEqual([]);
  expect(normalizeTrainingSystems(['omarchy', 'macos', 'macos', 'inconnu'])).toEqual(['macos', 'omarchy']);
});
