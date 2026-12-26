import type { Difficulty } from '../../doudizhu/engine/types';

export type UnoColor = 'red' | 'yellow' | 'green' | 'blue';
export type UnoCardColor = UnoColor | 'wild';

export type UnoValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface UnoCard {
  readonly id: string;
  readonly color: UnoCardColor;
  readonly value: UnoValue;
}

/** 0 = 我(下), 1 = 右家AI, 2 = 对家AI, 3 = 左家AI */
export type UnoSeat = 0 | 1 | 2 | 3;

export type UnoPhase = 'idle' | 'playing' | 'choosing_color' | 'finished';

export interface UnoSeatSettlement {
  readonly seat: UnoSeat;
  readonly remainingCards: number;
  readonly handPoints: number;
  readonly netDelta: number;
}

export interface UnoSettlement {
  readonly winnerSeat: UnoSeat;
  readonly baseScore: number;
  readonly scale: number;
  readonly cheatMultiplier: number;
  readonly seats: [
    UnoSeatSettlement,
    UnoSeatSettlement,
    UnoSeatSettlement,
    UnoSeatSettlement,
  ];
}

export interface UnoState {
  readonly phase: UnoPhase;
  readonly difficulty: Difficulty;
  readonly baseScore: number;
  readonly cheatMultiplier: number;
  readonly drawPile: UnoCard[];
  readonly discardPile: UnoCard[];
  readonly hands: [UnoCard[], UnoCard[], UnoCard[], UnoCard[]];
  readonly currentSeat: UnoSeat;
  readonly direction: 1 | -1;
  readonly activeColor: UnoColor;
  readonly pendingDraw: number;
  readonly pendingWildCard: UnoCard | null;
  readonly drawnPlayableId: string | null;
  readonly unoCalled: [boolean, boolean, boolean, boolean];
  readonly lastBanner: string | null;
  readonly winnerSeat: UnoSeat | null;
  readonly settlement: UnoSettlement | null;
  readonly matchId: number;
}

export type UnoAction =
  | {
      type: 'START_MATCH';
      config?: {
        difficulty?: Difficulty;
        baseScore?: number;
        cheatMultiplier?: number;
        startingSeat?: UnoSeat;
        rng?: () => number;
      };
    }
  | {
      type: 'PLAY_CARD';
      seat: UnoSeat;
      cardId: string;
      chosenColor?: UnoColor;
    }
  | { type: 'CHOOSE_WILD_COLOR'; seat: UnoSeat; color: UnoColor }
  | { type: 'DRAW_CARD'; seat: UnoSeat }
  | { type: 'PASS_AFTER_DRAW'; seat: UnoSeat }
  | { type: 'CALL_UNO'; seat: UnoSeat }
  | { type: 'CATCH_UNO'; callerSeat: UnoSeat; targetSeat: UnoSeat }
  | { type: 'SET_CHEAT_MULTIPLIER'; multiplier: number }
  | { type: 'RESET_TO_LOBBY' };

export const UNO_SEAT_NAMES: Record<UnoSeat, string> = {
  0: '我',
  1: '右家AI',
  2: '对家AI',
  3: '左家AI',
};

export const UNO_COLORS: readonly UnoColor[] = ['red', 'yellow', 'green', 'blue'];

export const UNO_COLOR_LABELS: Record<UnoColor, string> = {
  red: '红',
  yellow: '黄',
  green: '绿',
  blue: '蓝',
};

export function stepUnoSeat(seat: UnoSeat, direction: 1 | -1, steps = 1): UnoSeat {
  return (((seat + direction * steps) % 4) + 4) % 4 as UnoSeat;
}
