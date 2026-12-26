import { cloneBoard, findKingPos, formatNotation, XQ_COLS, XQ_ROWS } from './board';
import {
  oppositeSide,
  type XqBoard,
  type XqMove,
  type XqPiece,
  type XqPos,
  type XqSide,
} from './types';

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < XQ_ROWS && c >= 0 && c < XQ_COLS;
}

function inPalace(r: number, c: number, side: XqSide): boolean {
  if (c < 3 || c > 5) return false;
  return side === 'red' ? r >= 7 && r <= 9 : r >= 0 && r <= 2;
}

export function applyMoveToBoard(board: XqBoard, from: XqPos, to: XqPos): XqBoard {
  const next = cloneBoard(board);
  next[to.r][to.c] = next[from.r][from.c];
  next[from.r][from.c] = null;
  return next;
}

/** Flying General rule: Red king and Black king may never face each other unobstructed on the same file */
export function areKingsFacing(board: XqBoard): boolean {
  const redK = findKingPos(board, 'red');
  const blackK = findKingPos(board, 'black');
  if (!redK || !blackK || redK.c !== blackK.c) return false;
  const col = redK.c;
  const lo = Math.min(redK.r, blackK.r) + 1;
  const hi = Math.max(redK.r, blackK.r);
  for (let r = lo; r < hi; r++) {
    if (board[r][col] !== null) return false;
  }
  return true;
}

function generatePseudoTargets(board: XqBoard, r: number, c: number, piece: XqPiece): XqPos[] {
  const targets: XqPos[] = [];
  const pushIfValid = (nr: number, nc: number) => {
    if (!inBounds(nr, nc)) return;
    const occ = board[nr][nc];
    if (!occ || occ.side !== piece.side) {
      targets.push({ r: nr, c: nc });
    }
  };

  switch (piece.type) {
    case 'king': {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inPalace(nr, nc, piece.side)) pushIfValid(nr, nc);
      }
      break;
    }

    case 'advisor': {
      for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (inPalace(nr, nc, piece.side)) pushIfValid(nr, nc);
      }
      break;
    }

    case 'elephant': {
      for (const [dr, dc] of [[-2, -2], [-2, 2], [2, -2], [2, 2]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        // Cannot cross river
        if (piece.side === 'red' && nr < 5) continue;
        if (piece.side === 'black' && nr > 4) continue;
        // 塞象眼: midpoint must be empty
        if (board[r + dr / 2][c + dc / 2] !== null) continue;
        pushIfValid(nr, nc);
      }
      break;
    }

    case 'horse': {
      const leaps: Array<[number, number, number, number]> = [
        [-2, -1, -1, 0],
        [-2, 1, -1, 0],
        [2, -1, 1, 0],
        [2, 1, 1, 0],
        [-1, -2, 0, -1],
        [1, -2, 0, -1],
        [-1, 2, 0, 1],
        [1, 2, 0, 1],
      ];
      for (const [dr, dc, lr, lc] of leaps) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        // 蹩马腿: adjacent orthogonal leg must be empty
        if (board[r + lr][c + lc] !== null) continue;
        pushIfValid(nr, nc);
      }
      break;
    }

    case 'chariot': {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const occ = board[nr][nc];
          if (!occ) {
            targets.push({ r: nr, c: nc });
          } else {
            if (occ.side !== piece.side) targets.push({ r: nr, c: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'cannon': {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        let nr = r + dr;
        let nc = c + dc;
        let jumped = false;
        while (inBounds(nr, nc)) {
          const occ = board[nr][nc];
          if (!jumped) {
            if (!occ) {
              targets.push({ r: nr, c: nc });
            } else {
              jumped = true;
            }
          } else if (occ) {
            if (occ.side !== piece.side) targets.push({ r: nr, c: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'soldier': {
      const forward = piece.side === 'red' ? -1 : 1;
      pushIfValid(r + forward, c);
      const crossedRiver = piece.side === 'red' ? r <= 4 : r >= 5;
      if (crossedRiver) {
        pushIfValid(r, c - 1);
        pushIfValid(r, c + 1);
      }
      break;
    }
  }

  return targets;
}

export function isInCheck(board: XqBoard, side: XqSide): boolean {
  if (areKingsFacing(board)) return true;
  const kingPos = findKingPos(board, side);
  if (!kingPos) return true;

  const enemy = oppositeSide(side);
  for (let r = 0; r < XQ_ROWS; r++) {
    for (let c = 0; c < XQ_COLS; c++) {
      const p = board[r][c];
      if (!p || p.side !== enemy) continue;
      const targets = generatePseudoTargets(board, r, c, p);
      if (targets.some((t) => t.r === kingPos.r && t.c === kingPos.c)) {
        return true;
      }
    }
  }
  return false;
}

export function generateLegalMoves(board: XqBoard, side: XqSide): XqMove[] {
  const moves: XqMove[] = [];
  for (let r = 0; r < XQ_ROWS; r++) {
    for (let c = 0; c < XQ_COLS; c++) {
      const p = board[r][c];
      if (!p || p.side !== side) continue;
      const targets = generatePseudoTargets(board, r, c, p);
      for (const to of targets) {
        const nextBoard = applyMoveToBoard(board, { r, c }, to);
        if (!isInCheck(nextBoard, side)) {
          moves.push({
            from: { r, c },
            to,
            piece: p,
            captured: board[to.r][to.c],
            notation: formatNotation({ r, c }, to, p),
          });
        }
      }
    }
  }
  return moves;
}
