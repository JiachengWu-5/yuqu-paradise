import { describe, it, expect } from 'vitest';
import { Chess } from 'chess.js';
import { chessResult, initial, restoreChess, undoTurn, replay, type Ply } from '../src/games/chess/game';
import { advise } from '../src/games/chess/adviser';

describe('国际象棋', () => {
  it('保留兵的过路权，与悔棋一致', () => {
    const moves: Ply[] = [
      { from: 'e2', to: 'e4' },
      { from: 'a7', to: 'a6' },
      { from: 'e4', to: 'e5' },
      { from: 'd7', to: 'd5' },
    ];
    const saved = restoreChess({ ...initial(), moves });
    const board = replay(saved!.moves);
    expect(board.move('exd6').isEnPassant()).toBe(true);
    expect(board.get('d5')).toBeUndefined();
    expect(undoTurn(saved!).moves.length).toBe(2);
    expect(undoTurn({ ...saved!, mode: 'both' }).moves.length).toBe(3);
    expect(restoreChess({ ...saved, moves: [...moves, { from: 'e5', to: 'a8' }] })).toBeNull();
  });
  it('易位、四种升变及王不能通过受攻击格', () => {
    const b = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    b.move('O-O');
    expect(b.get('f1')?.type).toBe('r');
    expect(new Chess('4kr2/8/8/8/8/8/8/4K2R w K - 0 1').moves()).not.toContain('O-O');
    const p = new Chess('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    expect(p.moves({ square: 'a7' })).toHaveLength(4);
  });
  it('检验三次重复，逼和，子力不足和将杀', () => {
    const b = new Chess();
    for (let n = 0; n < 2; n++) for (const m of ['Nf3', 'Nf6', 'Ng1', 'Ng8']) b.move(m);
    expect(chessResult(b)).toContain('重复');
    expect(chessResult(new Chess('k7/2Q5/2K5/8/8/8/8/8 b - - 0 1'))).toContain('逼和');
    expect(chessResult(new Chess('k7/8/2K5/8/8/8/8/8 b - - 0 1'))).toContain('不足');
    const game = new Chess();
    for (const m of ['f3', 'e5', 'g4']) game.move(m);
    const choice = advise(game.fen(), 1, 500, () => 0.5);
    game.move(choice!);
    expect(chessResult(game)).toBe('黑方将杀');
    expect(advise(game.fen(), 1)).toBeNull();
  });
});
