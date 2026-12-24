// KERNEL KOMBAT II — répliques de l'écran VS (docs/TEXTES.md § 5), code pur.
import type { FighterId } from '../../types/game.ts';

export interface VersusLine {
  speaker: FighterId;
  /** Clé de fr.json. */
  key: string;
}

/** Qui parle, réplique par réplique, dans rivalry.* de fr.json. */
const RIVALRIES: Record<string, readonly FighterId[]> = {
  linus_vs_gates: ['linus', 'gates'],
  stallman_vs_ballmer: ['stallman', 'ballmer'],
  tux_vs_clippy: ['clippy', 'tux'],
  debian_vs_bsod: ['bsod', 'debian'],
  redhat_vs_explorer: ['redhat', 'explorer'],
  cortana_vs_tux: ['cortana', 'tux'],
  linus_vs_stallman: ['stallman', 'linus', 'stallman', 'linus'],
  arch_vs_debian: ['arch', 'debian'],
  redhat_vs_tux: ['redhat', 'tux'],
  clippy_vs_cortana: ['clippy', 'cortana'],
  bsod_vs_explorer: ['explorer', 'bsod'],
  ballmer_vs_gates: ['ballmer', 'gates'],
};

/** Réplique du duel si elle existe, sinon celle d'Arch, sinon la phrase d'entrée de chacun. */
export function versusLines(player: FighterId, opponent: FighterId): VersusLine[] {
  for (const duel of [`${player}_vs_${opponent}`, `${opponent}_vs_${player}`]) {
    const speakers = RIVALRIES[duel];
    if (speakers) return speakers.map((speaker, i) => ({ speaker, key: `rivalry.${duel}.${i}` }));
  }
  if (player === 'arch' || opponent === 'arch') {
    const other = player === 'arch' ? opponent : player;
    return [
      { speaker: 'arch', key: 'rivalry.arch_vs_any.0' },
      { speaker: other, key: 'rivalry.arch_vs_any.1' },
    ];
  }
  return [player, opponent].map((speaker) => ({ speaker, key: `fighter.${speaker}.intro` }));
}
