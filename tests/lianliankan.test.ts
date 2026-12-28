import { describe, expect, it, vi } from 'vitest';
import {
  cheatClearLlkPairs,
  countRemainingTiles,
  createLlkGrid,
  findAnyLlkPair,
  findLinkPath,
  removeLlkPair, shuffleLlkGrid,
} from '../src/games/lianliankan/engine/llkEngine';

describe('Lianliankan <=2-turn BFS engine', () => {
  it('finds 0-turn, 1-turn, 2-turn, and outer-rim paths and rejects 3-turn blocks', () => {
    // 0-turn adjacent
    const g0 = [
      [1, 1, 0],
      [0, 0, 0],
    ];
    const p0 = findLinkPath(g0, { r: 0, c: 0 }, { r: 0, c: 1 });
    expect(p0).not.toBeNull();
    expect(p0!.length).toBe(2);

    // 1-turn L shape
    const g1 = [
      [1, 2, 0],
      [0, 1, 0],
    ];
    const p1 = findLinkPath(g1, { r: 0, c: 0 }, { r: 1, c: 1 });
    expect(p1).not.toBeNull();
    expect(p1!.length).toBe(3);

    // Outer-rim U shape (2 turns via row -1!)
    const g2 = [
      [1, 2, 1],
      [2, 2, 2],
    ];
    const p2 = findLinkPath(g2, { r: 0, c: 0 }, { r: 0, c: 2 });
    expect(p2).not.toBeNull();
    expect(p2!.length).toBe(4);
    expect(p2!.some((pt) => pt.r === -1)).toBe(true);

    // Completely boxed tile -> no path
    const gBlock = [
      [2, 2, 2, 0],
      [2, 1, 2, 1],
      [2, 2, 2, 0],
    ];
    expect(findLinkPath(gBlock, { r: 1, c: 1 }, { r: 1, c: 3 })).toBeNull();
  });

  it('preserves tiles and opens an outside path when every random reshuffle fails',()=>{
    const grid=[[1,2],[2,1]];
    expect(findAnyLlkPair(grid)).toBeNull();
    const fixed=vi.spyOn(Math,'random').mockReturnValue(.999);
    try {
      const shuffled=shuffleLlkGrid(grid);
      expect(shuffled.flat().sort()).toEqual([1,1,2,2]);
      expect(findAnyLlkPair(shuffled)).not.toBeNull();
      expect(grid).toEqual([[1,2],[2,1]]);
    } finally { fixed.mockRestore(); }
  });

  it('creates balanced solvable boards and supports pair removal & cheat clear', () => {
    const grid = createLlkGrid('medium');
    expect(countRemainingTiles(grid)).toBe(96);
    const pair = findAnyLlkPair(grid);
    expect(pair).not.toBeNull();
    const after = removeLlkPair(grid, pair!.a, pair!.b, 'down');
    expect(countRemainingTiles(after)).toBe(94);

    const cheated = cheatClearLlkPairs(after, 3, 'static');
    expect(cheated.cleared).toBe(3);
    expect(countRemainingTiles(cheated.grid)).toBe(88);
  });
});
