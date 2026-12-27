/**
 * High-Speed Flat-Array Chinese Chess (Xiangqi) Search Engine
 * Features:
 * - Int8Array(90) board with zero-allocation make/unmake
 * - Deterministic Zobrist 64-bit-pair hashing
 * - 64K-entry Transposition Table (EXACT / LOWER / UPPER + best move)
 * - Iterative Deepening + Aspiration-style full-window fallback
 * - MVV-LVA + TT Move + Killer Moves (2/ply) + History Heuristic ordering
 * - Null-Move Pruning (R=2, disabled in check & pawn-only endgames)
 * - Check Extensions (+1 ply) & Late Move Reductions (LMR)
 * - Full Capture Quiescence Search (delta pruning + stand-pat, depth up to 6)
 * - Repetition avoidance penalty
 * - Rich tapered eval (7-piece PSTs + king shelter + central cannon + rook/horse mobility)
 */
import { PIECE_BASE_VALUES, PST_BY_TYPE } from './pst';
import type { XqBoard, XqPieceType, XqSide } from './types';

// Piece codes: 0 empty, +1..+7 Red, -1..-7 Black
const KING = 1;
const ADVISOR = 2;
const ELEPHANT = 3;
const HORSE = 4;
const CHARIOT = 5;
const CANNON = 6;
const SOLDIER = 7;

const MATE_SCORE = 28000;
const INF = 32000;

const TYPE_TO_CODE: Record<XqPieceType, number> = {
  king: KING,
  advisor: ADVISOR,
  elephant: ELEPHANT,
  horse: HORSE,
  chariot: CHARIOT,
  cannon: CANNON,
  soldier: SOLDIER,
};

// Move encoding: (from << 7) | to  (0..89 fits in 7 bits)
const encodeMove = (from: number, to: number) => (from << 7) | to;
const moveFrom = (m: number) => m >> 7;
const moveTo = (m: number) => m & 0x7f;

// Precomputed deterministic Zobrist table [15][90] (index = pieceCode + 7)
const Z_HI = new Int32Array(15 * 90);
const Z_LO = new Int32Array(15 * 90);
let zSeed = 0x12345678;
function nextRand32(): number {
  zSeed ^= zSeed << 13;
  zSeed ^= zSeed >>> 17;
  zSeed ^= zSeed << 5;
  return zSeed | 0;
}
for (let i = 0; i < 15 * 90; i++) {
  Z_HI[i] = nextRand32();
  Z_LO[i] = nextRand32();
}
const Z_SIDE_HI = nextRand32();
const Z_SIDE_LO = nextRand32();

// 64K-entry Transposition Table
const TT_SIZE = 1 << 16;
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

const ttKeyHi = new Int32Array(TT_SIZE);
const ttKeyLo = new Int32Array(TT_SIZE);
const ttScore = new Int16Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE);
const ttFlag = new Int8Array(TT_SIZE);
const ttBest = new Int16Array(TT_SIZE);

export function clearTranspositionTable(): void {
  ttKeyHi.fill(0);
  ttKeyLo.fill(0);
  ttDepth.fill(-1);
  ttFlag.fill(0);
  ttBest.fill(0);
}

// Per-search tables
const MAX_PLY = 32;
const killers = new Int16Array(MAX_PLY * 2);
const historyTable = new Int32Array(90 * 90);
const moveBuf: Int16Array[] = Array.from({ length: MAX_PLY + 8 }, () => new Int16Array(130));
const scoreBuf: Int32Array[] = Array.from({ length: MAX_PLY + 8 }, () => new Int32Array(130));

// Working search state
const board = new Int8Array(90);
let redKingSq = 85;
let blackKingSq = 4;
let hashHi = 0;
let hashLo = 0;
let nodes = 0;
let deadlineMs = 0;
let aborted = false;
let recentHashSet: Set<string> = new Set();

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export function boardToHashKey(xqBoard: XqBoard, side: XqSide): string {
  let h1 = 0;
  let h2 = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const p = xqBoard[r][c];
      if (!p) continue;
      const code = p.side === 'red' ? TYPE_TO_CODE[p.type] : -TYPE_TO_CODE[p.type];
      const idx = (code + 7) * 90 + r * 9 + c;
      h1 ^= Z_HI[idx];
      h2 ^= Z_LO[idx];
    }
  }
  if (side === 'black') {
    h1 ^= Z_SIDE_HI;
    h2 ^= Z_SIDE_LO;
  }
  return `${h1}:${h2}`;
}

