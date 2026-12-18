// Musique par salle du monde (pistes MP3 17/12, BIBLIOTHEQUE-PROPRE-V2).
import type { MusicTrack } from '../../engine/soundEngine.ts';

export const ROOM_MUSIC: Record<string, MusicTrack> = {
  hall: 'boot',               // Hall d'accueil — Boot du jeu
  central_hall: 'cafe',       // Root Café — Cozy Cyber Café
  park: 'bugs',               // Parc des Daemons — Balade parmi les bugs
  linux_lab: 'pluie',          // Labo Linux — La pluie de commandes
  temple_linux: 'lounge',
  temple_windows: 'lounge',
  cathedrale_linux: 'pierre_neon',   // La pierre et le néon
  cathedrale_windows: 'pierre_neon',
  sanctuaire: 'fantome_bsod',        // Le Fantôme BSOD (boss final)
  arena: 'double_credit',             // Carrefour — Double crédit
  aventure: 'lounge',
  aventure_parc: 'bugs',
  aventure_temple: 'boss',
};

export function roomMusic(roomId: string): MusicTrack {
  return ROOM_MUSIC[roomId] ?? 'lounge';
}
