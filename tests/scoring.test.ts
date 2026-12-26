import { describe, expect, it } from 'vitest';
import {
  analyzeCombo,
  computeSettlement,
  createInitialGameState,
  getComboActionBonus,
  type Card,
  type GameState,
  type Rank,
  type Suit,
} from '../src/games/doudizhu/engine';

function mk(ranks: Rank[]): Card[] {
  const suits: Suit[] = ['spade', 'heart', 'club', 'diamond'];
  const count = new Map<Rank, number>();
  return ranks.map((r) => {
    const i = count.get(r) ?? 0;
    count.set(r, i + 1);
    return { id: `S-${r}-${i}`, rank: r, suit: r >= 16 ? 'joker' : suits[i % 4] };
  });
}

describe('dual-track scoring and multiplier math', () => {
  it('computes exact action bonuses for every combo family', () => {
    expect(getComboActionBonus(analyzeCombo(mk([5]))!)).toBe(0);
    expect(getComboActionBonus(analyzeCombo(mk([5, 5]))!)).toBe(0);
    expect(getComboActionBonus(analyzeCombo(mk([5, 5, 5]))!)).toBe(0);
    expect(getComboActionBonus(analyzeCombo(mk([7, 7, 7, 3]))!)).toBe(5);
    expect(getComboActionBonus(analyzeCombo(mk([7, 7, 7, 3, 3]))!)).toBe(8);
    expect(getComboActionBonus(analyzeCombo(mk([3, 4, 5, 6, 7]))!)).toBe(10);
    expect(getComboActionBonus(analyzeCombo(mk([3, 4, 5, 6, 7, 8, 9]))!)).toBe(16);
    expect(getComboActionBonus(analyzeCombo(mk([3, 3, 4, 4, 5, 5]))!)).toBe(15);
    expect(getComboActionBonus(analyzeCombo(mk([3, 3, 4, 4, 5, 5, 6, 6]))!)).toBe(20);
    expect(getComboActionBonus(analyzeCombo(mk([9, 9, 9, 9, 3, 4]))!)).toBe(20);
    expect(getComboActionBonus(analyzeCombo(mk([9, 9, 9, 9, 3, 3, 4, 4]))!)).toBe(25);
    expect(getComboActionBonus(analyzeCombo(mk([5, 5, 5, 6, 6, 6]))!)).toBe(30);
    expect(getComboActionBonus(analyzeCombo(mk([5, 5, 5, 6, 6, 6, 7, 7, 7]))!)).toBe(40);
    expect(getComboActionBonus(analyzeCombo(mk([8, 8, 8, 8]))!)).toBe(50);
    expect(getComboActionBonus(analyzeCombo(mk([16, 17]))!)).toBe(80);
  });

  it('keeps classic multiplier deltas strictly zero-sum with bombs, rockets, spring, and doubles', () => {
    const base: GameState = {
      ...createInitialGameState({
        difficulty: 'medium',
        scoringConfig: { baseScore: 20, mode: 'dual' },
      }),
      phase: 'playing',
      landlordSeat: 1,
      highestBid: 3,
      doubleChoices: [2, 2, 4], // seat0=×2, landlord(seat1)=×2, seat2=×4
      bombCount: 1, // ×2
      rocketCount: 1, // ×2
      landlordPlayCount: 4,
      peasantPlayCount: 0, // Spring ×2!
      actionBonusEvents: [
        { seat: 1, comboType: 'bomb', label: '炸弹 8', points: 50, turnNumber: 2 },
        { seat: 1, comboType: 'rocket', label: '王炸', points: 80, turnNumber: 3 },
      ],
    };

    const s = computeSettlement(base, 1);
    // tableMultiplier = 3 * 2 * 2 * 2 = 24
    expect(s.breakdown.isSpring).toBe(true);
    expect(s.breakdown.tableMultiplier).toBe(24);
    // seat 0: pairMult = 24 * 2 * 2 = 96 -> -1920
    expect(s.seats[0].classicDelta).toBe(-20 * 96);
    // seat 2: pairMult = 24 * 2 * 4 = 192 -> -3840
    expect(s.seats[2].classicDelta).toBe(-20 * 192);
    // landlord (seat 1): +5760 classic + 130 action bonus
    expect(s.seats[1].classicDelta).toBe(20 * (96 + 192));
    expect(
      s.seats[0].classicDelta + s.seats[1].classicDelta + s.seats[2].classicDelta,
    ).toBe(0);
    expect(s.seats[1].comboBonusDelta).toBe(130);
    expect(s.seats[1].netDelta).toBe(20 * (96 + 192) + 130);
  });

  it('zeros out action bonuses in classic scoring mode and detects anti-spring', () => {
    const base: GameState = {
      ...createInitialGameState({
        difficulty: 'medium',
        scoringConfig: { baseScore: 10, mode: 'classic' },
      }),
      phase: 'playing',
      landlordSeat: 0,
      highestBid: 2,
      doubleChoices: [1, 1, 1],
      landlordPlayCount: 1, // Anti-spring when peasants win!
      peasantPlayCount: 3,
      actionBonusEvents: [
        { seat: 1, comboType: 'straight', label: '5连顺', points: 10, turnNumber: 2 },
      ],
    };

    const s = computeSettlement(base, 1);
    expect(s.breakdown.isAntiSpring).toBe(true);
    expect(s.breakdown.tableMultiplier).toBe(4); // bid 2 * anti-spring 2
    expect(s.seats[1].comboBonusDelta).toBe(0);
    expect(s.seats[1].netDelta).toBe(40);
    expect(s.seats[2].netDelta).toBe(40);
    expect(s.seats[0].netDelta).toBe(-80);
  });
});
