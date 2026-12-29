import { describe, expect, it } from 'vitest';
import {
  FIXED_DT,
  PLUMP_H,
  PLUMP_TIERS,
  createPlumpState,
  dailySeed,
  dropPlumpBird,
  releaseBirdAt,
  shakeNest,
  stepPlump,
  swapPreview,
} from '../src/games/plump/physics';

describe('合成大肥鸟 · 物理与合成', () => {
  it('does not let a shake change the daily drop sequence', () => {
    const a = createPlumpState('daily', 123);
    const b = createPlumpState('daily', 123);
    for (let i = 0; i < 25; i++) {
      a.dropCooldown = b.dropCooldown = 0;
      dropPlumpBird(a);
      dropPlumpBird(b);
      if (!i) {
        a.energy = 100;
        expect(shakeNest(a)).toBe(true);
      }
      expect([a.nextLevel, a.nextShiny]).toEqual([b.nextLevel, b.nextShiny]);
    }
  });

  it('merges two identical birds into the next tier and awards score', () => {
    const s = createPlumpState('classic', 42);
    s.balls.push(
      { id: 10, level: 1, x: 180, y: 400, vx: 0, vy: 0, angle: 0, angVel: 0, shiny: false, age: 2, squash: 0, scale: 1 },
      { id: 11, level: 1, x: 190, y: 400, vx: 0, vy: 0, angle: 0, angVel: 0, shiny: false, age: 2, squash: 0, scale: 1 },
    );
    const evs = stepPlump(s, FIXED_DT);
    expect(evs).toHaveLength(1);
    expect(evs[0].level).toBe(2);
    expect(s.balls).toHaveLength(1);
    expect(s.balls[0].level).toBe(2);
    expect(s.score).toBeGreaterThanOrEqual(PLUMP_TIERS[1].score);
  });

  it('triggers grand release bonus when two Lv.11 penguins collide', () => {
    const s = createPlumpState('classic', 99);
    s.balls.push(
      { id: 1, level: 11, x: 150, y: 380, vx: 0, vy: 0, angle: 0, angVel: 0, shiny: false, age: 3, squash: 0, scale: 1 },
      { id: 2, level: 11, x: 210, y: 380, vx: 0, vy: 0, angle: 0, angVel: 0, shiny: false, age: 3, squash: 0, scale: 1 },
    );
    const evs = stepPlump(s, FIXED_DT);
    expect(evs[0].grandRelease).toBe(true);
    expect(s.balls).toHaveLength(0);
    expect(s.grandReleases).toBe(1);
    expect(s.score).toBeGreaterThanOrEqual(5000);
  });

  it('supports deterministic daily seeds and energy tools', () => {
    const d = new Date('2026-12-28T12:00:00Z');
    expect(dailySeed(d)).toBe(dailySeed(d));
    const a = createPlumpState('daily', dailySeed(d));
    const b = createPlumpState('daily', dailySeed(d));
    expect(a.currentLevel).toBe(b.currentLevel);
    expect(a.nextLevel).toBe(b.nextLevel);

    a.energy = 200;
    const prev = a.currentLevel;
    const next = a.nextLevel;
    expect(swapPreview(a)).toBe(true);
    expect(a.currentLevel).toBe(next);
    expect(a.nextLevel).toBe(prev);

    const dropped = dropPlumpBird(a, 180)!;
    expect(dropped.y).toBeLessThan(PLUMP_H);
    dropped.level = 2;
    expect(shakeNest(a)).toBe(true);
    expect(releaseBirdAt(a, dropped.x, dropped.y)).not.toBeNull();
  });

  it('triggers Fever mode on 3+ combo and boosts score and energy', () => {
    const s = createPlumpState('classic', 77);
    s.combo = 2;
    s.energy = 0;
    s.balls.push(
      { id: 1, level: 2, x: 180, y: 400, vx: 0, vy: 0, angle: 0, angVel: 0, shiny: false, age: 2, squash: 0, scale: 1 },
      { id: 2, level: 2, x: 188, y: 400, vx: 0, vy: 0, angle: 0, angVel: 0, shiny: false, age: 2, squash: 0, scale: 1 },
    );
    const evs = stepPlump(s, FIXED_DT);
    expect(evs).toHaveLength(1);
    expect(s.feverTimer).toBeGreaterThan(5);
    // Lv.3 base 8 * combo(3->2.0) * fever(1.5) = 24
    expect(s.score).toBe(24);
    expect(s.energy).toBe(Math.round((12 + 3 * 2) * 1.6));
  });
});