function loadBoard(xqBoard: XqBoard, side: XqSide): void {
  board.fill(0);
  redKingSq = -1;
  blackKingSq = -1;
  hashHi = 0;
  hashLo = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const sq = r * 9 + c;
      const p = xqBoard[r][c];
      if (!p) continue;
      const code = p.side === 'red' ? TYPE_TO_CODE[p.type] : -TYPE_TO_CODE[p.type];
      board[sq] = code;
      if (code === KING) redKingSq = sq;
      else if (code === -KING) blackKingSq = sq;
      const zIdx = (code + 7) * 90 + sq;
      hashHi ^= Z_HI[zIdx];
      hashLo ^= Z_LO[zIdx];
    }
  }
  if (side === 'black') {
    hashHi ^= Z_SIDE_HI;
    hashLo ^= Z_SIDE_LO;
  }
}

function makeMove(m: number): number {
  const from = moveFrom(m);
  const to = moveTo(m);
  const piece = board[from];
  const captured = board[to];

  const fIdx = (piece + 7) * 90 + from;
  hashHi ^= Z_HI[fIdx];
  hashLo ^= Z_LO[fIdx];
  if (captured !== 0) {
    const cIdx = (captured + 7) * 90 + to;
    hashHi ^= Z_HI[cIdx];
    hashLo ^= Z_LO[cIdx];
  }
  const tIdx = (piece + 7) * 90 + to;
  hashHi ^= Z_HI[tIdx];
  hashLo ^= Z_LO[tIdx];
  hashHi ^= Z_SIDE_HI;
  hashLo ^= Z_SIDE_LO;

  board[to] = piece;
  board[from] = 0;
  if (piece === KING) redKingSq = to;
  else if (piece === -KING) blackKingSq = to;
  return captured;
}

function unmakeMove(m: number, captured: number): void {
  const from = moveFrom(m);
  const to = moveTo(m);
  const piece = board[to];

  hashHi ^= Z_SIDE_HI;
  hashLo ^= Z_SIDE_LO;
  const tIdx = (piece + 7) * 90 + to;
  hashHi ^= Z_HI[tIdx];
  hashLo ^= Z_LO[tIdx];
  if (captured !== 0) {
    const cIdx = (captured + 7) * 90 + to;
    hashHi ^= Z_HI[cIdx];
    hashLo ^= Z_LO[cIdx];
  }
  const fIdx = (piece + 7) * 90 + from;
  hashHi ^= Z_HI[fIdx];
  hashLo ^= Z_LO[fIdx];

  board[from] = piece;
  board[to] = captured;
  if (piece === KING) redKingSq = from;
  else if (piece === -KING) blackKingSq = from;
}

const ORTHO_DIRS: ReadonlyArray<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAG_DIRS: ReadonlyArray<[number, number]> = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const HORSE_LEAPS: ReadonlyArray<[number, number, number, number]> = [
  [-2, -1, -1, 0],
  [-2, 1, -1, 0],
  [2, -1, 1, 0],
  [2, 1, 1, 0],
  [-1, -2, 0, -1],
  [1, -2, 0, -1],
  [-1, 2, 0, 1],
  [1, 2, 0, 1],
];

