import { describe, expect, it } from 'vitest';
import {
  FIELD,
  appoint,
  buy,
  commands,
  commandBonus,
  coreIndex,
  flock,
  focusOf,
  hireStarter,
  offerPreview,
  refresh,
  sell,
  startRookery,
  swap,
  synergy,
  validRookery,
} from '../src/games/rookery/game';
import { canCommand, captain, command, makeArena, stepArena } from '../src/games/rookery/battle';

describe('百鸟布阵 · 盟约核心', () => {
  it.each(commands.map((_, i) => i))('阵营 %i 自选开局、商店与核心技', (camp) => {
    for (let seed = 0; seed < 24; seed++) {
      const s = startRookery(1, seed),
        before = s.gold;
      const at = hireStarter(s, camp);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(s.gold).toBe(before - 1);
      expect(validRookery(s)).toBe(true);
      expect(focusOf(s)).toBe(camp);
      expect(s.slots[s.core!]!.bird).toBe(commands[camp].starter);
      expect(hireStarter(s, camp)).toBe(-1);
      expect(s.shop.filter((id) => flock[id].habitat === camp).length).toBeGreaterThanOrEqual(3);
      expect(s.shop[0]).not.toBe(commands[camp].starter);
      expect(flock[s.shop[0]].cost).toBe(1);
      const original = JSON.stringify(s);
      expect(offerPreview(s, 0)).toMatchObject({ before: 1, after: 2, core: false, left: before - 2 });
      expect(JSON.stringify(s)).toBe(original);
      expect(buy(s, 0)).toBeGreaterThanOrEqual(0);
      expect(synergy(s)[camp]).toBe(2);
      expect(s.core).toBe(at);
      s.autoCore = false;
      const g = makeArena(s);
      const a = captain(g)!;
      const foe = g.units.filter((t) => t.bird < 0);
      const ward = a.ward;
      a.hp = Math.floor(a.hp / 2);
      const hp = a.hp;
      expect(g.core).toMatchObject({ energy: 60, auto: false, tier: 1, camp });
      expect(command(g)).toBe(false);
      g.core!.energy = 100;
      a.stun = 0.25;
      expect(canCommand(g)).toBe(false);
      a.stun = 0;
      expect(command(g)).toBe(true);
      expect(g.core).toMatchObject({ energy: 0, used: 1 });
      expect(g.shake).toBeGreaterThan(0);
      expect(g.effects.length).toBeGreaterThan(0);
      expect(g.invoking).toBe(false);
      expect(command(g)).toBe(false);
      if (camp === 0) expect(a.ward).toBeGreaterThan(ward);
      if (camp === 1) expect(a.hp).toBeGreaterThan(hp);
      if (camp === 2) expect(foe.some((t) => t.hp < t.max)).toBe(true);
      if (camp === 3) expect(a.haste).toBeGreaterThan(1);
      if (camp === 4) expect(foe.every((t) => t.stun > 1)).toBe(true);
      if (camp === 5) expect(g.effects.length).toBeGreaterThanOrEqual(4);
    }
  });
  it('72 种鸟均可任命，不同星级自动蓄力和手动施法互斥', () => {
    expect(flock).toHaveLength(72);
    for (const bird of flock)
      for (const rank of [1, 2, 3]) {
        const s = startRookery(1, 911);
        s.slots[1] = { bird: bird.id, rank };
        s.slots[FIELD] = { bird: bird.id, rank };
        expect(appoint(s, FIELD)).toBe(false);
        expect(appoint(s, 1)).toBe(true);
        const g = makeArena(s);
        expect(g.core?.camp).toBe(bird.habitat);
        expect(captain(g)?.bird).toBe(bird.id);
        g.core!.energy = 99.99;
        stepArena(g, 1 / 60);
        expect(g.core!.used).toBe(1);
        expect(g.core!.energy).toBeLessThan(100);
        const manual = makeArena({ ...s, autoCore: false });
        manual.core!.energy = 99.99;
        stepArena(manual, 1 / 60);
        expect(manual.core!.used).toBe(0);
        expect(command(manual)).toBe(true);
        captain(manual)!.hp = 0;
        manual.core!.energy = 100;
        expect(command(manual)).toBe(false);
      }
  });
  it('先预览后付款，余额不足也能查看，不会改变队伍、商店或随机流', () => {
    const s = startRookery(0, 71),
      cost = flock[s.shop[0]].cost;
    s.gold = 0;
    const before = structuredClone(s);
    for (let i = 0; i < 5; i++) {
      expect(offerPreview(s, 0)).toMatchObject({ core: true, missing: cost, rank: 1 });
      expect(buy(s, 0)).toBe(-1);
    }
    expect(s).toEqual(before);
    s.gold = cost;
    const preview = offerPreview(s, 0)!;
    expect(buy(s, 0)).toBe(preview.at);
    expect(buy(s, 0)).toBe(-1);
    expect(s.gold).toBe(0);
    expect(offerPreview(s, 0)).toBeNull();
  });
  it('拖动、跨星连续合成、换帅和离场都只保留一个前场核心', () => {
    const s = startRookery(0, 21);
    s.slots[0] = { bird: 0, rank: 1 };
    s.slots[1] = { bird: 2, rank: 2 };
    s.slots[2] = { bird: 0, rank: 2 };
    s.slots[FIELD] = { bird: 0, rank: 1 };
    s.slots[FIELD + 1] = { bird: 0, rank: 2 };
    s.shop[0] = 0;
    s.focus = 4;
    expect(appoint(s, 0)).toBe(true);
    expect(focusOf(s)).toBe(flock[0].habitat);
    expect(swap(s, 0, 5)).toBe(true);
    expect(s.core).toBe(5);
    expect(offerPreview(s, 0)).toMatchObject({ at: 5, rank: 3, core: true });
    expect(buy(s, 0)).toBe(5);
    expect(s.slots[s.core!]).toEqual({ bird: 0, rank: 3 });
    expect(validRookery(s)).toBe(true);
    expect(appoint(s, 1)).toBe(true);
    expect(focusOf(s)).toBe(flock[2].habitat);
    expect(refresh(s, 'camp')).toBe(true);
    expect(s.shop.slice(0, 3).every((id) => flock[id].habitat === flock[2].habitat)).toBe(true);
    expect(swap(s, 1, FIELD)).toBe(true);
    expect(s.core).toBe(5);
    expect(swap(s, FIELD, 3)).toBe(true);
    expect(sell(s, 5)).toBe(true);
    expect(s.core).toBe(3);
    expect(swap(s, 3, FIELD)).toBe(true);
    expect(s.core).toBe(-1);
    expect(makeArena(s).core).toBeNull();
  });
  it('3.6.0 无核心的存档兼容，不允许越界、指向空位或手动标记类型错误', () => {
    const s = startRookery();
    delete s.core;
    delete s.autoCore;
    s.slots[1] = { bird: 3, rank: 1 };
    s.slots[6] = { bird: 7, rank: 2 };
    expect(validRookery(s)).toBe(true);
    expect(coreIndex(s)).toBe(6);
    expect(makeArena(s).core).toMatchObject({ slot: 6, auto: true });
    expect(validRookery({ ...s, core: FIELD })).toBe(false);
    expect(validRookery({ ...s, core: 5 })).toBe(false);
    expect(validRookery({ ...s, autoCore: 0 })).toBe(false);
  });
  it('羁绊计算不同种类，核心增幅封顶于六种', () => {
    const s = startRookery();
    s.level = 8;
    const list = flock.filter((b) => b.habitat === 0);
    for (let i = 0; i < 8; i++) {
      s.slots[i] = { bird: list[i].id, rank: 1 };
      expect(makeArena(s).core!.tier).toBe(Math.min(3, Math.floor((i + 1) / 2)));
    }
    expect([1, 2, 3, 4, 6, 8].map(commandBonus)).toEqual([0, 15, 15, 35, 55, 55]);
    s.slots[1] = { bird: list[0].id, rank: 1 };
    expect(synergy(s)[0]).toBe(7);
  });
});
