import { describe, expect, it } from 'vitest';
import {
  capacity,
  deal,
  exposed,
  pick,
  provesSolvable,
  shuffleRemaining,
  type Board,
} from '../src/games/trio/engine';

function rng(n: number) {
  return () => (n = (n * 48271) % 2147483647) / 2147483647;
}

describe('鸟了个鸟', () => {
  for (const [index, level] of (['easy', 'medium', 'hard'] as const).entries()) {
    it(level + ' deals complete solvable layouts and honours its hints after changes', () => {
      for (let seed = 1; seed <= 22; seed++) {
        const random = rng(seed * 5933);
        let board: Board = deal(level, random);
        expect(new Set(board.birds).size).toBe([8, 12, 16][index]);
        for (const main of [0, 1, 2]) expect(board.birds).toContain(main);
        expect(board.route.length).toBe([54, 81, 120][index]);
        expect(provesSolvable(board)).toBe(true);
        let moves = 0;
        while (board.route.length) {
          if (moves === 8 || moves === 26) {
            const rem = board.route.map((i) => board.birds[i]).sort();
            const shuffled = shuffleRemaining(board, random);
            expect(shuffled.route.map((i) => shuffled.birds[i]).sort()).toEqual(rem);
            expect(provesSolvable(shuffled)).toBe(true);
            expect(shuffled.tray).toEqual(board.tray);
            board = shuffled;
          }
          const open = board.route.filter((i) => exposed(board, i));
          const i = moves % 2 ? board.route[0] : open[Math.floor(random() * open.length)];
          let result = pick(board, i);
          if (!result.ok) {
            expect(provesSolvable(board)).toBe(true);
            result = pick(board, board.route[0]);
          }
          if (!result.ok) throw Error('No move for ' + seed + ' / ' + moves);
          board = result.next;
          if (board.tray.length >= capacity || !provesSolvable(board))
            throw Error('Invalid move for ' + seed + ' / ' + moves);
          moves++;
        }
        expect(board.matches * 3).toBe(board.tiles.length);
        expect(board.tray).toEqual([]);
        expect(board.shuffles).toBe(0);
      }
    });
  }
  it('never removes a covered tile or creates a losing seventh slot', () => {
    const b = deal('hard', rng(567));
    expect(pick(b, b.tiles.find((tile) => tile.above.length > 0)!.id)).toEqual({
      ok: false,
      reason: 'covered',
    });
    const snapshot = JSON.stringify(b);
    const chosen = b.route[0];
    const seen = b.birds[chosen];
    const result = pick({ ...b, tray: Array.from({ length: 6 }, (_, i) => (seen + i) % 24) }, chosen);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(b)).toBe(snapshot);
  });
});
