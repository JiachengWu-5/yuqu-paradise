export type Rank =
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17;

export type Suit = 'spade' | 'heart' | 'club' | 'diamond' | 'joker';

export interface Card {
  readonly id: string;
  readonly rank: Rank;
  readonly suit: Suit;
}

export type ComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'triple_single'
  | 'triple_pair'
  | 'straight'
  | 'double_straight'
  | 'airplane'
  | 'airplane_single'
  | 'airplane_pair'
  | 'quad_single'
  | 'quad_pair'
  | 'bomb'
  | 'rocket';

export interface Combo {
  readonly type: ComboType;
  readonly mainRank: Rank;
  readonly chainLen: number;
  readonly cards: Card[];
  readonly label: string;
}

/** 0 = 玩家(下), 1 = 右家AI, 2 = 左家AI (counter-clockwise 0 -> 1 -> 2 -> 0) */
export type SeatIndex = 0 | 1 | 2;

export type Role = 'landlord' | 'peasant';

export type Difficulty = 'easy' | 'medium' | 'hard';

/** dual = classic multipliers + card-type action bonus; classic = pure classic multipliers */
export type ScoringMode = 'dual' | 'classic';

export type DoubleChoice = 1 | 2 | 4;

export type Phase = 'idle' | 'bidding' | 'doubling' | 'playing' | 'finished';

export interface ScoringConfig {
  readonly baseScore: number;
  readonly mode: ScoringMode;
  readonly cheatMultiplier?: number;
}

export interface ActionBonusEvent {
  readonly seat: SeatIndex;
  readonly comboType: ComboType;
  readonly label: string;
  readonly points: number;
  readonly turnNumber: number;
}

export interface MultiplierBreakdown {
  readonly baseScore: number;
  readonly bidScore: number;
  readonly bombCount: number;
  readonly rocketCount: number;
  readonly isSpring: boolean;
  readonly isAntiSpring: boolean;
  readonly cheatMultiplier: number;
  readonly tableMultiplier: number;
}

export interface SeatSettlement {
  readonly seat: SeatIndex;
  readonly role: Role;
  readonly doubleChoice: DoubleChoice;
  readonly pairMultiplier: number;
  readonly classicDelta: number;
  readonly comboBonusDelta: number;
  readonly netDelta: number;
  readonly bonusEvents: ActionBonusEvent[];
}

export interface MatchSettlement {
  readonly winnerSeat: SeatIndex;
  readonly winnerRole: Role;
  readonly scoringMode: ScoringMode;
  readonly breakdown: MultiplierBreakdown;
  readonly seats: [SeatSettlement, SeatSettlement, SeatSettlement];
}

export type SeatActionTag =
  | { kind: 'none' }
  | { kind: 'bid'; score: 0 | 1 | 2 | 3 }
  | { kind: 'double'; choice: DoubleChoice }
  | { kind: 'pass' }
  | { kind: 'play'; combo: Combo };

export interface GameConfig {
  readonly difficulty: Difficulty;
  readonly scoringConfig: ScoringConfig;
  readonly startingSeat?: SeatIndex;
  readonly rng?: () => number;
}

export interface GameState {
  readonly phase: Phase;
  readonly difficulty: Difficulty;
  readonly scoringConfig: ScoringConfig;
  readonly hands: [Card[], Card[], Card[]];
  readonly bottomCards: Card[];
  readonly currentSeat: SeatIndex;
  readonly startingBidSeat: SeatIndex;
  readonly highestBid: 0 | 1 | 2 | 3;
  readonly highestBidSeat: SeatIndex | null;
  readonly bidHistory: Array<{ seat: SeatIndex; score: 0 | 1 | 2 | 3 }>;
  readonly redealCount: number;
  readonly landlordSeat: SeatIndex | null;
  readonly doubleChoices: [DoubleChoice | null, DoubleChoice | null, DoubleChoice | null];
  readonly lastPlay: Combo | null;
  readonly lastPlaySeat: SeatIndex | null;
  readonly consecutivePasses: number;
  readonly playedCards: Card[];
  readonly seatLastAction: [SeatActionTag, SeatActionTag, SeatActionTag];
  readonly bombCount: number;
  readonly rocketCount: number;
  readonly landlordPlayCount: number;
  readonly peasantPlayCount: number;
  readonly turnNumber: number;
  readonly actionBonusEvents: ActionBonusEvent[];
  readonly winnerSeat: SeatIndex | null;
  readonly settlement: MatchSettlement | null;
  readonly matchId: number;
}

export type GameAction =
  | { type: 'START_MATCH'; config?: Partial<GameConfig> }
  | { type: 'PLACE_BID'; seat: SeatIndex; score: 0 | 1 | 2 | 3 }
  | { type: 'CHOOSE_DOUBLE'; seat: SeatIndex; choice: DoubleChoice }
  | { type: 'PLAY_CARDS'; seat: SeatIndex; cardIds: string[] }
  | { type: 'PASS_TURN'; seat: SeatIndex }
  | { type: 'SET_CHEAT_MULTIPLIER'; multiplier: number }
  | { type: 'FORCE_PLAYER_LEAD' }
  | { type: 'RESET_TO_LOBBY' };

export const ALL_RANKS: readonly Rank[] = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
];

export const COUNTER_RANKS_DESC: readonly Rank[] = [
  17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3,
];

export const SEAT_NAMES: Record<SeatIndex, string> = {
  0: '我',
  1: '右家AI',
  2: '左家AI',
};

export function nextSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 1) % 3) as SeatIndex;
}

export function prevSeat(seat: SeatIndex): SeatIndex {
  return ((seat + 2) % 3) as SeatIndex;
}

export function getRole(seat: SeatIndex, landlordSeat: SeatIndex | null): Role {
  return landlordSeat !== null && seat === landlordSeat ? 'landlord' : 'peasant';
}
