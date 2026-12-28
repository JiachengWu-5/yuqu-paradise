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
    for (const [i,step] of res.steps.entries()) {
      if (i) expect(step.before).toEqual(res.steps[i-1].after);
      expect(step.before).not.toBe(step.after);
      expect(new Set(step.after.flat().map(c=>c.id)).size).toBe(64);
      expect(step.before[0]).not.toBe(step.after[0]);
    }
    expect(res.steps.reduce((n,s)=>n+s.points,0)).toBe(res.totalPoints);
  });

  it('rejects cells off the board without touching the original grid', () => {
    const b=createMatch3Board();
    expect(resolveMatch3Swap(b,{r:0,c:0},{r:-1,c:0})).toMatchObject({valid:false,board:b,steps:[]});
  });

  it('clears only the selected color and the activated rainbow on direct swap',()=>{
    const b=createMatch3Board();
    b[3][3]={...b[3][3],kind:-1,special:'rainbow'};
    const expected=b[3][4].kind;
    const res=resolveMatch3Swap(b,{r:3,c:3},{r:3,c:4});
    expect(res.steps[0].cleared.length).toBe(b.flat().filter(g=>g.kind===expected).length+1);
    for (const {r,c} of res.steps[0].cleared) expect([expected,-1]).toContain(res.steps[0].before[r][c].kind);
    expect(b[3][3].kind).toBe(-1);
  });

  it('rainbow + rainbow cheat pair clears all 64 tiles at once', () => {
    const board = cheatSpawnRainbowPair(createMatch3Board());
    const res = resolveMatch3Swap(board, { r: 3, c: 3 }, { r: 3, c: 4 });
    expect(res.valid).toBe(true);
    expect(res.steps[0].cleared).toHaveLength(64);
  });
});
