import { StageId } from '../types/game';

/**
 * Écrans complets et fonds préparés depuis les dessins du dépôt
 * (tools/prepare_screen_assets.py à partir de assets-src/recup + assets-src/aistudio).
 */
export const SCREEN_IMAGES = {
  title: '/assets/screens/title.jpg', // KERNEL KOMBAT II: THE OPEN SOURCE WAR (page d'entrée)
  vs: '/assets/screens/vs.jpg', // INSERT COIN — écran VS pré-match
  select: '/assets/screens/select.jpg', // SELECT YOUR FIGHTER 99 (fond sélection)
  victory: '/assets/screens/victory.jpg', // panneau YOU WIN!
  defeat: '/assets/screens/defeat.jpg', // panneau DÉFAITE!
  lobby: '/assets/screens/lobby.jpg', // PRE-MATCH RPG LOBBY (salon réseau)
  // --- nouveaux visuels 2026-12-15 (préparés par tools/prepare_visuels_2026-12-15.py) ---
  logo: '/assets/screens/logo.png', // logo rétro KERNEL KOMBAT II (fond transparent)
  vsBanner: '/assets/screens/vs_banner.png', // bannière VS extraite de la planche éclairs
  bannerWin: '/assets/screens/banner_win.png', // annonce YOU WIN (fond transparent)
  bannerLose: '/assets/screens/banner_lose.png', // annonce YOU LOSE
  bannerDraw: '/assets/screens/banner_draw.png', // annonce DRAW
  victoryCyber: '/assets/screens/victory_cyber.jpg', // écran de victoire cyber (fond plein)
  logoRetro: '/assets/screens/logo_retro.png', // logo KERNEL KOMBAT II THE OPEN WAR (lot 16/12, fond transparent)
  defeatCyber: '/assets/screens/defeat_cyber.jpg', // écran de défaite cyber (fond plein)
} as const;

export const STAGE_IMAGES: Record<StageId, string> = {
  redmond_cathedral: '/assets/stages/redmond_cathedral.jpg',
  openspace: '/assets/stages/openspace.jpg',
  datacenter: '/assets/stages/datacenter.jpg',
  windows_rack: '/assets/stages/windows_rack.jpg',
};