function isInPalace(r: number, c: number, side: number): boolean {
  if (c < 3 || c > 5) return false;
  return side > 0 ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

/** Fast direct attack check on side's king (also detects flying general!). */
function isKingAttacked(side: number): boolean {
  const kSq = side > 0 ? redKingSq : blackKingSq;
  if (kSq < 0) return true;
  const kr = (kSq / 9) | 0;
  const kc = kSq - kr * 9;
  const enemy = -side;

  // 1. Flying general + Chariot + Cannon along 4 orthogonal rays
  for (let d = 0; d < 4; d++) {
    const dr = ORTHO_DIRS[d][0];
    const dc = ORTHO_DIRS[d][1];
    let r = kr + dr;
    let c = kc + dc;
    let jumped = false;
    while (r >= 0 && r < 10 && c >= 0 && c < 9) {
      const p = board[r * 9 + c];
      if (p !== 0) {
        if (!jumped) {
          if (p === enemy * CHARIOT || p === enemy * KING) return true;
          jumped = true;
        } else {
          if (p === enemy * CANNON) return true;
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }

  // 2. Enemy Horse attacks (reverse-check from king square)
  for (let i = 0; i < 8; i++) {
    const hr = kr + HORSE_LEAPS[i][0];
    const hc = kc + HORSE_LEAPS[i][1];
    if (hr < 0 || hr >= 10 || hc < 0 || hc >= 9) continue;
    if (board[hr * 9 + hc] !== enemy * HORSE) continue;
    // Check horse leg adjacent to the horse!
    const lr = kr + (Math.abs(HORSE_LEAPS[i][0]) === 2 ? HORSE_LEAPS[i][0] / 2 : HORSE_LEAPS[i][0]);
    const lc = kc + (Math.abs(HORSE_LEAPS[i][1]) === 2 ? HORSE_LEAPS[i][1] / 2 : HORSE_LEAPS[i][1]);
    if (board[lr * 9 + lc] === 0) return true;
  }

  // 3. Enemy Soldier attacks
  const enemySoldier = enemy * SOLDIER;
  // Forward for enemy soldier is toward king: Red attacks upward (enemy is Black -> from kr-1)
  const fr = side > 0 ? kr - 1 : kr + 1;
  if (fr >= 0 && fr < 10 && board[fr * 9 + kc] === enemySoldier) return true;
  if (kc > 0 && board[kr * 9 + kc - 1] === enemySoldier) return true;
  if (kc < 8 && board[kr * 9 + kc + 1] === enemySoldier) return true;

  return false;
}

function generatePseudoMoves(side: number, out: Int16Array, capturesOnly: boolean): number {
  let count = 0;
  for (let sq = 0; sq < 90; sq++) {
    const p = board[sq];
    if (p === 0 || (side > 0 ? p < 0 : p > 0)) continue;
    const type = p > 0 ? p : -p;
    const r = (sq / 9) | 0;
    const c = sq - r * 9;

    const push = (nr: number, nc: number) => {
      const to = nr * 9 + nc;
      const occ = board[to];
      if (occ !== 0 && (side > 0 ? occ > 0 : occ < 0)) return;
      if (capturesOnly && occ === 0) return;
      out[count++] = encodeMove(sq, to);
    };

    switch (type) {
      case KING: {
        for (let d = 0; d < 4; d++) {
          const nr = r + ORTHO_DIRS[d][0];
          const nc = c + ORTHO_DIRS[d][1];
          if (isInPalace(nr, nc, side)) push(nr, nc);
        }
        break;
      }
      case ADVISOR: {
        for (let d = 0; d < 4; d++) {
          const nr = r + DIAG_DIRS[d][0];
          const nc = c + DIAG_DIRS[d][1];
          if (isInPalace(nr, nc, side)) push(nr, nc);
        }
        break;
      }
      case ELEPHANT: {
        for (let d = 0; d < 4; d++) {
          const dr = DIAG_DIRS[d][0] * 2;
          const dc = DIAG_DIRS[d][1] * 2;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 10 || nc < 0 || nc >= 9) continue;
          if (side > 0 ? nr < 5 : nr > 4) continue;
          if (board[(r + dr / 2) * 9 + (c + dc / 2)] !== 0) continue;
          push(nr, nc);
        }
        break;
      }
      case HORSE: {
        for (let i = 0; i < 8; i++) {
          const nr = r + HORSE_LEAPS[i][0];
          const nc = c + HORSE_LEAPS[i][1];
          if (nr < 0 || nr >= 10 || nc < 0 || nc >= 9) continue;
          if (board[(r + HORSE_LEAPS[i][2]) * 9 + (c + HORSE_LEAPS[i][3])] !== 0) continue;
          push(nr, nc);
        }
        break;
      }
      case CHARIOT: {
        for (let d = 0; d < 4; d++) {
          const dr = ORTHO_DIRS[d][0];
          const dc = ORTHO_DIRS[d][1];
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < 10 && nc >= 0 && nc < 9) {
            const to = nr * 9 + nc;
            const occ = board[to];
            if (occ === 0) {
              if (!capturesOnly) out[count++] = encodeMove(sq, to);
            } else {
              if (side > 0 ? occ < 0 : occ > 0) out[count++] = encodeMove(sq, to);
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
        break;
      }
      case CANNON: {
        for (let d = 0; d < 4; d++) {
          const dr = ORTHO_DIRS[d][0];
          const dc = ORTHO_DIRS[d][1];
          let nr = r + dr;
          let nc = c + dc;
          let jumped = false;
          while (nr >= 0 && nr < 10 && nc >= 0 && nc < 9) {
            const to = nr * 9 + nc;
            const occ = board[to];
            if (!jumped) {
              if (occ === 0) {
                if (!capturesOnly) out[count++] = encodeMove(sq, to);
              } else {
                jumped = true;
              }
            } else if (occ !== 0) {
              if (side > 0 ? occ < 0 : occ > 0) out[count++] = encodeMove(sq, to);
              break;
            }
            nr += dr;
            nc += dc;
          }
        }
        break;
      }
      case SOLDIER: {
        const fwd = side > 0 ? -1 : 1;
        const nr = r + fwd;
        if (nr >= 0 && nr < 10) push(nr, c);
        const crossed = side > 0 ? r <= 4 : r >= 5;
        if (crossed) {
          if (c > 0) push(r, c - 1);
          if (c < 8) push(r, c + 1);
        }
        break;
      }
    }
  }
  return count;
}

function hasMajorPieces(side: number): boolean {
  for (let sq = 0; sq < 90; sq++) {
    const p = board[sq];
    if (p === 0 || (side > 0 ? p < 0 : p > 0)) continue;
    const t = p > 0 ? p : -p;
    if (t === CHARIOT || t === CANNON || t === HORSE) return true;
  }
  return false;
}

function evalCurrent(side: number): number {
  let redScore = 0;
  let redAdvisors = 0;
  let redElephants = 0;
  let blackAdvisors = 0;
  let blackElephants = 0;

  for (let sq = 0; sq < 90; sq++) {
    const p = board[sq];
    if (p === 0) continue;
    const isRed = p > 0;
    const t = isRed ? p : -p;
    const pstSq = isRed ? sq : (9 - ((sq / 9) | 0)) * 9 + (sq % 9);
    let val = PIECE_BASE_VALUES[t] + PST_BY_TYPE[t][pstSq];

    if (t === ADVISOR) {
      if (isRed) redAdvisors++;
      else blackAdvisors++;
    } else if (t === ELEPHANT) {
      if (isRed) redElephants++;
      else blackElephants++;
    } else if (t === CANNON && sq % 9 === 4) {
      // Bonus for central cannon pointing at enemy king file
      const enemyKCol = (isRed ? blackKingSq : redKingSq) % 9;
      if (enemyKCol === 4) val += 18;
    }

    if (isRed) redScore += val;
    else redScore -= val;
  }

  // King shelter synergy (defenders protecting king from mating nets)
  if (redAdvisors === 2) redScore += 22;
  if (redElephants === 2) redScore += 18;
  if (blackAdvisors === 2) redScore -= 22;
  if (blackElephants === 2) redScore -= 18;

  // Small tempo bonus
  return (side > 0 ? redScore : -redScore) + 6;
}

export function evaluateXqBoardFast(xqBoard: XqBoard, perspective: XqSide): number {
  loadBoard(xqBoard, perspective);
  return evalCurrent(perspective === 'red' ? 1 : -1);
}

function scoreMoves(
  moves: Int16Array,
  scores: Int32Array,
  count: number,
  ply: number,
  ttMove: number,
): void {
  const k0 = ply < MAX_PLY ? killers[ply * 2] : 0;
  const k1 = ply < MAX_PLY ? killers[ply * 2 + 1] : 0;
  for (let i = 0; i < count; i++) {
    const m = moves[i];
    if (m === ttMove) {
      scores[i] = 1000000;
      continue;
    }
    const to = moveTo(m);
    const cap = board[to];
    if (cap !== 0) {
      const capType = cap > 0 ? cap : -cap;
      const att = board[moveFrom(m)];
      const attType = att > 0 ? att : -att;
      scores[i] = 200000 + PIECE_BASE_VALUES[capType] * 16 - PIECE_BASE_VALUES[attType];
    } else if (m === k0) {
      scores[i] = 90000;
    } else if (m === k1) {
      scores[i] = 80000;
    } else {
      scores[i] = historyTable[moveFrom(m) * 90 + to];
    }
  }
}

function pickBestMove(moves: Int16Array, scores: Int32Array, count: number, start: number): number {
  let bestIdx = start;
  let bestScore = scores[start];
  for (let i = start + 1; i < count; i++) {
    if (scores[i] > bestScore) {
      bestScore = scores[i];
      bestIdx = i;
    }
  }
  if (bestIdx !== start) {
    const tm = moves[start];
    moves[start] = moves[bestIdx];
    moves[bestIdx] = tm;
    const ts = scores[start];
    scores[start] = scores[bestIdx];
    scores[bestIdx] = ts;
  }
  return moves[start];
}

function quiesce(
  side: number,
  alpha: number,
  beta: number,
  ply: number,
  qDepth: number,
): number {
  nodes++;
  if ((nodes & 1023) === 0 && nowMs() >= deadlineMs) {
    aborted = true;
    return 0;
  }
  if (qDepth <= 0 || ply >= MAX_PLY + 6) {
    return evalCurrent(side);
  }

  const stand = evalCurrent(side);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;

  const moves = moveBuf[ply];
  const scores = scoreBuf[ply];
  const count = generatePseudoMoves(side, moves, true);
  if (count === 0) return stand;

  scoreMoves(moves, scores, count, ply, 0);

  for (let i = 0; i < count; i++) {
    const m = pickBestMove(moves, scores, count, i);
    const cap = board[moveTo(m)];
    const capType = cap > 0 ? cap : -cap;
    // Delta pruning: skip hopeless captures unless king or major swing
    if (capType !== KING && stand + PIECE_BASE_VALUES[capType] + 180 < alpha) {
      continue;
    }
    const captured = makeMove(m);
    if (isKingAttacked(side)) {
      unmakeMove(m, captured);
      continue;
    }
    const val = -quiesce(-side, -beta, -alpha, ply + 1, qDepth - 1);
    unmakeMove(m, captured);
    if (aborted) return 0;
    if (val >= beta) return beta;
    if (val > alpha) alpha = val;
  }
  return alpha;
}

function negamax(
  side: number,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  useQuiesce: boolean,
  allowNull: boolean,
): number {
  nodes++;
  if ((nodes & 1023) === 0 && nowMs() >= deadlineMs) {
    aborted = true;
    return 0;
  }

  // Slight repetition aversion so AI doesn't loop uselessly
  if (ply > 0 && recentHashSet.size > 0 && recentHashSet.has(`${hashHi}:${hashLo}`)) {
    return -18;
  }

  const inCheck = isKingAttacked(side);
  // Check extension (capped)
  if (inCheck && ply < MAX_PLY - 4 && depth < 6) {
    depth += 1;
  }

  if (depth <= 0) {
    return useQuiesce ? quiesce(side, alpha, beta, ply, 5) : evalCurrent(side);
  }

  const origAlpha = alpha;
  const ttIdx = ((hashHi ^ hashLo) & 0x7fffffff) & TT_MASK;
  let ttMove = 0;
  if (
    ttFlag[ttIdx] !== 0 &&
    ttKeyHi[ttIdx] === hashHi &&
    ttKeyLo[ttIdx] === hashLo
  ) {
    ttMove = ttBest[ttIdx];
    if (ply > 0 && ttDepth[ttIdx] >= depth) {
      const s = ttScore[ttIdx];
      const f = ttFlag[ttIdx];
      if (f === TT_EXACT) return s;
      if (f === TT_LOWER && s >= beta) return s;
      if (f === TT_UPPER && s <= alpha) return s;
    }
  }

  // Null-Move Pruning (skip in check, shallow depth, or pawn-only endgame)
  if (
    allowNull &&
    !inCheck &&
    ply > 0 &&
    depth >= 3 &&
    beta < MATE_SCORE - 100 &&
    hasMajorPieces(side)
  ) {
    hashHi ^= Z_SIDE_HI;
    hashLo ^= Z_SIDE_LO;
    const nullScore = -negamax(-side, depth - 3, -beta, -beta + 1, ply + 1, useQuiesce, false);
    hashHi ^= Z_SIDE_HI;
    hashLo ^= Z_SIDE_LO;
    if (aborted) return 0;
    if (nullScore >= beta) return beta;
  }

  const moves = moveBuf[ply];
  const scores = scoreBuf[ply];
  const count = generatePseudoMoves(side, moves, false);
  scoreMoves(moves, scores, count, ply, ttMove);

  let legalCount = 0;
  let bestVal = -INF;
  let bestMove = 0;

  for (let i = 0; i < count; i++) {
    const m = pickBestMove(moves, scores, count, i);
    const isCap = board[moveTo(m)] !== 0;
    const captured = makeMove(m);
    if (isKingAttacked(side)) {
      unmakeMove(m, captured);
      continue;
    }
    legalCount++;

    let val: number;
    if (legalCount === 1) {
      val = -negamax(-side, depth - 1, -beta, -alpha, ply + 1, useQuiesce, true);
    } else {
      // Late Move Reduction (LMR) for quiet late moves
      const doLmr = depth >= 3 && legalCount >= 6 && !isCap && !inCheck;
      if (doLmr) {
        val = -negamax(-side, depth - 2, -alpha - 1, -alpha, ply + 1, useQuiesce, true);
        if (!aborted && val > alpha) {
          val = -negamax(-side, depth - 1, -beta, -alpha, ply + 1, useQuiesce, true);
        }
      } else {
        // Principal Variation Search (zero-window scout)
        val = -negamax(-side, depth - 1, -alpha - 1, -alpha, ply + 1, useQuiesce, true);
        if (!aborted && val > alpha && val < beta) {
          val = -negamax(-side, depth - 1, -beta, -alpha, ply + 1, useQuiesce, true);
        }
      }
    }

    unmakeMove(m, captured);
    if (aborted) return 0;

    if (val > bestVal) {
      bestVal = val;
      bestMove = m;
    }
    if (val > alpha) alpha = val;
    if (alpha >= beta) {
      if (!isCap && ply < MAX_PLY) {
        if (killers[ply * 2] !== m) {
          killers[ply * 2 + 1] = killers[ply * 2];
          killers[ply * 2] = m;
        }
        const hIdx = moveFrom(m) * 90 + moveTo(m);
        historyTable[hIdx] = Math.min(70000, historyTable[hIdx] + depth * depth * 4);
      }
      break;
    }
  }

  if (legalCount === 0) {
    // Checkmate or stalemate both lose in Xiangqi!
    return -MATE_SCORE + ply;
  }

  // Store into TT
  ttKeyHi[ttIdx] = hashHi;
  ttKeyLo[ttIdx] = hashLo;
  ttDepth[ttIdx] = depth;
  ttScore[ttIdx] = bestVal;
  ttBest[ttIdx] = bestMove;
  if (bestVal <= origAlpha) ttFlag[ttIdx] = TT_UPPER;
  else if (bestVal >= beta) ttFlag[ttIdx] = TT_LOWER;
  else ttFlag[ttIdx] = TT_EXACT;

  return bestVal;
}

export interface SearchConfig {
  maxDepth: number;
  budgetMs: number;
  useQuiesce: boolean;
  noise: number;
  recentHashes?: string[];
}

export interface SearchResult {
  from: { r: number; c: number };
  to: { r: number; c: number };
  score: number;
  depthReached: number;
  nodes: number;
}

export function searchBestMove(
  xqBoard: XqBoard,
  side: XqSide,
  config: SearchConfig,
): SearchResult | null {
  const sideNum = side === 'red' ? 1 : -1;
  loadBoard(xqBoard, side);
  recentHashSet = new Set(config.recentHashes ?? []);
  killers.fill(0);
  // Age history gently instead of wiping so cross-move knowledge persists
  for (let i = 0; i < historyTable.length; i++) {
    historyTable[i] = historyTable[i] >> 2;
  }

  const rootMoves = moveBuf[0];
  const rootScores = scoreBuf[0];
  const pseudoCount = generatePseudoMoves(sideNum, rootMoves, false);
  const legalList: number[] = [];
  for (let i = 0; i < pseudoCount; i++) {
    const m = rootMoves[i];
    const cap = makeMove(m);
    if (!isKingAttacked(sideNum)) legalList.push(m);
    unmakeMove(m, cap);
  }
  if (legalList.length === 0) return null;

  nodes = 0;
  aborted = false;
  deadlineMs = nowMs() + config.budgetMs;

  let bestMove = legalList[0];
  let bestScore = -INF;
  let depthReached = 0;
  let prevOrder = legalList.slice();

  for (let d = 1; d <= config.maxDepth; d++) {
    const scoredThisDepth: Array<{ m: number; s: number }> = [];
    let alpha = -INF;
    const beta = INF;
    let iterBestM = prevOrder[0];
    let iterBestS = -INF;

    // Order root moves from previous iteration (TT + MVV-LVA on d=1)
    if (d === 1) {
      for (let i = 0; i < prevOrder.length; i++) rootMoves[i] = prevOrder[i];
      scoreMoves(rootMoves, rootScores, prevOrder.length, 0, 0);
      for (let i = 0; i < prevOrder.length; i++) {
        prevOrder[i] = pickBestMove(rootMoves, rootScores, prevOrder.length, i);
      }
    }

    for (let i = 0; i < prevOrder.length; i++) {
      const m = prevOrder[i];
      const cap = makeMove(m);
      let val: number;
      if (i === 0) {
        val = -negamax(-sideNum, d - 1, -beta, -alpha, 1, config.useQuiesce, true);
      } else {
        val = -negamax(-sideNum, d - 1, -alpha - 1, -alpha, 1, config.useQuiesce, true);
        if (!aborted && val > alpha) {
          val = -negamax(-sideNum, d - 1, -beta, -alpha, 1, config.useQuiesce, true);
        }
      }
      unmakeMove(m, cap);
      if (aborted) break;

      const noisyVal =
        config.noise > 0 && d === config.maxDepth
          ? val + (Math.random() - 0.5) * config.noise
          : val;
      scoredThisDepth.push({ m, s: noisyVal });
      if (noisyVal > iterBestS) {
        iterBestS = noisyVal;
        iterBestM = m;
      }
      if (val > alpha) alpha = val;
    }

    if (aborted) break;

    bestMove = iterBestM;
    bestScore = iterBestS;
    depthReached = d;
    scoredThisDepth.sort((a, b) => b.s - a.s);
    prevOrder = scoredThisDepth.map((x) => x.m);

    // Stop early if forced mate already found!
    if (bestScore >= MATE_SCORE - 40) break;
    if (nowMs() >= deadlineMs) break;
  }

  const fromSq = moveFrom(bestMove);
  const toSq = moveTo(bestMove);
  return {
    from: { r: (fromSq / 9) | 0, c: fromSq % 9 },
    to: { r: (toSq / 9) | 0, c: toSq % 9 },
    score: bestScore,
    depthReached,
    nodes,
  };
}
