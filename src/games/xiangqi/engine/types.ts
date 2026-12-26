import type { Difficulty } from '../../doudizhu/engine/types';

export type XqSide = 'red' | 'black';

export type XqPieceType =
  | 'king'
  | 'advisor'
  | 'elephant'
  | 'horse'
  | 'chariot'
  | 'cannon'
  | 'soldier';

export interface XqPiece {
  readonly id: string;
  readonly side: XqSide;
  readonly type: XqPieceType;
}

/** 10 rows (0..9 top-to-bottom) x 9 cols (0..8 left-to-right). Black is rows 0..4, Red is rows 5..9. */
export type XqBoard = (XqPiece | null)[][];

export interface XqPos {
  readonly r: number;
  readonly c: number;
}

export interface XqMove {
  readonly from: XqPos;
  readonly to: XqPos;
  readonly piece: XqPiece;
  readonly captured: XqPiece | null;
  readonly notation: string;
}

export interface XqHistoryEntry {
  readonly board: XqBoard;
  readonly turn: XqSide;
  readonly move: XqMove;
  readonly noCapturePlies: number;
  readonly capturedByRed: XqPiece[];
  readonly capturedByBlack: XqPiece[];
}

export type XqPhase = 'idle' | 'playing' | 'finished';

export type XqWinReason = 'checkmate' | 'stalemate' | 'resign' | 'draw_60';

export interface XqSettlement {
  readonly winner: XqSide | 'draw';
  readonly reason: XqWinReason;
  readonly baseScore: number;
  readonly materialBonus: number;
  readonly fastFactor: number;
  readonly cheatMultiplier: number;
  readonly plies: number;
  readonly netDelta: number;
}

export interface XqState {
  readonly phase: XqPhase;
  readonly difficulty: Difficulty;
  readonly baseScore: number;
  readonly cheatMultiplier: number;
  readonly board: XqBoard;
  readonly turn: XqSide;
  readonly inCheckSide: XqSide | null;
  readonly lastMove: XqMove | null;
  readonly history: XqHistoryEntry[];
  readonly capturedByRed: XqPiece[];
  readonly capturedByBlack: XqPiece[];
  readonly noCapturePlies: number;
  readonly lastBanner: string | null;
  readonly settlement: XqSettlement | null;
  readonly matchId: number;
}

export type XqAction =
  | {
      type: 'START_MATCH';
      config?: {
        difficulty?: Difficulty;
        baseScore?: number;
        cheatMultiplier?: number;
      };
    }
  | { type: 'MAKE_MOVE'; from: XqPos; to: XqPos }
  | { type: 'UNDO_MOVE' }
  | { type: 'RESIGN' }
  | { type: 'SET_CHEAT_MULTIPLIER'; multiplier: number }
  | { type: 'RESET_TO_LOBBY' };

export function oppositeSide(side: XqSide): XqSide {
  return side === 'red' ? 'black' : 'red';
}
