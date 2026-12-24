import type { AccountSettings } from '../shared/accountSettings';
import type { TrainingSystem } from '../shared/trainingAffinities';
/** Résultat privé d'un duel à une table du salon, du point de vue du joueur. */
export interface RecentTableMatch {
  id: string;
  playedAt: number;
  opponent: string;
  /** Privé au serveur : sert à effacer le nom d'un compte supprimé. */
  opponentId?: string;
  roundsFor: number;
  roundsAgainst: number;
  outcome: 'win' | 'loss' | 'draw';
  reason: 'KO' | 'TIME' | 'FORFEIT' | 'DISCONNECT';
}

import { CommandDomain, CommandOS, FighterId, ShellPack, StageId } from './game';

export interface UserProfile {
  id: string;
  username: string;
  avatarId: FighterId;
  title: string;
  bio: string;
  color: string;
  preferredShell: ShellPack;
  wins: number;
  losses: number;
  commandsRun: number;
  /** Nom du personnage affiché dans le salon/chat (libre, modifiable) — optionnel pour les vieux comptes. */
  displayName?: string;
  /** Avatar de salon (catalogue playerAvatars) — optionnel, défaut chibi. */
  playerAvatarId?: string;
  /** Préférences d’entraînement ; aucun effet sur le duel. */
  trainingSystems?: TrainingSystem[];
  /** Réglages privés de compte (jamais ajoutés au profil public). */
  accountSettings?: AccountSettings;
}

export interface LobbyPlayer {
  id: string;
  username: string;
  avatarId: FighterId;
  title: string;
  color: string;
  preferredShell: ShellPack;
  x: number;
  y: number;
  facing: 'down' | 'up' | 'left' | 'right';
  seat: 1 | 2 | null;
  bubbleText?: string;
  bubbleUntil?: number;
  isBot?: boolean;
}

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  displayName?: string;
  color: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface NetBattleFighter {
  userId: string;
  username: string;
  avatarId: FighterId;
  color: string;
  shell: ShellPack;
  hp: number;
  maxHp: number;
  superMeter: number;
  chainCount: number;
  overheatUntil: number;
  overheatDuration: number;
  shieldCharges: number;
  roundsWon: number;
  livePrompt: string;
  isBot?: boolean;
}

export interface NetBattleState {
  matchId: string;
  stageId: StageId;
  round: number;
  timerSec: number;
  phase: 'COUNTDOWN' | 'FIGHT' | 'ROUND_END' | 'PAUSED' | 'MATCH_OVER'; // PAUSED : duel v2 seulement
  bannerText: string | null;
  p1: NetBattleFighter;
  p2: NetBattleFighter;
  winnerSide?: 'p1' | 'p2' | 'draw';
  spectatorCount: number;
}

export interface NetBattleAttackEvent {
  matchId: string;
  attacker: 'p1' | 'p2';
  isLiveJab: boolean;
  valid: boolean;
  command: string;
  moveName: string;
  domain: CommandDomain;
  os: CommandOS;
  stars: 1 | 2 | 3 | 4;
  damage: number;
  heal: number;
  grantsShield: boolean;
  isSuperCombo: boolean;
  totalTokens: number;
  errorReason?: string;
}

export interface LobbySnapshot {
  players: LobbyPlayer[];
  chat: ChatMessage[];
  seats: {
    seat1: string | null;
    seat2: string | null;
  };
  countdownSec: number | null;
  activeBattle: NetBattleState | null;
}

export const CHAT_COLORS = [
  '#facc15',
  '#4ade80',
  '#38bdf8',
  '#fb923c',
  '#c084fc',
  '#f472b6',
  '#22d3ee',
  '#f87171',
];
