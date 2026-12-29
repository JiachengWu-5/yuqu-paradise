import type { Difficulty, ScoringMode } from '../games/doudizhu/engine/types';

/**
 * standard: smooth short GPU transitions + full multi-pulse haptics + sound
 * eco: faster AI, minimal transitions, single gentle pulse haptics
 * oled-eco: true AMOLED black (#000) background, zero transitions/shadows/haptics for max battery life
 */
export type PowerMode = 'standard' | 'eco' | 'oled-eco';

export const gameIds = [
  'doudizhu',
  'mahjong',
  'uno',
  'xiangqi',
  'spider',
  'match3',
  'lianliankan',
  'ludo',
  'monopoly',
  'watch',
  'ranger',
  'trio',
  'squad',
  'blaster',
  'slice',
  'redfive',
  'tower',
  'flap',
  'meadow',
  'plump',
  'arkbirds',
  'chess',
  'rookery',
  'survivor',
] as const;
export type GameId = (typeof gameIds)[number];

export type XiangqiLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface CheatSettings {
  /** 透视对手手牌 + 斗地主底牌 + 麻将牌墙后6张 + UNO牌堆前5张 + 蜘蛛暗牌 + 连连看提示 */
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
  /** 遥控骰子 (飞行棋 & 大富翁): 0=随机, 1..6=指定点数 */
  diceControl: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** 大富翁无限资金与免租护盾 */
  monopolyGodMode: boolean;
  /** 对对碰无限步数 */
  match3InfiniteMoves: boolean;
  /** Kept only for the archived studio source. */
  dressupPerfectScore?: boolean;
  /** 结算倍率修改器 */
  multiplierBoost: 1 | 2 | 10 | 100;
}

export interface AppSettings {
  difficulty: Difficulty;
  xiangqiLevel: XiangqiLevel;
  scoringMode: ScoringMode;
  baseScore: number;
  powerMode: PowerMode;
  soundEnabled: boolean;
  classicChess?: boolean;
  bgmEnabled: boolean;
  hapticsEnabled: boolean;
  hapticStrength?: 'soft' | 'normal' | 'strong';
  showCardCounter: boolean;
  sortMode: 'rank' | 'group';
  cheats: CheatSettings;
}

export interface MatchHistoryItem {
  id: number;
  timestamp: number;
  game: GameId;
  role: 'landlord' | 'peasant' | GameId;
  won: boolean;
  draw?: boolean;
  netDelta: number;
  score?: number;
  /** Final points captured by the non-dealing pair, including the bottom bonus. */
  awayPoints?: number;
  multiplier: number;
  difficulty: Difficulty;
}

export interface WinStreak {
  currentStreak: number;
  maxStreak: number;
}

export interface ArcadeGameStat extends WinStreak {
  played: number;
  won: number;
  bestScore: number;
}

export interface PlayerStats extends WinStreak {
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
  highestSingleWin: number;
  history: MatchHistoryItem[];
  arcadeStats?: Partial<Record<GameId, ArcadeGameStat>>;
}

export interface GameRegistryItem {
  id: GameId;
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
    cheats.diceControl > 0 ||
    cheats.monopolyGodMode ||
    cheats.match3InfiniteMoves ||
    cheats.multiplierBoost > 1
  );
}
