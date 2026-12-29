import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js';

export const chessKey = 'yuqu.chess.1';
export const cn = { p: '兵', n: '马', b: '象', r: '车', q: '后', k: '王' };
export const chessLevels = ['雏鸟', '林间棋手', '远山棋士'];
export type ChessMode = Color | 'both';
export type Ply = { from: Square; to: Square; promotion?: PieceSymbol };
export type Position = { mode: ChessMode; depth: number; moves: Ply[] };
export const initial = (mode: ChessMode = 'w', depth = 1): Position => ({ mode, depth, moves: [] });
export function replay(moves: Ply[]) {
  const board = new Chess();
  for (const move of moves) board.move(move);
  return board;
}
export function chessResult(board: Chess) {
  if (board.isCheckmate()) return board.turn() === 'w' ? '黑方将杀' : '白方将杀';
  if (board.isStalemate()) return '逼和 · 无子可动';
  if (board.isInsufficientMaterial()) return '和棋 · 子力不足';
  if (board.isThreefoldRepetition()) return '和棋 · 三次重复';
  if (board.isDrawByFiftyMoves()) return '和棋 · 五十回合';
  return '';
}
export function restoreChess(value: unknown): Position | null {
  try {
    if (!value || typeof value !== 'object') return null;
    const { mode, depth, moves } = value as Position;
    if (
      !['w', 'b', 'both'].includes(mode) ||
      ![0, 1, 2].includes(depth) ||
      !Array.isArray(moves) ||
      moves.length > 3000
    )
      return null;
    const board = new Chess();
    for (const m of moves) {
      if (!m || typeof m !== 'object' || board.isGameOver()) return null;
      board.move({ from: m.from, to: m.to, promotion: m.promotion });
    }
    return board.isGameOver() ? null : { mode, depth, moves };
  } catch {
    return null;
  }
}
export function loadChess() {
  try {
    return restoreChess(JSON.parse(localStorage.getItem(chessKey) ?? 'null'));
  } catch {
    return null;
  }
}
export function undoTurn(p: Position): Position {
  const n = p.moves.length;
  if (!n || (n === 1 && p.mode === 'b')) return p;
  const remove = p.mode === 'both' || (n % 2 === 0 ? 'w' : 'b') !== p.mode ? 1 : 2;
  return { ...p, moves: p.moves.slice(0, -remove) };
}
