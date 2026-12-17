/** Préférences d'apprentissage, indépendantes du combattant et du pack de duel. */
export const TRAINING_SYSTEMS = [
  { id: 'linux', label: 'Linux' },
  { id: 'windows', label: 'Windows' },
  { id: 'macos', label: 'macOS' },
  { id: 'omarchy', label: 'Omarchy' },
  { id: 'cisco', label: 'Cisco IOS' },
] as const;

export type TrainingSystem = typeof TRAINING_SYSTEMS[number]['id'];

export function isTrainingSystem(value: unknown): value is TrainingSystem {
  return TRAINING_SYSTEMS.some(({ id }) => id === value);
}

export function normalizeTrainingSystems(value: unknown): TrainingSystem[] {
  return Array.isArray(value) ? TRAINING_SYSTEMS.map(({ id }) => id).filter(id => value.includes(id)) : [];
}
