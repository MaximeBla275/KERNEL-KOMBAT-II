import { ROUTE_MONSTERS, type RouteMonster } from './hunt';

export type HuntCreature = 'fantome-bsod' | 'golem-rouille';
export type MasterId = Exclude<RouteMonster, HuntCreature>;
type Requirement = Readonly<Record<HuntCreature, number>>;
type MasterSpec = { id: MasterId; room: string; place: string; grade: string; required: Requirement };
export const MASTERS: readonly MasterSpec[] = [
  { id: 'master-linux', room: 'temple_linux', place: 'Temple Linux', grade: 'Initié', required: { 'fantome-bsod': 2, 'golem-rouille': 0 } },
  { id: 'master-windows', room: 'temple_windows', place: 'Temple Windows', grade: 'Opérateur', required: { 'fantome-bsod': 0, 'golem-rouille': 3 } },
  { id: 'master-noyau', room: 'cathedrale_linux', place: 'Cathédrale du Noyau', grade: 'Architecte du Noyau', required: { 'fantome-bsod': 2, 'golem-rouille': 2 } },
  { id: 'master-systeme', room: 'cathedrale_windows', place: 'Cathédrale du Système', grade: 'Maître système', required: { 'fantome-bsod': 3, 'golem-rouille': 3 } },
  { id: 'master-ultime', room: 'sanctuaire', place: 'Sanctuaire du Scripteur Ultime', grade: 'Scripteur Ultime', required: { 'fantome-bsod': 4, 'golem-rouille': 4 } },
];
export const HUNT_CREATURES = ['fantome-bsod', 'golem-rouille'] as const;
export type GradeProgress = { completed: number; kills: Record<HuntCreature, number> };
export function masterFor(id: RouteMonster | string): MasterSpec | undefined {
  return MASTERS.find(m => m.id === id);
}
export function normalizeGrade(raw?: GradeProgress): GradeProgress {
  const count = (v: unknown, max: number) => typeof v === 'number' && Number.isSafeInteger(v) ? Math.min(max, Math.max(0, v)) : 0;
  const completed = count(raw?.completed, MASTERS.length);
  const target = MASTERS[completed];
  return { completed, kills: {
    'fantome-bsod': count(raw?.kills?.['fantome-bsod'], target?.required['fantome-bsod'] ?? 0),
    'golem-rouille': count(raw?.kills?.['golem-rouille'], target?.required['golem-rouille'] ?? 0),
  } };
}
export function masterBlock(progress: GradeProgress, id: MasterId): string | null {
  const index = MASTERS.findIndex(m => m.id === id);
  if (index < 0) return 'Maître inconnu.';
  if (index < progress.completed) return 'Grade déjà obtenu.';
  if (index > progress.completed) return 'Défie d’abord ' + MASTERS[progress.completed].place + '.';
  const need = MASTERS[index].required;
  const remaining = HUNT_CREATURES.filter(c => progress.kills[c] < need[c])
    .map(c => (need[c] - progress.kills[c]) + ' × ' + ROUTE_MONSTERS[c].name);
  return remaining.length ? 'Quête à terminer : ' + remaining.join(', ') + '.' : null;
}
// Récompenses appliquées uniquement après le K.O. constaté par le moteur serveur.
// Une quête commence au grade courant, les victoires précédentes ne se cumulent pas.
export function gradeAfterVictory(raw: GradeProgress | undefined, id: RouteMonster): GradeProgress | null {
  const progress = normalizeGrade(raw);
  const master = masterFor(id);
  if (master) return masterBlock(progress, master.id) === null
    ? normalizeGrade({ completed: progress.completed + 1, kills: { 'fantome-bsod': 0, 'golem-rouille': 0 } })
    : null;
  if (id === 'fantome-bsod' || id === 'golem-rouille') {
    progress.kills[id]++;
    return normalizeGrade(progress);
  }
  return null;
}
