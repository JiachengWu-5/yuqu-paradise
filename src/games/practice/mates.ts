import { createEmptyBoard } from '../xiangqi/engine/board';
import { applyMoveToBoard, generateLegalMoves, isInCheck } from '../xiangqi/engine/rules';
import type { XqBoard, XqMove, XqPieceType, XqPos } from '../xiangqi/engine/types';

const mapping: Record<string, XqPieceType> = {
  p: 'soldier',
  b: 'elephant',
  e: 'elephant',
  n: 'horse',
  h: 'horse',
  c: 'cannon',
  k: 'king',
  a: 'advisor',
  r: 'chariot',
};
export function fromFen(fen: string) {
  const board = createEmptyBoard();
  const ranks = fen.split(' ')[0].split('/');
  if (ranks.length !== 10) throw Error('invalid board');
  ranks.forEach((line, r) => {
    let c = 0;
    for (const p of line) {
      if (/^[1-9]$/.test(p)) {
        c += Number(p);
        continue;
      }
      const type = mapping[p.toLowerCase()];
      if (!type) throw Error('invalid piece ' + p);
      board[r][c] = { type, id: p + r + c, side: p === p.toUpperCase() ? 'red' : 'black' };
      c++;
    }
    if (c !== 9) throw Error('invalid rank');
  });
  return board;
}
export const pos = (sq: XqPos) => String.fromCharCode(97 + sq.c) + (9 - sq.r);
export const code = (move: XqMove) => pos(move.from) + pos(move.to);
export const played = (b: XqBoard, m: XqMove) => applyMoveToBoard(b, m.from, m.to);
export type Proof = { [red: string]: { [black: string]: Proof } };
export type Ancient = { id: number; name: string; fen: string; n: number; url: string; proof: Proof };
export function forcedChecks(board: XqBoard, limit: number, maxNodes = 50000): Proof {
  // Every red move in the puzzle must check. All legal black replies must have a continuation.
  let nodes = 0;
  const memo = new Map<string, Proof>();
  const visit = (b: XqBoard, rounds: number) => {
    if (++nodes > maxNodes) throw Error('node limit');
    const stamp = rounds + ':' + b.map((line) => line.map((p) => p?.id ?? '_').join('')).join('/');
    const cached = memo.get(stamp);
    if (cached) return cached;
    const tree: Proof = {};
    for (const m of generateLegalMoves(b, 'red')) {
      const next = played(b, m);
      if (!isInCheck(next, 'black')) continue;
      const replies = generateLegalMoves(next, 'black');
      if (rounds === 1 && replies.length) continue;
      const branch: Record<string, Proof> = {};
      let valid = true;
      for (const reply of replies) {
        const sub = visit(played(next, reply), rounds - 1);
        if (!Object.keys(sub).length) {
          valid = false;
          break;
        }
        branch[code(reply)] = sub;
      }
      if (valid) tree[code(m)] = branch;
    }
    memo.set(stamp, tree);
    return tree;
  };
  return visit(board, limit);
}
export function longest(tree: Proof): number {
  const paths = Object.values(tree);
  return paths.length
    ? Math.min(...paths.map((branch) => 1 + Math.max(0, ...Object.values(branch).map(longest))))
    : 0;
}
