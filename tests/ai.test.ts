import { describe, expect, it } from 'vitest';
import {
  analyzeCombo,
  chooseAiMove,
  createInitialGameState,
  decideBid,
  decideDouble,
  gameReducer,
  type Card,
  type Difficulty,
  type GameState,
  type Rank,
  type Suit,
} from '../src/games/doudizhu/engine';

let seq = 0;
function mk(ranks: Rank[]): Card[] {
  const suits: Suit[] = ['spade', 'heart', 'club', 'diamond'];
  const used = new Map<Rank, number>();
  return ranks.map((r) => {
    seq += 1;
    const idx = used.get(r) ?? 0;
    used.set(r, idx + 1);
    return {
      id: `A-${r}-${seq}`,
      rank: r,
      suit: r >= 16 ? 'joker' : suits[idx % 4],
    };
  });
}

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

describe('AI tactics, fairness, and performance budget', () => {
  it('never bombs a teammate holding lead with <= 3 cards', () => {
    const base = createInitialGameState({
      difficulty: 'hard',
      scoringConfig: { baseScore: 20, mode: 'dual' },
    });
    const lastPlay = analyzeCombo(mk([15]))!;
    const state: GameState = {
      ...base,
      phase: 'playing',
      landlordSeat: 1,
      currentSeat: 2,
      lastPlaySeat: 0, // teammate peasant!
      lastPlay,
      hands: [
        mk([4, 5]), // teammate has 2 cards
        mk([6, 7, 8, 9, 10]), // landlord
        mk([8, 8, 8, 8, 16, 17]), // AI peasant holds bomb & rocket
      ],
    };

    expect(chooseAiMove(state, 2, 'hard')).toBeNull();
    expect(chooseAiMove(state, 2, 'medium')).toBeNull();
  });

  it('plays an immediate one-shot winning combo whenever legal', () => {
    const base = createInitialGameState({
      difficulty: 'hard',
      scoringConfig: { baseScore: 20, mode: 'dual' },
    });
    const hand = mk([3, 4, 5, 6, 7]);
    const state: GameState = {
      ...base,
      phase: 'playing',
      landlordSeat: 0,
      currentSeat: 0,
      lastPlay: null,
      lastPlaySeat: null,
      hands: [hand, mk([9, 10]), mk([11, 12])],
    };

    const move = chooseAiMove(state, 0, 'hard');
    expect(move).not.toBeNull();
    expect(move!.length).toBe(5);
  });

  it('completes 30 full Hard-vs-Hard-vs-Hard games with 0 illegal moves and <15ms avg decision time', () => {
    let totalDecisions = 0;
    let totalMs = 0;
    const difficulties: Difficulty[] = ['hard', 'hard', 'hard'];

    for (let g = 0; g < 30; g++) {
      let state = createInitialGameState({
        difficulty: 'hard',
        scoringConfig: { baseScore: 20, mode: 'dual' },
      });
      state = gameReducer(state, {
        type: 'START_MATCH',
        config: {
          difficulty: 'hard',
          scoringConfig: { baseScore: 20, mode: 'dual' },
          startingSeat: (g % 3) as 0 | 1 | 2,
          rng: makeRng(1000 + g * 37),
        },
      });

      let steps = 0;
      while (state.phase !== 'finished' && steps < 300) {
        steps++;
        const seat = state.currentSeat;
        const diff = difficulties[seat];
        const prevPhase = state.phase;
        const prevTurn = state.turnNumber;

        if (state.phase === 'bidding') {
          const bid = decideBid(state, seat, diff);
          const next = gameReducer(state, { type: 'PLACE_BID', seat, score: bid });
          expect(next).not.toBe(state);
          state = next;
        } else if (state.phase === 'doubling') {
          const choice = decideDouble(state, seat, diff);
          const next = gameReducer(state, { type: 'CHOOSE_DOUBLE', seat, choice });
          expect(next).not.toBe(state);
          state = next;
        } else if (state.phase === 'playing') {
          const t0 = performance.now();
          const move = chooseAiMove(state, seat, diff);
          totalMs += performance.now() - t0;
          totalDecisions++;

          const next = move
            ? gameReducer(state, { type: 'PLAY_CARDS', seat, cardIds: move })
            : gameReducer(state, { type: 'PASS_TURN', seat });

          // Illegal move would return identical reference
          expect(next).not.toBe(state);
          if (move) {
            expect(next.turnNumber).toBe(prevTurn + 1);
          } else {
            expect(prevPhase).toBe('playing');
          }
          state = next;
        }
      }

      expect(state.phase).toBe('finished');
      expect(state.settlement).not.toBeNull();
    }

    const avgMs = totalMs / Math.max(1, totalDecisions);
    console.log(
      `AI Benchmark: ${totalDecisions} decisions across 30 Hard games, avg ${avgMs.toFixed(2)}ms/decision`,
    );
    expect(avgMs).toBeLessThan(15);
  });
});
