import { Chess, type Move } from 'chess.js';
import type { Ply } from './game';
const values = { k: 0, q: 925, r: 500, b: 337, n: 320, p: 100 };
function evaluate(board: Chess) {
  let score = 0;
  for (const line of board.board())
    for (const p of line) {
      if (!p) continue;
      const x = p.square.charCodeAt(0) - 97,
        y = Number(p.square[1]) - 1;
      const forward = p.color === 'w' ? y : 7 - y;
      const center = 7 - Math.abs(x - 3.5) - Math.abs(y - 3.5);
      const positional =
        p.type === 'p'
          ? forward * 6 + center * 4
          : p.type === 'n'
            ? center * 9 - 24
            : p.type === 'b'
              ? center * 5
              : p.type === 'k'
                ? forward === 0 && (x === 6 || x === 2)
                  ? 45
                  : -5 * forward
                : p.type === 'r'
                  ? forward * 2
                  : center;
      score += (p.color === 'w' ? 1 : -1) * (values[p.type] + positional);
    }
  return board.turn() === 'w' ? score : -score;
}
function order(m: Move) {
  return (
    (m.san.endsWith('#') ? 1e5 : m.san.endsWith('+') ? 150 : 0) +
    (m.captured ? values[m.captured] * 10 - values[m.piece] : 0) +
    (m.promotion ? values[m.promotion] * 9 : 0)
  );
}
// Iterative deepening on a dedicated worker keeps taps and panel animations responsive.
export function advise(
  fen: string,
  level: number,
  budget = [180, 470, 1400][level],
  random = Math.random,
): Ply | null {
  const board = new Chess(fen);
  const stop = performance.now() + budget;
  const moves = () => board.moves({ verbose: true }).sort((a, b) => order(b) - order(a));
  const root = moves();
  if (!root.length) return null;
  const halt = {};
  function search(depth: number, alpha: number, beta: number, ply: number): number {
    if (performance.now() > stop) throw halt;
    if (!depth && !board.isCheck()) return evaluate(board);
    const legal = moves();
    if (!legal.length) return board.isCheck() ? -50000 + ply : 0;
    if (!depth) return evaluate(board) - 25;
    if (board.isDrawByFiftyMoves() || board.isInsufficientMaterial()) return 0;
    for (const move of legal) {
      board.move(move);
      const v = -search(depth - 1, -beta, -alpha, ply + 1);
      board.undo();
      alpha = Math.max(v, alpha);
      if (alpha >= beta) break;
    }
    return alpha;
  }
  let best = root[0];
  for (let depth = 1; depth <= [1, 2, 4][level]; depth++) {
    try {
      let score = -1e6,
        candidate = best;
      for (const move of root) {
        board.move(move);
        const jitter = (random() - 0.5) * [160, 22, 3][level];
        const value = -search(depth - 1, -1e6, -score + jitter, 1) + jitter;
        board.undo();
        if (value > score) {
          score = value;
          candidate = move;
        }
      }
      best = candidate;
      if (score > 49000) break;
      root.splice(root.indexOf(best), 1);
      root.unshift(best);
    } catch (e) {
      if (e !== halt) throw e;
      break;
    }
  }
  return { from: best.from, to: best.to, promotion: best.promotion };
}
