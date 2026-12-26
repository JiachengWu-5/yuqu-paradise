import { describe, expect, it } from 'vitest';
import {
  areKingsFacing,
  chooseXiangqiAiMove,
  createEmptyBoard,
  createInitialBoard,
  createInitialXiangqiState,
  generateLegalMoves,
  isInCheck,
  xiangqiReducer,
  type XqPiece,
  type XqSide,
} from '../src/games/xiangqi/engine';

let seq = 0;
function pc(side: XqSide, type: XqPiece['type']): XqPiece {
  seq += 1;
  return { id: `XP-${side}-${type}-${seq}`, side, type };
}

describe('Chinese Chess (Xiangqi) rules & AI', () => {
  it('sets up exact 32 pieces and allows standard opening moves', () => {
    const board = createInitialBoard();
    let count = 0;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) if (board[r][c]) count++;
    }
    expect(count).toBe(32);
    expect(isInCheck(board, 'red')).toBe(false);
    expect(isInCheck(board, 'black')).toBe(false);
    const redMoves = generateLegalMoves(board, 'red');
    // Standard Xiangqi opening has exactly 44 legal moves for Red!
    expect(redMoves).toHaveLength(44);
  });

  it('enforces 蹩马腿 (horse leg blocking), 塞象眼 (elephant eye blocking), and river limit', () => {
    const b = createEmptyBoard();
    b[9][4] = pc('red', 'king');
    b[0][3] = pc('black', 'king');
    b[7][4] = pc('red', 'horse');
    b[6][4] = pc('red', 'soldier'); // blocks upward horse moves!
    const horseMoves = generateLegalMoves(b, 'red').filter(
      (m) => m.from.r === 7 && m.from.c === 4,
    );
    expect(horseMoves.some((m) => m.to.r === 5 && m.to.c === 3)).toBe(false);
    expect(horseMoves.some((m) => m.to.r === 5 && m.to.c === 5)).toBe(false);
    expect(horseMoves.some((m) => m.to.r === 6 && m.to.c === 2)).toBe(true);

    // Elephant at (5,6) cannot cross river to row 3, and blocked eye at (6,7) stops (7,8) while (7,4) is occupied by horse
    const b2 = createEmptyBoard();
    b2[9][4] = pc('red', 'king');
    b2[0][3] = pc('black', 'king');
    b2[5][2] = pc('red', 'elephant');
    b2[6][1] = pc('red', 'soldier'); // blocks eye to (7,0)
    const eleMoves = generateLegalMoves(b2, 'red').filter(
      (m) => m.from.r === 5 && m.from.c === 2,
    );
    expect(eleMoves.some((m) => m.to.r < 5)).toBe(false);
    expect(eleMoves.some((m) => m.to.r === 7 && m.to.c === 0)).toBe(false);
    expect(eleMoves.some((m) => m.to.r === 7 && m.to.c === 4)).toBe(true);
  });

  it('enforces cannon screen capture, soldier river crossing, and flying general rule', () => {
    const b = createEmptyBoard();
    b[9][4] = pc('red', 'king');
    b[0][4] = pc('black', 'king');
    b[5][4] = pc('red', 'chariot'); // only blocker between kings!

    expect(areKingsFacing(b)).toBe(false);
    // Red chariot MUST stay on file 4 (otherwise kings face each other!)
    const chariotMoves = generateLegalMoves(b, 'red').filter(
      (m) => m.from.r === 5 && m.from.c === 4,
    );
    expect(chariotMoves.every((m) => m.to.c === 4)).toBe(true);

    // Cannon jump capture
    b[7][1] = pc('red', 'cannon');
    b[4][1] = pc('black', 'soldier'); // screen
    b[2][1] = pc('black', 'horse'); // valid target behind screen
    const cannonMoves = generateLegalMoves(b, 'red').filter(
      (m) => m.from.r === 7 && m.from.c === 1,
    );
    expect(cannonMoves.some((m) => m.to.r === 4 && m.to.c === 1)).toBe(false); // cannot capture screen directly
    expect(cannonMoves.some((m) => m.to.r === 2 && m.to.c === 1)).toBe(true); // can capture behind screen!

    // Soldier crossed river can move sideways or forward, never backward
    b[4][6] = pc('red', 'soldier');
    const sMoves = generateLegalMoves(b, 'red').filter(
      (m) => m.from.r === 4 && m.from.c === 6,
    );
    expect(sMoves.map((m) => `${m.to.r},${m.to.c}`).sort()).toEqual([
      '3,6',
      '4,5',
      '4,7',
    ]);
  });

  it('xqFreezeAi refuses to capture Red major pieces or check Red king', () => {
    const b = createEmptyBoard();
    b[9][4] = pc('red', 'king');
    b[0][3] = pc('black', 'king');
    b[2][4] = pc('black', 'chariot');
    b[5][4] = pc('red', 'chariot'); // exposed Red chariot!
    const mv = chooseXiangqiAiMove(
      { board: b, difficulty: 'hard' },
      'black',
      { freezeAi: true },
    );
    expect(mv).not.toBeNull();
    expect(mv!.captured?.type).not.toBe('chariot');
  });

  it('completes 10 AI-vs-AI Xiangqi games with 0 illegal moves and fast avg move time', () => {
    let movesCount = 0;
    let totalMs = 0;

    for (let g = 0; g < 10; g++) {
      let state = xiangqiReducer(
        createInitialXiangqiState({ difficulty: 'medium', baseScore: 20 }),
        { type: 'START_MATCH', config: { difficulty: 'medium', baseScore: 20 } },
      );

      let plies = 0;
      while (state.phase === 'playing' && plies < 45) {
        plies++;
        const t0 = performance.now();
        const mv = chooseXiangqiAiMove(state, state.turn, { timeBudgetMs: 15 });
        totalMs += performance.now() - t0;
        movesCount++;
        expect(mv).not.toBeNull();
        const next = xiangqiReducer(state, {
          type: 'MAKE_MOVE',
          from: mv!.from,
          to: mv!.to,
        });
        expect(next).not.toBe(state);
        state = next;
      }
    }

    const avgMs = totalMs / Math.max(1, movesCount);
    console.log(
      `Xiangqi AI Benchmark: ${movesCount} moves across 10 Medium games, avg ${avgMs.toFixed(2)}ms/move`,
    );
    expect(avgMs).toBeLessThan(30);
  });
});
