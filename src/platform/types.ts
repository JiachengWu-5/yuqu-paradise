import type { Difficulty, ScoringMode } from '../games/doudizhu/engine/types';

/**
 * standard: smooth short GPU transitions + haptics + sound
 * eco: faster AI, minimal transitions, muted haptics
 * oled-eco: true AMOLED black (#000) background, zero transitions/shadows for maximum battery life
 */
export type PowerMode = 'standard' | 'eco' | 'oled-eco';

export interface AppSettings {
  difficulty: Difficulty;
  scoringMode: ScoringMode;
  baseScore: number;
  powerMode: PowerMode;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  showCardCounter: boolean;
  sortMode: 'rank' | 'group';
}

export interface MatchHistoryItem {
  id: number;
  timestamp: number;
  game: 'doudizhu' | 'mahjong';
  role: 'landlord' | 'peasant';
  won: boolean;
  netDelta: number;
  multiplier: number;
  difficulty: Difficulty;
}

export interface PlayerStats {
  balance: number;
  gamesPlayed: number;
  gamesWon: number;
  landlordWins: number;
  peasantWins: number;
  currentStreak: number;
  maxStreak: number;
  highestSingleWin: number;
  history: MatchHistoryItem[];
}

export interface GameRegistryItem {
  id: 'doudizhu' | 'mahjong';
  name: string;
  subtitle: string;
  status: 'ready' | 'planned';
}
