// Textes du rack bonus dans le HUD : ceux du bonus libre, ou l'habillage du mode Arcade.
import { t } from '../../shared/content/i18n';
import type { RackTheme } from './arcadeOptions';

export interface RackLabels {
  timer: string;
  name: string;
  terminal: string;
  host: string;
  prompt: string;
  stateOk: string;
  stateBroken: string;
  logOk: string;
  logBroken: string;
  logDown: string;
}

export const FREE_RACK_LABELS: RackLabels = {
  timer: 'BONUS 45S',
  name: 'RACK WINDOWS 42U',
  terminal: 'WIN-SRV 42U · RACK BONUS',
  host: 'WIN42U',
  prompt: 'C:\\WIN42U>',
  stateOk: 'ETAT: WINDOWS SERVER 2025',
  stateBroken: 'ETAT: BSOD CRITIQUE!',
  logOk: 'Windows Update: Configuration en cours (99%)...',
  logBroken: 'STOP CODE: CRITICAL_PROCESS_DIED (0x000000EF)',
  logDown: '*** SYSTEM HALTED — HARDWARE DESTROYED ***',
};

export function arcadeRackLabels(theme: RackTheme, seconds: number): RackLabels {
  const timer = t('arcade.bonus.timer', { n: seconds });
  if (theme === 'windows') return { ...FREE_RACK_LABELS, timer };
  return {
    timer,
    name: t('arcade.rack_linux.name'),
    terminal: t('arcade.rack_linux.terminal'),
    host: t('arcade.rack_linux.host'),
    prompt: t('arcade.rack_linux.prompt'),
    stateOk: t('arcade.rack_linux.state_ok'),
    stateBroken: t('arcade.rack_linux.state_broken'),
    logOk: t('arcade.rack_linux.log_ok'),
    logBroken: t('arcade.rack_linux.log_broken'),
    logDown: t('arcade.rack_linux.log_down'),
  };
}
