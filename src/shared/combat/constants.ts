// KERNEL KOMBAT II — constantes du combat (une seule source de vérité).
// Le temps (now, en ms) est toujours passé en paramètre : jamais d'horloge ici.

export const BATTLE = {
  BASE_HP: 140,
  ROUND_TIME_SEC: 99,
  ROUNDS_TO_WIN: 2,
  MAX_ROUNDS: 3, // au-delà sans 2 rounds gagnés : match nul
  OVERHEAT_CHAIN: 2, // commandes d'affilée avant surchauffe
  OVERHEAT_MS: 2800,
  OVERHEAT_MS_ARCH: 2100, // Arch refroidit plus vite
  SHIELD_MAX: 3,
  SHIELD_PER_MONITORING: 2,
  SHIELD_REDUCTION: 0.3, // -30 % par charge
  SUPER_PER_CMD: 14,
  SUPER_PER_STAR: 5,
  SUPER_THRESHOLD: 100,
  SUPER_MIN_STARS: 3,
  SUPER_SCALE: 1.25,
  JAB_DMG: 2,
  JAB_DMG_BALLMER: 3, // Ballmer tape plus fort pendant la frappe
  JAB_MIN_HP: 1, // un jab ne met jamais K.O.
  ROUND_END_MS: 2200,
  MAX_PROMPT_LEN: 160, // battle:exec
  MAX_TYPING_LEN: 120, // battle:type
} as const;

export type BattlePhase = 'COUNTDOWN' | 'FIGHT' | 'ROUND_END' | 'MATCH_OVER';
export type Side = 'p1' | 'p2';
export type Winner = Side | 'draw';
