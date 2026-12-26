import { describe, expect, it } from 'vitest';
import {
  analyzeAllCombos,
  analyzeCombo,
  canBeat,
  findAllBeatingPlays,
  findHintPlays,
  type Card,
  type Rank,
  type Suit,
} from '../src/games/doudizhu/engine';

let seq = 0;
function card(rank: Rank, suit: Suit = 'spade'): Card {
  seq += 1;
  return { id: `T-${rank}-${suit}-${seq}`, rank, suit: rank >= 16 ? 'joker' : suit };
}

function makeCards(ranks: Rank[]): Card[] {
  const suits: Suit[] = ['spade', 'heart', 'club', 'diamond'];
  const used = new Map<Rank, number>();
  return ranks.map((r) => {
    const idx = used.get(r) ?? 0;
    used.set(r, idx + 1);
    return card(r, r >= 16 ? 'joker' : suits[idx % 4]);
  });
}

describe('combo analysis & beating rules', () => {
  it('recognizes all 14 combo types accurately', () => {
    expect(analyzeCombo(makeCards([3]))?.type).toBe('single');
    expect(analyzeCombo(makeCards([5, 5]))?.type).toBe('pair');
    expect(analyzeCombo(makeCards([7, 7, 7]))?.type).toBe('triple');
    expect(analyzeCombo(makeCards([8, 8, 8, 4]))?.type).toBe('triple_single');
    expect(analyzeCombo(makeCards([9, 9, 9, 6, 6]))?.type).toBe('triple_pair');
    expect(analyzeCombo(makeCards([3, 4, 5, 6, 7]))?.type).toBe('straight');
    expect(analyzeCombo(makeCards([3, 3, 4, 4, 5, 5]))?.type).toBe('double_straight');
    expect(analyzeCombo(makeCards([6, 6, 6, 7, 7, 7]))?.type).toBe('airplane');
    expect(analyzeCombo(makeCards([6, 6, 6, 7, 7, 7, 3, 4]))?.type).toBe('airplane_single');
    expect(analyzeCombo(makeCards([6, 6, 6, 7, 7, 7, 3, 3, 4, 4]))?.type).toBe('airplane_pair');
    expect(analyzeCombo(makeCards([9, 9, 9, 9, 3, 4]))?.type).toBe('quad_single');
    expect(analyzeCombo(makeCards([9, 9, 9, 9, 3, 3]))?.type).toBe('quad_single');
    expect(analyzeCombo(makeCards([9, 9, 9, 9, 3, 3, 4, 4]))?.type).toBe('quad_pair');
    expect(analyzeCombo(makeCards([10, 10, 10, 10]))?.type).toBe('bomb');
    expect(analyzeCombo(makeCards([16, 17]))?.type).toBe('rocket');
  });

  it('rejects 2 and jokers in straights, double straights, and airplanes', () => {
    expect(analyzeCombo(makeCards([11, 12, 13, 14, 15]))).toBeNull();
    expect(analyzeCombo(makeCards([13, 13, 14, 14, 15, 15]))).toBeNull();
    expect(analyzeCombo(makeCards([14, 14, 14, 15, 15, 15]))).toBeNull();
    expect(analyzeCombo(makeCards([12, 13, 14, 15, 16]))).toBeNull();
  });

  it('handles ambiguous 333444555666 as pure 4-airplane AND as 3-airplane+3-singles', () => {
    const cards = makeCards([3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6]);
    const all = analyzeAllCombos(cards);
    expect(all.some((c) => c.type === 'airplane' && c.chainLen === 4)).toBe(true);
    expect(
      all.some((c) => c.type === 'airplane_single' && c.chainLen === 3 && c.mainRank === 6),
    ).toBe(true);

    // Leading prefers canonical pure airplane
    expect(analyzeCombo(cards, null)?.type).toBe('airplane');

    // When beating 333444555+7,8,9, accepts 3-airplane + 3-singles!
    const target = analyzeCombo(makeCards([3, 3, 3, 4, 4, 4, 5, 5, 5, 7, 8, 9]))!;
    const beat = analyzeCombo(cards, target);
    expect(beat?.type).toBe('airplane_single');
    expect(beat?.chainLen).toBe(3);
    expect(beat?.mainRank).toBe(6);
  });

  it('enforces bomb / rocket / quad_single beating hierarchy', () => {
    const straight = analyzeCombo(makeCards([3, 4, 5, 6, 7]))!;
    const quadSingle = analyzeCombo(makeCards([15, 15, 15, 15, 3, 4]))!;
    const bomb5 = analyzeCombo(makeCards([5, 5, 5, 5]))!;
    const bombK = analyzeCombo(makeCards([13, 13, 13, 13]))!;
    const rocket = analyzeCombo(makeCards([16, 17]))!;

    expect(canBeat(quadSingle, straight)).toBe(false);
    expect(canBeat(bomb5, straight)).toBe(true);
    expect(canBeat(bomb5, quadSingle)).toBe(true);
    expect(canBeat(bombK, bomb5)).toBe(true);
    expect(canBeat(bomb5, bombK)).toBe(false);
    expect(canBeat(rocket, bombK)).toBe(true);
    expect(canBeat(bombK, rocket)).toBe(false);
  });

  it('findAllBeatingPlays and findHintPlays always return strictly legal plays', () => {
    const hand = makeCards([3, 4, 5, 6, 7, 8, 9, 9, 9, 9, 11, 11, 15, 16, 17]);
    const target = analyzeCombo(makeCards([4, 5, 6, 7, 8]))!;
    const beating = findAllBeatingPlays(hand, target);
    expect(beating.length).toBeGreaterThanOrEqual(3); // 5-9 straight, 9 bomb, rocket
    for (const play of beating) {
      expect(canBeat(play, target)).toBe(true);
      expect(analyzeCombo(play.cards, target)).not.toBeNull();
    }

    const hints = findHintPlays(hand, null);
    expect(hints.length).toBeGreaterThan(0);
    for (const h of hints) {
      expect(analyzeCombo(h.cards, null)).not.toBeNull();
    }
  });
});
