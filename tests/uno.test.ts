import { describe, expect, it } from 'vitest';
import {
  canPlayUnoCard,
  chooseUnoAiAction,
  computeUnoSettlement,
  createInitialUnoState,
  createUnoDeck,
  unoCardPoints,
  unoReducer,
  type UnoCard,
} from '../src/games/uno/engine';

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function totalUnoCards(state: ReturnType<typeof createInitialUnoState>): number {
  let n = state.drawPile.length + state.discardPile.length;
  for (let s = 0; s < 4; s++) n += state.hands[s].length;
  return n;
}

describe('official 108-card UNO engine', () => {
  it('creates exactly 108 official cards with correct point values', () => {
    const deck = createUnoDeck();
    expect(deck).toHaveLength(108);
    expect(deck.filter((c) => c.color === 'red')).toHaveLength(25);
    expect(deck.filter((c) => c.color === 'yellow')).toHaveLength(25);
    expect(deck.filter((c) => c.color === 'green')).toHaveLength(25);
    expect(deck.filter((c) => c.color === 'blue')).toHaveLength(25);
    expect(deck.filter((c) => c.value === 'wild')).toHaveLength(4);
    expect(deck.filter((c) => c.value === 'wild4')).toHaveLength(4);

    expect(unoCardPoints({ id: 'a', color: 'red', value: '0' })).toBe(0);
    expect(unoCardPoints({ id: 'b', color: 'blue', value: '9' })).toBe(9);
    expect(unoCardPoints({ id: 'c', color: 'green', value: 'skip' })).toBe(20);
    expect(unoCardPoints({ id: 'd', color: 'yellow', value: 'draw2' })).toBe(20);
    expect(unoCardPoints({ id: 'e', color: 'wild', value: 'wild' })).toBe(50);
    expect(unoCardPoints({ id: 'f', color: 'wild', value: 'wild4' })).toBe(50);
  });

  it('enforces color/value matching and +2/+4 stacking rules', () => {
    const r5: UnoCard = { id: 'r5', color: 'red', value: '5' };
    const b5: UnoCard = { id: 'b5', color: 'blue', value: '5' };
    const g2: UnoCard = { id: 'g2', color: 'green', value: 'draw2' };
    const r2: UnoCard = { id: 'r2', color: 'red', value: 'draw2' };
    const w4: UnoCard = { id: 'w4', color: 'wild', value: 'wild4' };

    expect(canPlayUnoCard(b5, r5, 'red', 0)).toBe(true);
    expect(canPlayUnoCard(g2, r5, 'red', 0)).toBe(false);
    // When +2 is pending: allow +2 or +4, reject number cards
    expect(canPlayUnoCard(b5, r2, 'red', 2)).toBe(false);
    expect(canPlayUnoCard(g2, r2, 'red', 2)).toBe(true);
    expect(canPlayUnoCard(w4, r2, 'red', 2)).toBe(true);
    // When +4 is pending: only +4 can stack
    expect(canPlayUnoCard(g2, w4, 'blue', 4)).toBe(false);
    expect(canPlayUnoCard(w4, w4, 'blue', 4)).toBe(true);
  });

  it('unoFreezeAi blocks AI from playing attack cards and keeps zero-sum scoring', () => {
    const state = {
      ...createInitialUnoState({ difficulty: 'hard', baseScore: 20, cheatMultiplier: 10 }),
      phase: 'playing' as const,
      currentSeat: 1 as const,
      activeColor: 'red' as const,
      discardPile: [{ id: 'top', color: 'red' as const, value: '3' as const }],
      hands: [
        [{ id: 'p0', color: 'blue' as const, value: '1' as const }],
        [
          { id: 'atk1', color: 'red' as const, value: 'draw2' as const },
          { id: 'atk2', color: 'red' as const, value: 'skip' as const },
          { id: 'safe', color: 'red' as const, value: '7' as const },
        ],
        [{ id: 'p2', color: 'wild' as const, value: 'wild4' as const }], // 50 pts
        [{ id: 'p3', color: 'green' as const, value: 'skip' as const }], // 20 pts
      ] as [UnoCard[], UnoCard[], UnoCard[], UnoCard[]],
    };

    const dec = chooseUnoAiAction(state, 1, true);
    expect(dec.type).toBe('play');
    if (dec.type === 'play') expect(dec.cardId).toBe('safe');

    const settlement = computeUnoSettlement(state, 0);
    expect(settlement.seats.reduce((s, x) => s + x.netDelta, 0)).toBe(0);
    // scale = 2, cheat = 10 -> 20x per point; p2 loses 50*20=1000, p3 loses 20*20=400
    expect(settlement.seats[2].netDelta).toBe(-1000);
    expect(settlement.seats[3].netDelta).toBe(-400);
  });

  it('completes 25 full 4-AI Hard UNO games with 108-card conservation and <5ms avg AI decision', () => {
    let decisions = 0;
    let totalMs = 0;

    for (let g = 0; g < 25; g++) {
      let state = unoReducer(
        createInitialUnoState({ difficulty: 'hard', baseScore: 20 }),
        {
          type: 'START_MATCH',
          config: {
            difficulty: 'hard',
            baseScore: 20,
            startingSeat: (g % 4) as 0 | 1 | 2 | 3,
            rng: makeRng(8000 + g * 53),
          },
        },
      );
      expect(totalUnoCards(state)).toBe(108);

      let steps = 0;
      while (state.phase !== 'finished' && steps < 600) {
        steps++;
        const seat = state.currentSeat;
        const t0 = performance.now();
        const dec = chooseUnoAiAction(state, seat, false);
        totalMs += performance.now() - t0;
        decisions++;

        const next =
          dec.type === 'play'
            ? unoReducer(state, {
                type: 'PLAY_CARD',
                seat,
                cardId: dec.cardId,
                chosenColor: dec.chosenColor,
              })
            : dec.type === 'draw'
              ? unoReducer(state, { type: 'DRAW_CARD', seat })
              : unoReducer(state, { type: 'PASS_AFTER_DRAW', seat });
        expect(next).not.toBe(state);
        state = next;
        expect(totalUnoCards(state)).toBe(108);
      }

      expect(state.phase).toBe('finished');
      expect(state.settlement).not.toBeNull();
      expect(state.settlement!.seats.reduce((s, x) => s + x.netDelta, 0)).toBe(0);
    }

    const avgMs = totalMs / Math.max(1, decisions);
    console.log(
      `UNO AI Benchmark: ${decisions} decisions across 25 Hard games, avg ${avgMs.toFixed(3)}ms/decision`,
    );
    expect(avgMs).toBeLessThan(5);
  });
});
