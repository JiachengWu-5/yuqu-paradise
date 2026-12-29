import { describe, expect, it } from 'vitest';
import {
  banners,
  buy,
  claim,
  capacity,
  deployed,
  flock,
  focusOf,
  maxCost,
  outcome,
  refresh,
  settleRound,
  startRookery,
  swap,
  synergy,
  validRookery,
  FIELD,
} from '../src/games/rookery/game';
import { makeArena, stepArena } from '../src/games/rookery/battle';
import { habitats } from '../src/games/birds/species';
describe('百鸟布阵', () => {
  it('随机 D 独立于阵容，阵营 D 保 3 张本阵营并提供合成材料', () => {
    const seen = new Set<number>();
    for (let n = 0; n < 500; n++) {
      const s = startRookery(1, 1210323 * n);
      s.level = 7;
      s.focus = n % 6;
      const owned = habitats[s.focus].birds.at(-1)!;
      s.slots[0] = { bird: owned, rank: 1 };
      const randomA = structuredClone(s),
        randomB = structuredClone(s);
      randomB.slots[0] = null;
      randomB.focus = (s.focus + 3) % 6;
      expect(refresh(s, 'camp')).toBe(true);
      expect(s.shop).toContain(owned);
      expect(s.shop.filter((i) => flock[i].habitat === s.focus).length).toBeGreaterThanOrEqual(3);
      refresh(randomA, 'random');
      refresh(randomB, 'random');
      expect(randomA.shop).toEqual(randomB.shop);
      expect(randomA.gold).toBe(s.gold + 1);
      randomB.shop.forEach((i) => seen.add(i));
    }
    expect(seen.size).toBe(72);
  });
  it('满仓仍可购买触发连锁三星，自动沿用场上位置', () => {
    const s = startRookery(1, 83);
    [0, 1, FIELD, FIELD + 1].forEach((i, k) => (s.slots[i] = { bird: 0, rank: k < 2 ? 2 : 1 }));
    for (let k = 2; k < 6; k++) s.slots[FIELD + k] = { bird: k, rank: 1 };
    s.shop[0] = 0;
    expect(buy(s, 0)).toBe(0);
    expect(s.slots[0]).toEqual({ bird: 0, rank: 3 });
    expect(deployed(s)).toHaveLength(1);
    expect(s.slots.filter(Boolean).length).toBe(5);
  });
  it('同名只记一次，六个阵营的大盟约都在战斗中兑现', () => {
    for (const [i, h] of habitats.entries()) {
      const s = startRookery(1, 3);
      s.round = 8;
      s.level = 6;
      for (let k = 0; k < 5; k++) s.slots[k] = { bird: h.birds[Math.min(k, 3)], rank: 1 };
      expect(synergy(s)[i]).toBe(4);
      expect(focusOf(s)).toBe(i);
      const g = makeArena(s);
      for (let t = 0; t < 92; t++) stepArena(g, 1 / 30);
      expect(g.banner).toBe(banners[i][1]);
      expect(g.hits).toBeGreaterThan(0);
      expect(g.units.every((t) => t.hp >= 0 && t.hp <= t.max)).toBe(true);
    }
  });
  it('锁店、部署上限、中场保存和终局防刷', () => {
    const s = startRookery(2, 123);
    expect(s.shop.every((i) => flock[i].cost <= maxCost(s))).toBe(true);
    [0, 1, 2, 3].forEach((i) => buy(s, i));
    expect(deployed(s)).toHaveLength(capacity(s));
    expect(swap(s, FIELD, 0)).toBe(false);
    expect(swap(s, FIELD, s.slots.findIndex(Boolean))).toBe(true);
    const shop = [...s.shop];
    s.lock = true;
    settleRound(s, true);
    expect(s.shop).toEqual(shop);
    expect(s.lock).toBe(false);
    for (let i = 2; i <= 12; i++) {
      expect(validRookery(s)).toBe(true);
      if (s.offers.length) expect(claim(s, s.offers[0])).toBe(true);
      settleRound(s, true);
    }
    expect(outcome(s)).toBe('won');
    expect(validRookery(s)).toBe(false);
    expect(s.relics).toHaveLength(3);
    const t = startRookery();
    t.round = 12;
    settleRound(t, false);
    expect(outcome(t)).toBe('lost');
  });
  it('防止空场时花光羽币而无法部署', () => {
    const s = startRookery();
    while (refresh(s, 'random')) continue;
    expect(s.gold).toBeGreaterThanOrEqual(maxCost(s));
    expect(buy(s, 0)).toBeGreaterThanOrEqual(0);
  });
});
