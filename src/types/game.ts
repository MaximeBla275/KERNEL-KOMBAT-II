export type CommandDomain = 'network' | 'system' | 'text' | 'monitoring';

export type ShellPack = 'linux' | 'linux_turbo' | 'windows' | 'windows_turbo';

export type CommandOS = 'linux' | 'windows' | 'cisco';

export type FighterId =
  | 'linus'
  | 'tux'
  | 'stallman'
  | 'redhat'
  | 'arch'
  | 'debian'
  | 'ballmer'
  | 'clippy'
  | 'bsod'
  | 'explorer'
  | 'cortana'
  | 'gates';

export type StageId = 'redmond_cathedral' | 'openspace' | 'datacenter' | 'windows_rack';

export type GameMode = 'arcade' | 'versus' | 'bonus_rack';

export type DifficultyLevel = 'intern' | 'sysadmin' | 'guru';

export type GameScreen = 'TITLE_MENU' | 'CHAR_SELECT' | 'VS_SCREEN' | 'PLAYING' | 'MATCH_OVER';

export type FighterPose =
  | 'idle'
  | 'advance'
  | 'charge'
  | 'jab'
  | 'attack_network'
  | 'attack_system'
  | 'attack_text'
  | 'shield'
  | 'hit'
  | 'ko'
  | 'victory'
  | 'whiff';

export interface CommandEntry {
  cmd: string;
  os: CommandOS;
  domain: CommandDomain;
  tier: 1 | 2 | 3 | 4;
  desc: string;
  example: string;
}

export interface FighterProfile {
  id: FighterId;
  name: string;
  fullName: string;
  faction: 'linux' | 'windows';
  isBoss?: boolean;
  style: string;
  specialName: string;
  affinity: CommandDomain;
  affinityLabel: string;
  defaultShell: CommandOS;
  passiveDesc: string;
  quote: string;
  selectCmd: string;
  stats: {
    attack: number;
    defense: number;
    speed: number;
    special: number;
  };
  accentColor: string;
  secondaryColor: string;
}

export interface StageProfile {
  id: StageId;
  name: string;
  subtitle: string;
  location: string;
  description: string;
  isBonus?: boolean;
  accentColor: string;
}

export interface GameSettings {
  shellPack: ShellPack;
  p1Shell: ShellPack;
  p2Shell: ShellPack;
  gameSpeed: 1 | 1.25 | 1.5;
  maxChain: 2 | 3 | 99;
  roundTimeSec: 60 | 99 | 0; // 0 = infinite
  baseHp: 100 | 140 | 200;
  difficulty: DifficultyLevel;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  /** Version des pistes MP3 (16/12) : 'a', 'b' ou 'alternate' (change à chaque morceau). */
  musicVariant?: 'a' | 'b' | 'alternate';
  crtScanlines: boolean;
  autoAssist: boolean;
  /** Lot A — duel local 2P : groupes de touches simultanés (défaut lettres / flèches+pavé). */
  localKeymap?: { p1: string[]; p2: string[] };
}

export type CommandTokenType = 'bin' | 'priv' | 'flag' | 'pipe' | 'target' | 'expr' | 'redir' | 'arg' | 'unknown';

export interface CommandToken {
  text: string;
  type: CommandTokenType;
  points: number;
  label: string;
}

export interface ParsedCommandResult {
  valid: boolean;
  raw: string;
  primaryCmd: string;
  recognizedCmds: string[];
  os: CommandOS;
  officialSource: string;
  domain: CommandDomain;
  stars: 1 | 2 | 3 | 4;
  tokens: CommandToken[];
  totalTokens: number;
  damage: number;
  heal: number;
  grantsShield: boolean;
  isSuperCombo: boolean;
  speedBonusPct: number;
  affinityBonus: boolean;
  crossOsBonus: boolean;
  isStale: boolean;
  breakdown: string[];
  errorReason?: string;
  moveName: string;
}

export interface FighterCombatState {
  fighterId: FighterId;
  assistId: FighterId;
  hp: number;
  maxHp: number;
  displayHp: number;
  superMeter: number; // 0..100
  assistCooldownUntil: number;
  chainCount: number;
  overheatUntil: number;
  overheatDuration: number;
  shieldCharges: number;
  pose: FighterPose;
  poseUntil: number;
  x: number;
  baseX: number;
  facing: 1 | -1;
  isTyping: boolean;
  typingCharge: number; // 0..1 builds dynamically as player types!
  typingDomain: CommandDomain;
  comboHits: number;
  comboResetAt: number;
  lastCommands: string[];
  lastCommandOs: CommandOS | null;
  roundsWon: number;
  score: number;
  totalDamageDealt: number;
  commandsExecuted: number;
  maxStarsLanded: number;
}

export interface AssistSpriteVfx {
  owner: 'p1' | 'p2';
  fighterId: FighterId;
  x: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
  label: string;
}

export interface ProjectileVfx {
  id: number;
  owner: 'p1' | 'p2';
  domain: CommandDomain;
  os: CommandOS;
  x: number;
  y: number;
  targetX: number;
  speed: number;
  stars: 1 | 2 | 3 | 4;
  isSuper: boolean;
  age: number;
  color: string;
  label: string;
  style?: 'hadoken' | 'fire' | 'blades' | 'floppy' | 'bsod_wave' | 'cisco_packet' | 'shield_pulse' | 'jab_spark';
}

export interface ParticleVfx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
  shape?: 'pixel' | 'ring' | 'slash' | 'debris' | 'smoke' | 'steam' | 'floppy';
}

export interface FloatingTextVfx {
  id: number;
  x: number;
  y: number;
  text: string;
  subtext?: string;
  color: string;
  age: number;
  maxAge: number;
  scale: number;
}

export interface CombatLogItem {
  id: number;
  actor: 'p1' | 'p2' | 'system';
  command: string;
  moveName: string;
  os?: CommandOS;
  domain: CommandDomain | 'error';
  damage: number;
  heal?: number;
  stars?: number;
  note?: string;
}

export interface HighScoreRecord {
  bestRackTimeSec: number | null;
  arcadeWins: number;
  highestSingleHit: number;
  bestScore: number;
  totalCommandsRun: number;
}
