import { describe, expect, it } from 'vitest';
import {
  canDropRun,
  canPickRun,
  cheatCompleteSpiderRun,
  createSpiderState,
  dealSpiderStock,
  findSpiderHint,
  moveSpiderRun,
  undoSpiderMove,
} from '../src/games/spider/engine/spiderEngine';

describe('Spider Solitaire engine', () => {
  it('conserves exact 104 cards across tableau and stock in 1/2/4-suit modes', () => {
    for (const mode of [1, 2, 4] as const) {
      const s = createSpiderState(mode);
      const total =
        s.tableau.reduce((acc, col) => acc + col.length, 0) +
        s.stock.reduce((acc, row) => acc + row.length, 0);
      expect(total).toBe(104);
      expect(s.tableau).toHaveLength(10);
      expect(s.stock).toHaveLength(5);
    }
  });

  it('validates same-suit descending pickup and rank+1 drop', () => {
    const colA = [
      { id: '1', suit: 0 as const, rank: 8, faceUp: true },
      { id: '2', suit: 0 as const, rank: 7, faceUp: true },
    ];
    const colMix = [
      { id: '1', suit: 0 as const, rank: 8, faceUp: true },
      { id: '2', suit: 1 as const, rank: 7, faceUp: true },
    ];
    expect(canPickRun(colA, 0)).toBe(true);
    expect(canPickRun(colMix, 0)).toBe(false);
    expect(canDropRun([{ id: 't', suit: 1, rank: 9, faceUp: true }], colA)).toBe(true);
    expect(canDropRun([{ id: 't', suit: 1, rank: 10, faceUp: true }], colA)).toBe(false);
    expect(canDropRun([], colA)).toBe(true);
  });

  it('auto-collects K->A same-suit run, supports undo, deal, hint, and cheat complete', () => {
    const s = createSpiderState(1);
    const col0 = Array.from({ length: 12 }, (_, i) => ({
      id: `C-${i}`,
      suit: 0 as const,
      rank: 13 - i,
      faceUp: true,
    }));
    const custom = {
      ...s,
      tableau: s.tableau.map((col, idx) =>
        idx === 0
          ? col0
          : idx === 1
            ? [{ id: 'ACE', suit: 0 as const, rank: 1, faceUp: true }]
            : col,
      ),
    };
    const after = moveSpiderRun(custom, 1, 0, 0);
    expect(after.completedRuns).toHaveLength(1);
    expect(after.score).toBe(custom.score - 1 + 100);
    const undone = undoSpiderMove(after);
    expect(undone.completedRuns).toHaveLength(0);

    const dealt = dealSpiderStock(s);
    expect(dealt.stock).toHaveLength(4);
    expect(findSpiderHint(s) === null || findSpiderHint(s)!.fromCol >= 0).toBe(true);

    const cheated = cheatCompleteSpiderRun(s);
    expect(cheated.completedRuns).toHaveLength(1);
  });
});
