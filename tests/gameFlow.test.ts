import { describe, expect, it } from 'vitest';
import {
  createInitialGameState,
  gameReducer,
  type Card,
  type GameState,
  type Rank,
  type Suit,
} from '../src/games/doudizhu/engine';

function mk(prefix: string, ranks: Rank[]): Card[] {
  const suits: Suit[] = ['spade', 'heart', 'club', 'diamond'];
  const used = new Map<Rank, number>();
  return ranks.map((r) => {
    const i = used.get(r) ?? 0;
    used.set(r, i + 1);
    return { id: `${prefix}-${r}-${i}`, rank: r, suit: r >= 16 ? 'joker' : suits[i % 4] };
  });
}

describe('gameReducer lifecycle', () => {
  it('redeals when all 3 players pass bidding', () => {
    let state = gameReducer(createInitialGameState(), {
      type: 'START_MATCH',
      config: { startingSeat: 0 },
    });
    expect(state.phase).toBe('bidding');
    expect(state.redealCount).toBe(0);

    state = gameReducer(state, { type: 'PLACE_BID', seat: 0, score: 0 });
    state = gameReducer(state, { type: 'PLACE_BID', seat: 1, score: 0 });
    state = gameReducer(state, { type: 'PLACE_BID', seat: 2, score: 0 });

    expect(state.phase).toBe('bidding');
    expect(state.redealCount).toBe(1);
    expect(state.startingBidSeat).toBe(1);
    expect(state.hands[0]).toHaveLength(17);
    expect(state.hands[1]).toHaveLength(17);
    expect(state.hands[2]).toHaveLength(17);
    expect(state.bottomCards).toHaveLength(3);
  });

  it('ends bidding immediately on bid 3, gives 20 cards to landlord, and transitions through doubling', () => {
    let state = gameReducer(createInitialGameState(), {
      type: 'START_MATCH',
      config: { startingSeat: 1 },
    });

    state = gameReducer(state, { type: 'PLACE_BID', seat: 1, score: 3 });
    expect(state.phase).toBe('doubling');
    expect(state.landlordSeat).toBe(1);
    expect(state.highestBid).toBe(3);
    expect(state.hands[1]).toHaveLength(20);

    state = gameReducer(state, { type: 'CHOOSE_DOUBLE', seat: 0, choice: 2 });
    state = gameReducer(state, { type: 'CHOOSE_DOUBLE', seat: 1, choice: 1 });
    state = gameReducer(state, { type: 'CHOOSE_DOUBLE', seat: 2, choice: 4 });
    expect(state.phase).toBe('playing');
    expect(state.currentSeat).toBe(1);
    expect(state.doubleChoices).toEqual([2, 1, 4]);
  });

  it('clears trick after 2 consecutive passes and forbids passing when leading', () => {
    const h0 = mk('P0', [3, 4]);
    const h1 = mk('P1', [5, 6]);
    const h2 = mk('P2', [7, 8]);
    let state: GameState = {
      ...createInitialGameState(),
      phase: 'playing',
      landlordSeat: 0,
      highestBid: 2,
      currentSeat: 0,
      doubleChoices: [1, 1, 1],
      hands: [h0, h1, h2],
    };

    // Cannot pass when leading
    expect(gameReducer(state, { type: 'PASS_TURN', seat: 0 })).toBe(state);

    // Seat 0 plays 3
    state = gameReducer(state, { type: 'PLAY_CARDS', seat: 0, cardIds: [h0[0].id] });
    expect(state.currentSeat).toBe(1);
    // Seat 1 & 2 pass -> trick clears back to seat 0
    state = gameReducer(state, { type: 'PASS_TURN', seat: 1 });
    state = gameReducer(state, { type: 'PASS_TURN', seat: 2 });
    expect(state.lastPlay).toBeNull();
    expect(state.currentSeat).toBe(0);

    // Seat 0 wins with last card -> Spring!
    state = gameReducer(state, { type: 'PLAY_CARDS', seat: 0, cardIds: [h0[1].id] });
    expect(state.phase).toBe('finished');
    expect(state.winnerSeat).toBe(0);
    expect(state.settlement?.breakdown.isSpring).toBe(true);
  });
});
