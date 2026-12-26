import type { Difficulty } from '../../doudizhu/engine/types';

/**
 * 0..8   = 一万..九万 (wan)
 * 9..17  = 一筒..九筒 (tong)
 * 18..26 = 一条..九条 (tiao)
 * 27..30 = 东、南、西、北 (wind)
 * 31..33 = 中、發、白 (dragon)
 */
export type TileKind = number;

export type TileSuit = 'wan' | 'tong' | 'tiao' | 'wind' | 'dragon';

export interface Tile {
  readonly id: string;
  readonly kind: TileKind;
}

/** 0 = 我(南), 1 = 右家AI(东), 2 = 对家AI(北), 3 = 左家AI(西); turn order 0 -> 1 -> 2 -> 3 -> 0 */
export type MjSeat = 0 | 1 | 2 | 3;

export type MeldType =
  | 'chi'
  | 'pong'
  | 'exposed_kong'
  | 'concealed_kong'
  | 'added_kong';

export interface Meld {
  readonly type: MeldType;
  readonly tiles: Tile[];
  readonly kinds: TileKind[];
  readonly fromSeat: MjSeat;
  readonly isConcealed: boolean;
}

export interface FanItem {
  readonly name: string;
  readonly fan: number;
}

export interface HuResult {
  readonly isHu: boolean;
  readonly totalFan: number;
  readonly fans: FanItem[];
}

export interface HuContext {
  readonly winType: 'self_draw' | 'discard' | 'rob_kong';
  readonly isKongFlower?: boolean;
  readonly isSeaBottom?: boolean;
  readonly isHeavenly?: boolean;
  readonly isEarthly?: boolean;
}

export interface WaitingInfo {
  readonly kind: TileKind;
  readonly maxFan: number;
  readonly mainFanName: string;
}

export type ClaimActionType = 'hu' | 'kong' | 'pong' | 'chi';

export interface ClaimOption {
  readonly seat: MjSeat;
  readonly type: ClaimActionType;
  readonly tileKind: TileKind;
  /** For 'chi': the two concealed tile kinds paired with the discarded tile */
  readonly chiPair?: readonly [TileKind, TileKind];
  readonly label: string;
  readonly huResult?: HuResult;
}

export interface KongBonusRecord {
  readonly seat: MjSeat;
  readonly kind: 'concealed' | 'exposed' | 'added';
  readonly tileKind: TileKind;
}

export type MahjongPhase =
  | 'idle'
  | 'playing_discard'
  | 'claim_window'
  | 'finished';

export type MahjongWinType = 'self_draw' | 'discard' | 'rob_kong' | 'draw';

export interface MahjongSeatSettlement {
  readonly seat: MjSeat;
  readonly huDelta: number;
  readonly kongDelta: number;
  readonly netDelta: number;
}

export interface MahjongSettlement {
  readonly winnerSeat: MjSeat | null;
  readonly loserSeat: MjSeat | null;
  readonly winType: MahjongWinType;
  readonly winningTile: Tile | null;
  readonly huResult: HuResult | null;
  readonly baseScore: number;
  readonly cheatMultiplier: number;
  readonly seats: [
    MahjongSeatSettlement,
    MahjongSeatSettlement,
    MahjongSeatSettlement,
    MahjongSeatSettlement,
  ];
}

export interface LastDiscardInfo {
  readonly seat: MjSeat;
  readonly tile: Tile;
  readonly isRobKong?: boolean;
}

export interface MahjongState {
  readonly phase: MahjongPhase;
  readonly difficulty: Difficulty;
  readonly baseScore: number;
  readonly cheatMultiplier: number;
  readonly dealerSeat: MjSeat;
  readonly currentSeat: MjSeat;
  readonly wall: Tile[];
  readonly hands: [Tile[], Tile[], Tile[], Tile[]];
  readonly melds: [Meld[], Meld[], Meld[], Meld[]];
  readonly discards: [Tile[], Tile[], Tile[], Tile[]];
  readonly lastDrawTileId: string | null;
  readonly lastDrawWasKong: boolean;
  readonly firstRoundOpen: boolean;
  readonly totalDiscards: number;
  readonly lastDiscard: LastDiscardInfo | null;
  readonly pendingClaims: ClaimOption[];
  readonly pendingAddedKong: {
    seat: MjSeat;
    tile: Tile;
    meldIndex: number;
  } | null;
  readonly kongRecords: KongBonusRecord[];
  readonly lastBanner: string | null;
  readonly settlement: MahjongSettlement | null;
  readonly matchId: number;
}

export type MahjongAction =
  | {
      type: 'START_MATCH';
      config?: {
        difficulty?: Difficulty;
        baseScore?: number;
        cheatMultiplier?: number;
        dealerSeat?: MjSeat;
        rng?: () => number;
      };
    }
  | {
      type: 'DISCARD_TILE';
      seat: MjSeat;
      tileId: string;
      freezeAiClaims?: boolean;
    }
  | {
      type: 'RESOLVE_CLAIM';
      seat: MjSeat;
      choice: ClaimOption | 'pass';
      /** Optional pre-resolved AI choices when claim_window holds multiple seats */
      aiDecisions?: Array<{ seat: MjSeat; choice: ClaimOption | 'pass' }>;
    }
  | { type: 'DECLARE_SELF_HU'; seat: MjSeat }
  | { type: 'DECLARE_CONCEALED_KONG'; seat: MjSeat; tileKind: TileKind }
  | {
      type: 'DECLARE_ADDED_KONG';
      seat: MjSeat;
      tileKind: TileKind;
      freezeAiClaims?: boolean;
    }
  | { type: 'SET_CHEAT_MULTIPLIER'; multiplier: number }
  | { type: 'RESET_TO_LOBBY' };

export const MJ_SEAT_NAMES: Record<MjSeat, string> = {
  0: '我',
  1: '右家AI',
  2: '对家AI',
  3: '左家AI',
};

export const MJ_SEAT_WINDS: Record<MjSeat, string> = {
  0: '南',
  1: '东',
  2: '北',
  3: '西',
};

export function nextMjSeat(seat: MjSeat): MjSeat {
  return ((seat + 1) % 4) as MjSeat;
}

export function prevMjSeat(seat: MjSeat): MjSeat {
  return ((seat + 3) % 4) as MjSeat;
}
