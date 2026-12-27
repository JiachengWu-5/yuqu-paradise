import { describe, expect, it } from 'vitest';
import {
  cheatSpawnRainbowPair,
  createMatch3Board,
  findMatches,
  findValidMoves,
  M3_COLS,
  M3_ROWS,
  resolveMatch3Swap,
} from '../src/games/match3/engine/match3Engine';

describe('Match-3 engine', () => {
  it('generates 8x8 board with zero initial matches and >=1 valid move', () => {
    for (let i = 0; i < 8; i++) {
      const board = createMatch3Board();
      expect(board).toHaveLength(M3_ROWS);
      expect(board[0]).toHaveLength(M3_COLS);
      expect(findMatches(board)).toHaveLength(0);
      expect(findValidMoves(board).length).toBeGreaterThan(0);
    }
  });

  it('resolves valid swap with cascading refill and rejects non-adjacent or useless swap', () => {
    const board = createMatch3Board();
    const moves = findValidMoves(board);
    expect(moves.length).toBeGreaterThan(0);
    const bad = resolveMatch3Swap(board, { r: 0, c: 0 }, { r: 0, c: 3 });
    expect(bad.valid).toBe(false);

    const res = resolveMatch3Swap(board, moves[0].a, moves[0].b);
    expect(res.valid).toBe(true);
    expect(res.totalPoints).toBeGreaterThan(0);
    expect(res.maxCombo).toBeGreaterThanOrEqual(1);
    expect(res.board.flat()).toHaveLength(64);
  });

  it('rainbow + rainbow cheat pair clears all 64 tiles at once', () => {
    const board = cheatSpawnRainbowPair(createMatch3Board());
    const res = resolveMatch3Swap(board, { r: 3, c: 3 }, { r: 3, c: 4 });
    expect(res.valid).toBe(true);
    expect(res.steps[0].cleared).toHaveLength(64);
  });
});
