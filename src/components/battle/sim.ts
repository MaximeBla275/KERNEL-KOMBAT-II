// État de simulation local (rendu 60 fps) pour l'arène de combat.
// La logique de combat (PV, super, surchauffe, rounds, chrono, K.O.) vient de
// src/shared/combat/rules.ts via useBattleLoop ; ce fichier ne contient que
// l'état d'affichage (poses, positions, VFX, rack bonus).
import type {
  AssistSpriteVfx,
  FighterCombatState,
  FighterId,
  FloatingTextVfx,
  ParticleVfx,
  ProjectileVfx,
} from '../../types/game';
import { getDefaultAssistFor, getFighterById } from '../../data/fightersAndStages';

function createInitialFighterState(
  fighterId: FighterId,
  side: 'p1' | 'p2',
  baseHp: number,
  roundsWon = 0,
  score = 0
): FighterCombatState {
  const profile = getFighterById(fighterId);
  // PV uniformes : le moteur rules.ts fait foi (plus de bonus de PV solo).
  const maxHp = baseHp;
  return {
    fighterId,
    assistId: getDefaultAssistFor(fighterId),
    hp: maxHp,
    maxHp,
    displayHp: maxHp,
    superMeter: 0,
    assistCooldownUntil: 0,
    chainCount: 0,
    overheatUntil: 0,
    overheatDuration: 2800,
    shieldCharges: 0,
    pose: 'idle',
    poseUntil: 0,
    x: side === 'p1' ? 124 : 356,
    baseX: side === 'p1' ? 124 : 356,
    facing: side === 'p1' ? 1 : -1,
    isTyping: false,
    typingCharge: 0,
    typingDomain: profile.affinity,
    comboHits: 0,
    comboResetAt: 0,
    lastCommands: [],
    lastCommandOs: null,
    roundsWon,
    score,
    totalDamageDealt: 0,
    commandsExecuted: 0,
    maxStarsLanded: 0,
  };
}


export type SimPhase = 'INTRO' | 'FIGHT' | 'ROUND_END' | 'MATCH_DONE';

export interface BattleSim {
  round: number;
  phase: SimPhase;
  phaseTimer: number;
  roundTimeLeft: number;
  rackStartTime: number;
  p1: FighterCombatState;
  p2: FighterCombatState;
  rackHp: number;
  rackMaxHp: number;
  rackHitFlash: number;
  rackShake: number;
  rackBsodTriggered: boolean;
  projectiles: ProjectileVfx[];
  particles: ParticleVfx[];
  floatingTexts: FloatingTextVfx[];
  assists: AssistSpriteVfx[];
  nextId: number;
  time: number;
  camX: number;
  hitstop: number;
  screenShake: number;
  superFlashTimer: number;
  superFlashOwner: 'p1' | 'p2' | null;
  superFlashLabel: string;
  crowdCheerTimer: number;
  bannerText: string | null;
  bannerSubtext: string | null;
  highestHit: number;
  totalP1Damage: number;
  totalP1Commands: number;
  p1HitFlashUntil: number;
  p2HitFlashUntil: number;
  p1HealFlashUntil: number;
  p2HealFlashUntil: number;
  cpuTargetCmd: string;
  cpuTypedLen: number;
  cpuNextCharAt: number;
  cpuCooldownUntil: number;
}

export function createSim(
  p1Id: FighterId,
  p2Id: FighterId,
  baseHp: number,
  roundTimeSec: number,
  isBonusRack: boolean
): BattleSim {
  return {
    round: 1,
    phase: 'INTRO',
    phaseTimer: 1.5,
    roundTimeLeft: isBonusRack ? 45 : roundTimeSec === 0 ? 9999 : roundTimeSec,
    rackStartTime: 0,
    p1: createInitialFighterState(p1Id, 'p1', baseHp),
    p2: createInitialFighterState(p2Id, 'p2', baseHp),
    rackHp: 240,
    rackMaxHp: 240,
    rackHitFlash: 0,
    rackShake: 0,
    rackBsodTriggered: false,
    projectiles: [],
    particles: [],
    floatingTexts: [],
    assists: [],
    nextId: 1,
    time: 0,
    camX: 0,
    hitstop: 0,
    screenShake: 0,
    superFlashTimer: 0,
    superFlashOwner: null,
    superFlashLabel: '',
    crowdCheerTimer: 0,
    bannerText: isBonusRack ? 'BONUS STAGE!' : 'ROUND 1',
    bannerSubtext: isBonusRack ? 'DETRUISEZ LE RACK WINDOWS EN 45S!' : 'PREPAREZ VOS TERMINAUX...',
    highestHit: 0,
    totalP1Damage: 0,
    totalP1Commands: 0,
    p1HitFlashUntil: 0,
    p2HitFlashUntil: 0,
    p1HealFlashUntil: 0,
    p2HealFlashUntil: 0,
    cpuTargetCmd: '',
    cpuTypedLen: 0,
    cpuNextCharAt: 0,
    cpuCooldownUntil: 0,
  };
}

export interface HudSnapshot {
  round: number;
  timer: number;
  p1: FighterCombatState;
  p2: FighterCombatState;
  rackHp: number;
  rackMaxHp: number;
  nowMs: number;
  p1HitFlash: boolean;
  p2HitFlash: boolean;
  p1HealFlash: boolean;
  p2HealFlash: boolean;
}
