import { XQ_COLS, XQ_ROWS } from './board';
import { applyMoveToBoard, generateLegalMoves, isInCheck } from './rules';
import {
  oppositeSide,
  type XqBoard,
  type XqMove,
  type XqPieceType,
  type XqSide,
  type XqState,
} from './types';

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export const PIECE_VALUES: Record<XqPieceType, number> = {
  king: 10000,
  chariot: 900,
  cannon: 450,
  horse: 400,
  elephant: 200,
  advisor: 200,
  soldier: 100,
};

/** Small positional bonuses from Red's perspective (rows 0..9 top->bottom) */
const SOLDIER_PST: number[][] = [
  [9, 9, 9, 11, 13, 11, 9, 9, 9],
  [19, 24, 34, 42, 44, 42, 34, 24, 19],
  [19, 24, 32, 37, 37, 37, 32, 24, 19],
  [19, 23, 27, 29, 30, 29, 27, 23, 19],
  [14, 18, 20, 27, 29, 27, 20, 18, 14],
  [7, 0, 13, 0, 16, 0, 13, 0, 7],
  [7, 0, 7, 0, 15, 0, 7, 0, 7],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
];

const CENTER_BONUS_COLS = [0, 6, 12, 18, 22, 18, 12, 6, 0];

export function evaluateBoard(board: XqBoard, perspective: XqSide): number {
  let redScore = 0;
  for (let r = 0; r < XQ_ROWS; r++) {
    for (let c = 0; c < XQ_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p.type];
      const pr = p.side === 'red' ? r : 9 - r;

      if (p.type === 'soldier') {
        val += SOLDIER_PST[pr][c];
      } else if (p.type === 'horse') {
        val += CENTER_BONUS_COLS[c];
        if (pr <= 6) val += 14;
      } else if (p.type === 'cannon') {
        if (c === 4) val += 24; // Central cannon bonus (中炮)
        else val += Math.floor(CENTER_BONUS_COLS[c] / 2);
      } else if (p.type === 'chariot') {
        if (pr <= 4) val += 18;
        if (c === 3 || c === 4 || c === 5) val += 10;
      }

      if (p.side === 'red') redScore += val;
      else redScore -= val;
    }
  }
  return perspective === 'red' ? redScore : -redScore;
}

function orderMoves(moves: XqMove[]): XqMove[] {
  return moves.slice().sort((a, b) => {
    const sa = a.captured ? PIECE_VALUES[a.captured.type] * 10 - PIECE_VALUES[a.piece.type] : 0;
    const sb = b.captured ? PIECE_VALUES[b.captured.type] * 10 - PIECE_VALUES[b.piece.type] : 0;
    return sb - sa;
  });
}

function negamax(
  board: XqBoard,
  side: XqSide,
  depth: number,
  alpha: number,
  beta: number,
  deadline: number,
  quiesce: boolean,
): number {
  if (nowMs() >= deadline) {
    return evaluateBoard(board, side);
  }
  if (depth === 0) {
    if (quiesce) {
      const stand = evaluateBoard(board, side);
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
      const captures = orderMoves(
        generateLegalMoves(board, side).filter((m) => m.captured !== null),
      ).slice(0, 5);
      for (const m of captures) {
        if (nowMs() >= deadline) break;
        const next = applyMoveToBoard(board, m.from, m.to);
        const val = -negamax(next, oppositeSide(side), 0, -beta, -alpha, deadline, false);
        if (val >= beta) return beta;
        if (val > alpha) alpha = val;
      }
      return alpha;
    }
    return evaluateBoard(board, side);
  }

  const legal = generateLegalMoves(board, side);
  if (legal.length === 0) {
    // Checkmate or stalemate in Xiangqi both lose!
    return -20000 - depth;
  }

  const ordered = orderMoves(legal);
  let best = -Infinity;
  for (const m of ordered) {
    const next = applyMoveToBoard(board, m.from, m.to);
    const val = -negamax(next, oppositeSide(side), depth - 1, -beta, -alpha, deadline, quiesce);
    if (val > best) best = val;
    if (val > alpha) alpha = val;
    if (alpha >= beta) break;
    if (nowMs() >= deadline) break;
  }
  return best;
}

export function chooseXiangqiAiMove(
  state: Pick<XqState, 'board' | 'difficulty'>,
  side: XqSide,
  options: { freezeAi?: boolean; timeBudgetMs?: number } = {},
): XqMove | null {
  const legal = generateLegalMoves(state.board, side);
  if (legal.length === 0) return null;

  // Cheat: Freeze AI avoids capturing Red's major pieces or putting Red in check
  let pool = legal;
  if (options.freezeAi && side === 'black') {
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
    // Prefer gentle non-capture passive moves
    const quiet = pool.filter((m) => !m.captured);
    if (quiet.length > 0) return quiet[0];
    return pool[0];
  }

  const diff = state.difficulty;
  if (diff === 'easy') {
    const scored = pool.map((m) => ({
      move: m,
      score:
        evaluateBoard(applyMoveToBoard(state.board, m.from, m.to), side) +
        (Math.random() - 0.5) * 90,
    }));
    scored.sort((a, b) => b.score - a.score);
    return scored[0].move;
  }

  const depth = diff === 'hard' ? 3 : 2;
  const quiesce = diff === 'hard';
  const budget = options.timeBudgetMs ?? (diff === 'hard' ? 25 : 15);
  const deadline = nowMs() + budget;

  const ordered = orderMoves(pool);
  let bestMove = ordered[0];
  let bestVal = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (const m of ordered) {
    const next = applyMoveToBoard(state.board, m.from, m.to);
    const val = -negamax(next, oppositeSide(side), depth - 1, -beta, -alpha, deadline, quiesce);
    if (val > bestVal) {
      bestVal = val;
      bestMove = m;
    }
    if (val > alpha) alpha = val;
    if (nowMs() >= deadline) break;
  }
  return bestMove;
}

export function findBestHintMove(
  board: XqBoard,
  side: XqSide,
): { move: XqMove | null; evalScore: number } {
  const move = chooseXiangqiAiMove(
    { board, difficulty: 'medium' },
    side,
    { timeBudgetMs: 18 },
  );
  const evalScore = evaluateBoard(board, 'red');
  return { move, evalScore };
}
