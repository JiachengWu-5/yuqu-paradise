import type { XiangqiLevel } from '../../../platform/types';
import { lookupOpeningBook } from './openingBook';
import { applyMoveToBoard, generateLegalMoves, isInCheck } from './rules';
import { boardToHashKey, evaluateXqBoardFast, searchBestMove } from './searchEngine';
import type { XqBoard, XqMove, XqPieceType, XqSide, XqState } from './types';

import { getLevelSpec } from './levels';
export { getLevelSpec, XIANGQI_LEVELS, type XiangqiLevelSpec } from './levels';

export const PIECE_VALUES: Record<XqPieceType, number> = {
  king: 10000,
  chariot: 930,
  cannon: 460,
  horse: 415,
  elephant: 220,
  advisor: 210,
  soldier: 100,
};

export function difficultyToLevel(diff: 'easy' | 'medium' | 'hard'): XiangqiLevel {
  if (diff === 'easy') return 2;
  if (diff === 'hard') return 5;
  return 3;
}

export function evaluateBoard(board: XqBoard, perspective: XqSide): number {
  return evaluateXqBoardFast(board, perspective);
}

export interface XiangqiAiOptions {
  level?: XiangqiLevel;
  freezeAi?: boolean;
  timeBudgetMs?: number;
  historyKeys?: string[];
  recentHashes?: string[];
  disableBook?: boolean;
}

export interface XiangqiAiDecision {
  move: XqMove | null;
  depthReached: number;
  nodes: number;
  score: number;
  fromBook: boolean;
}

export function chooseXiangqiAiMoveWithInfo(
  state: Pick<XqState, 'board' | 'difficulty'>,
  side: XqSide,
  options: XiangqiAiOptions = {},
): XiangqiAiDecision {
  const legal = generateLegalMoves(state.board, side);
  if (legal.length === 0) {
    return { move: null, depthReached: 0, nodes: 0, score: 0, fromBook: false };
  }

  // Cheat: Freeze AI avoids capturing Red's major pieces or putting Red in check
  if (options.freezeAi && side === 'black') {
    let pool = legal;
    const passive = legal.filter((m) => {
      const capMajor =
        m.captured &&
        (m.captured.type === 'chariot' ||
          m.captured.type === 'cannon' ||
          m.captured.type === 'horse');
      if (capMajor) return false;
      const next = applyMoveToBoard(state.board, m.from, m.to);
      if (isInCheck(next, 'red')) return false;
      return true;
    });
    if (passive.length > 0) pool = passive;
    const quiet = pool.filter((m) => !m.captured);
    return {
      move: quiet.length > 0 ? quiet[0] : pool[0],
      depthReached: 0,
      nodes: 1,
      score: 0,
      fromBook: false,
    };
  }

  const level = options.level ?? difficultyToLevel(state.difficulty);
  const spec = getLevelSpec(level);

  // Classical Opening Book (Lv.3–6)
  if (spec.useBook && !options.disableBook && options.historyKeys) {
    const bookMove = lookupOpeningBook(options.historyKeys, true);
    if (bookMove) {
      const matched = legal.find(
        (m) =>
          m.from.r === bookMove.from.r &&
          m.from.c === bookMove.from.c &&
          m.to.r === bookMove.to.r &&
          m.to.c === bookMove.to.c,
      );
      if (matched) {
        return { move: matched, depthReached: 0, nodes: 0, score: 0, fromBook: true };
      }
    }
  }

  const res = searchBestMove(state.board, side, {
    maxDepth: spec.maxDepth,
    budgetMs: options.timeBudgetMs ?? spec.budgetMs,
    useQuiesce: spec.useQuiesce,
    noise: spec.noise,
    recentHashes: options.recentHashes,
  });

  if (!res) {
    return { move: legal[0], depthReached: 0, nodes: 0, score: 0, fromBook: false };
  }
  const matched =
    legal.find(
      (m) =>
        m.from.r === res.from.r &&
        m.from.c === res.from.c &&
        m.to.r === res.to.r &&
        m.to.c === res.to.c,
    ) ?? legal[0];

  return {
    move: matched,
    depthReached: res.depthReached,
    nodes: res.nodes,
    score: res.score,
    fromBook: false,
  };
}

export function chooseXiangqiAiMove(
  state: Pick<XqState, 'board' | 'difficulty'>,
  side: XqSide,
  options: XiangqiAiOptions = {},
): XqMove | null {
  return chooseXiangqiAiMoveWithInfo(state, side, options).move;
}

export function findBestHintMove(
  board: XqBoard,
  side: XqSide,
  historyKeys?: string[],
): { move: XqMove | null; evalScore: number } {
  const res = chooseXiangqiAiMoveWithInfo(
    { board, difficulty: 'hard' },
    side,
    { level: 4, timeBudgetMs: 120, historyKeys },
  );
  const evalScore = evaluateXqBoardFast(board, 'red');
  return { move: res.move, evalScore };
}

export { boardToHashKey };
