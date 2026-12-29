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

export const birdPieces = {
  k: { bird: 0, name: '夜鹭', column: 0, row: 0, rule: '周围一格，留意将军' },
  q: { bird: 23, name: '蓝孔雀', column: 2, row: 0, rule: '直线或斜线，格数不限' },
  b: { bird: 1, name: '红耳鹎', column: 0, row: 1, rule: '斜线移动，格数不限' },
  n: { bird: 3, name: '翠鸟', column: 2, row: 1, rule: '跳日字，可以越子' },
  r: { bird: 5, name: '领角鸮', column: 0, row: 2, rule: '横平竖直，格数不限' },
  p: { bird: 2, name: '八哥', column: 2, row: 2, rule: '直进斜吃，首步可进两格' },
} as const;
export const pieceOrder = ['k', 'q', 'b', 'n', 'r', 'p'] as const;
const values = { k: 0, q: 9, r: 5, n: 3, b: 3, p: 1 };
// Rewards spend like coins, but the best score reflects play. Do not grade
// promotion farming above a clean win. Local two-player records use White.
export function chessPerformance(board: Chess, pos: Position, won: boolean, draw: boolean) {
  const us = pos.mode === 'both' ? 'w' : pos.mode;
  let captured = 0,
    left = 0;
  for (const move of board.history({ verbose: true })) {
    if (move.color === us && move.captured) captured += values[move.captured];
  }
  for (const row of board.board()) for (const p of row) if (p?.color === us) left += values[p.type];
  const material = 5 * Math.min(39, captured) + (won || draw ? 3 * Math.min(39, left) : 0);
  const speed = Math.max(0, 240 - 3 * Math.ceil(pos.moves.length / 2));
  const level = pos.mode === 'both' ? 0 : pos.depth * 300;
  return material + (won ? 1000 + level + speed : draw ? 400 : 0);
}
