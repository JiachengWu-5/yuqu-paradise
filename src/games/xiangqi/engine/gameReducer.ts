import { createInitialBoard, pieceLabel } from './board';
import { applyMoveToBoard, generateLegalMoves, isInCheck } from './rules';
import { computeXiangqiSettlement } from './scoring';
import {
  oppositeSide,
  type XqAction,
  type XqHistoryEntry,
  type XqPiece,
  type XqState,
} from './types';

export function createInitialXiangqiState(
  config: {
    difficulty?: 'easy' | 'medium' | 'hard';
    baseScore?: number;
    cheatMultiplier?: number;
  } = {},
): XqState {
  return {
    phase: 'idle',
    difficulty: config.difficulty ?? 'medium',
    baseScore: config.baseScore ?? 20,
    cheatMultiplier: Math.max(1, config.cheatMultiplier ?? 1),
    board: createInitialBoard(),
    turn: 'red',
    inCheckSide: null,
    lastMove: null,
    history: [],
    capturedByRed: [],
    capturedByBlack: [],
    noCapturePlies: 0,
    lastBanner: null,
    settlement: null,
    matchId: 0,
  };
}

export function xiangqiReducer(state: XqState, action: XqAction): XqState {
  switch (action.type) {
    case 'RESET_TO_LOBBY':
      return {
        ...state,
        phase: 'idle',
        settlement: null,
        lastBanner: null,
      };

    case 'SET_CHEAT_MULTIPLIER':
      return {
        ...state,
        cheatMultiplier: Math.max(1, action.multiplier),
      };

    case 'START_MATCH':
      return {
        ...state,
        phase: 'playing',
        difficulty: action.config?.difficulty ?? state.difficulty,
        baseScore: action.config?.baseScore ?? state.baseScore,
        cheatMultiplier: Math.max(
          1,
          action.config?.cheatMultiplier ?? state.cheatMultiplier,
        ),
        board: createInitialBoard(),
        turn: 'red',
        inCheckSide: null,
        lastMove: null,
        history: [],
        capturedByRed: [],
        capturedByBlack: [],
        noCapturePlies: 0,
        lastBanner: null,
        settlement: null,
        matchId: state.matchId + 1,
      };

    case 'MAKE_MOVE': {
      if (state.phase !== 'playing') return state;
      const legal = generateLegalMoves(state.board, state.turn);
      const found = legal.find(
        (m) =>
          m.from.r === action.from.r &&
          m.from.c === action.from.c &&
          m.to.r === action.to.r &&
          m.to.c === action.to.c,
      );
      if (!found) return state;

      const entry: XqHistoryEntry = {
        board: state.board,
        turn: state.turn,
        move: found,
        noCapturePlies: state.noCapturePlies,
        capturedByRed: state.capturedByRed,
        capturedByBlack: state.capturedByBlack,
      };

      const nextBoard = applyMoveToBoard(state.board, found.from, found.to);
      const capturedByRed: XqPiece[] =
        found.captured && state.turn === 'red'
          ? [...state.capturedByRed, found.captured]
          : state.capturedByRed;
      const capturedByBlack: XqPiece[] =
        found.captured && state.turn === 'black'
          ? [...state.capturedByBlack, found.captured]
          : state.capturedByBlack;
      const noCapturePlies = found.captured ? 0 : state.noCapturePlies + 1;
      const nextTurn = oppositeSide(state.turn);
      const checkNext = isInCheck(nextBoard, nextTurn);
      const nextLegal = generateLegalMoves(nextBoard, nextTurn);
      const history = [...state.history, entry];

      const baseNext: XqState = {
        ...state,
        board: nextBoard,
        turn: nextTurn,
        inCheckSide: checkNext ? nextTurn : null,
        lastMove: found,
        history,
        capturedByRed,
        capturedByBlack,
        noCapturePlies,
        lastBanner: checkNext
          ? '将军!'
          : found.captured
            ? `吃 ${pieceLabel(found.captured)}`
            : null,
      };

      // Checkmate / Stalemate
      if (nextLegal.length === 0) {
        const reason = checkNext ? 'checkmate' : 'stalemate';
        const settlement = computeXiangqiSettlement(baseNext, state.turn, reason);
        return {
          ...baseNext,
          phase: 'finished',
          lastBanner: checkNext ? '绝杀!' : '困毙!',
          settlement,
        };
      }

      // 60-ply non-capture draw
      if (noCapturePlies >= 60) {
        const settlement = computeXiangqiSettlement(baseNext, 'draw', 'draw_60');
        return {
          ...baseNext,
          phase: 'finished',
          lastBanner: '60步无吃子，和棋!',
          settlement,
        };
      }

      return baseNext;
    }

    case 'UNDO_MOVE': {
      if (state.phase !== 'playing' || state.history.length === 0) return state;
      // Undo 2 plies (AI + player) when available so player gets turn back cleanly
      const popCount = state.history.length >= 2 && state.turn === 'red' ? 2 : 1;
      const targetIdx = state.history.length - popCount;
      const restored = state.history[targetIdx];
      const nextHistory = state.history.slice(0, targetIdx);
      const prevMove = nextHistory.length > 0 ? nextHistory[nextHistory.length - 1].move : null;
      return {
        ...state,
        board: restored.board,
        turn: restored.turn,
        inCheckSide: isInCheck(restored.board, restored.turn) ? restored.turn : null,
        lastMove: prevMove,
        history: nextHistory,
        capturedByRed: restored.capturedByRed,
        capturedByBlack: restored.capturedByBlack,
        noCapturePlies: restored.noCapturePlies,
        lastBanner: '已悔棋',
      };
    }

    case 'RESIGN': {
      if (state.phase !== 'playing') return state;
      const settlement = computeXiangqiSettlement(state, 'black', 'resign');
      return {
        ...state,
        phase: 'finished',
        lastBanner: '已认输',
        settlement,
      };
    }
  }
}
