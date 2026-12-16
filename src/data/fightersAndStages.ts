import { GameSettings, StageProfile } from '../types/game';

// Le roster (FIGHTERS, getFighterById, getDefaultAssistFor) vit dans src/shared/fighters.ts
// (code pur partagé client/serveur) ; il est réexporté ici pour compatibilité.
export { FIGHTERS, getFighterById, getDefaultAssistFor } from '../shared/fighters';

export const DEFAULT_SETTINGS: GameSettings = {
  shellPack: 'linux_turbo',
  p1Shell: 'linux',
  p2Shell: 'windows',
  gameSpeed: 1,
  maxChain: 2,
  roundTimeSec: 99,
  baseHp: 140,
  difficulty: 'sysadmin',
  musicEnabled: true,
  sfxEnabled: true,
  musicVolume: 0.45,
  sfxVolume: 0.75,
  musicVariant: 'alternate',
  crtScanlines: true,
  autoAssist: true,
};

export const STAGES: StageProfile[] = [
  {
    id: 'redmond_cathedral',
    name: 'REDMOND CATHEDRAL',
    subtitle: 'Stage Final — Mainframe Sacré',
    location: 'Cathédrale Serveur',
    description: 'Vitraux Tux, baies serveurs, bougies allumées, bancs gothiques et PC CRT en BSOD.',
    accentColor: '#a855f7',
  },
  {
    id: 'openspace',
    name: 'OPEN SPACE & BUREAUX IT',
    subtitle: 'Étage 4 — Plateau DevOps',
    location: 'La Défense IT',
    description: 'Baies vitrées, machine à café fumante, tableau VLAN et collègues qui acclament vos combos.',
    accentColor: '#38bdf8',
  },
  {
    id: 'datacenter',
    name: 'SALLE SERVEURS & NOC',
    subtitle: 'Datacenter Tier IV — Allée B',
    location: 'Cluster Production',
    description: 'Baies 19" clignotantes, chemins fibre optique et écrans géants Grafana / Zabbix.',
    accentColor: '#4ade80',
  },
  {
    id: 'windows_rack',
    name: 'BONUS : RACK WINDOWS 42U',
    subtitle: 'Stage Bonus — Clin d\'œil SF2',
    location: 'Quai de Livraison IT',
    description: 'Démolissez le rack Windows Server 42U en 45s : fissures, fumée, BSOD et explosion !',
    isBonus: true,
    accentColor: '#60a5fa',
  },
];

export function getStageById(id: string): StageProfile {
  return STAGES.find((s) => s.id === id) ?? STAGES[0];
}

