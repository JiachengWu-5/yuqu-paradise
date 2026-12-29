import { describe, it, expect } from 'vitest';
import { Survival } from '../src/games/survivor/game';
import { arsenal, draft, strategy, COUNT, PASSIVE } from '../src/games/survivor/loadout';
import { birdArts } from '../src/games/birds/skills';
describe('护林幸存者', () => {
  it('72 位队长都有可用武器，首轮三选一无重复', () => {
    const weapons = new Set();
    for (const { id } of birdArts) {
      const g = new Survival(id);
      weapons.add(g.opened);
      expect(strategy(id)).not.toContain('undefined');
      g.xp = 100;
      g.update(0.02, 1, 0);
      expect(g.stage).toBe('choice');
      expect(new Set(g.options.map((o) => o.id)).size).toBe(3);
      const t = g.time;
      g.update(1, 1, 1);
      expect(g.time).toBe(t);
      g.reroll();
      expect(g.rerolls).toBe(2);
      g.choose(-1);
      expect(g.stage).toBe('choice');
      g.choose(g.options[0].id);
      expect(g.stage).toBe('playing');
    }
    expect(weapons.size).toBe(COUNT);
  });
  it('四级主武器和两级被动必出对应超武，合成后退出池子', () => {
    arsenal.forEach((a, w) => {
      const g = new Survival(7);
      g.levels[w] = 4;
      g.levels[w + PASSIVE] = 2;
      g.options = draft(g.levels, g.hp, Math.random);
      g.stage = 'choice';
      expect(g.options[0].title).toBe(a.main[0]);
      g.choose(w);
      expect(g.levels[w]).toBe(5);
      expect(draft(g.levels, g.hp, Math.random).some((t) => t.id === w)).toBe(false);
    });
  });
  it('朝笼子飞可以救鸟，离开网圈就不会被击中', () => {
    const g = new Survival(7);
    g.cage = { x: 20, y: 0, bird: 43 };
    g.traps = [{ x: 0, y: 0, life: 0.97, radius: 50 }];
    g.enemies = [];
    g.spawnIn = 50;
    for (let i = 0; i < 30; i++) g.update(1 / 30, 1, 0);
    expect(g.hp).toBe(100);
    expect(g.rescued).toEqual([43]);
    expect(g.team[1]).toBe(43);
    g.traps = [{ x: g.x, y: g.y, life: 0.01, radius: 50 }];
    g.immune = 0;
    g.update(0.02, 0, 0);
    expect(g.hp).toBeLessThan(100);
    expect(g.slow).toBeGreaterThan(0);
  });
  it('首领未击落不能仅靠熬时间获胜，超时判负', () => {
    const g = new Survival(0);
    g.time = 180;
    g.update(0.02, 0, 0);
    expect(g.boss).toBeDefined();
    expect(g.finished).toBe(false);
    g.time = 211;
    g.update(0.02, 0, 0);
    expect(g.stage).toBe('loss');
  });
  it('完整走位、升级、击落指挥机与结算，存活对象数受限', () => {
    let seed = 7;
    const g = new Survival(
      4,
      0,
      180,
      () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
    );
    for (let n = 0; n < 6301 && !g.finished; n++) {
      if (g.stage === 'choice') g.choose(g.options[0].id);
      g.update(1 / 30, Math.cos(g.time), Math.sin(g.time));
      if (g.enemies.length > 120 || g.bolts.length > 160 || g.pickups.length > 160)
        throw Error('未清理离场对象');
    }
    expect(g.stage).toBe('win');
    expect(g.superCount).toBeGreaterThan(0);
    expect(g.bossDead).toBe(true);
  });
});
