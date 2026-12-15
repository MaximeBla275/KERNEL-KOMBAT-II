import { StageId } from '../types/game';

/**
 * Écrans complets et fonds préparés depuis les dessins du dépôt
 * (tools/prepare_screen_assets.py à partir de public/assets/recup + aistudio).
 */
export const SCREEN_IMAGES = {
  title: '/assets/screens/title.jpg', // KERNEL KOMBAT II: THE OPEN SOURCE WAR (page d'entrée)
  vs: '/assets/screens/vs.jpg', // INSERT COIN — écran VS pré-match
  select: '/assets/screens/select.jpg', // SELECT YOUR FIGHTER 99 (fond sélection)
  victory: '/assets/screens/victory.jpg', // panneau YOU WIN!
  defeat: '/assets/screens/defeat.jpg', // panneau DÉFAITE!
  lobby: '/assets/screens/lobby.jpg', // PRE-MATCH RPG LOBBY (salon réseau)
} as const;

export const STAGE_IMAGES: Record<StageId, string> = {
  redmond_cathedral: '/assets/stages/redmond_cathedral.jpg',
  openspace: '/assets/stages/openspace.jpg',
  datacenter: '/assets/stages/datacenter.jpg',
  windows_rack: '/assets/stages/windows_rack.jpg',
};
