import type { Difficulty, ScoringMode } from '../games/doudizhu/engine/types';

/**
 * standard: smooth short GPU transitions + haptics + sound
 * eco: faster AI, minimal transitions, muted haptics
 * oled-eco: true AMOLED black (#000) background, zero transitions/shadows for maximum battery life
 */
export type PowerMode = 'standard' | 'eco' | 'oled-eco';

export interface CheatSettings {
  /** 透视对手手牌 + 斗地主底牌 + 麻将牌墙后6张 + UNO牌堆前5张 */
  xrayVision: boolean;
  /** 斗地主定身术: AI强制不出且不抢地主 */
  ddzFreezeAi: boolean;
  /** 麻将定身术: 禁止AI吃/碰/杠/胡玩家打出的牌 */
  mjFreezeAi: boolean;
  /** 麻将强制点炮: 玩家听牌时AI若持有胡牌张则立即打出 */
  mjForceFeedWin: boolean;
  /** UNO定身术: 禁止AI打出 +2/+4/跳过/反转 攻击牌 */
  unoFreezeAi: boolean;
  /** 象棋定身术: AI变为被动防守，不吃我车马炮、不将军 */
  xqFreezeAi: boolean;
  /** 结算倍率修改器 */
  multiplierBoost: 1 | 2 | 10 | 100;
}

export interface AppSettings {
  difficulty: Difficulty;
  scoringMode: ScoringMode;
  baseScore: number;
  powerMode: PowerMode;
  soundEnabled: boolean;
  bgmEnabled: boolean;
  hapticsEnabled: boolean;
  showCardCounter: boolean;
  sortMode: 'rank' | 'group';
  cheats: CheatSettings;
}

export interface MatchHistoryItem {
  id: number;
  timestamp: number;
  game: 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi';
  role: 'landlord' | 'peasant' | 'mahjong' | 'uno' | 'xiangqi';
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
  mahjongPlayed: number;
  mahjongWins: number;
  unoPlayed: number;
  unoWins: number;
  xiangqiPlayed: number;
  xiangqiWins: number;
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

export function isAnyCheatActive(cheats: CheatSettings): boolean {
  return (
    cheats.xrayVision ||
    cheats.ddzFreezeAi ||
    cheats.mjFreezeAi ||
    cheats.mjForceFeedWin ||
    cheats.unoFreezeAi ||
    cheats.xqFreezeAi ||
    cheats.multiplierBoost > 1
  );
}
