import { describe, expect, it } from 'vitest';
import { hapticNames, hapticPlan } from '../src/platform/nativeBridge';
import {
  createPlumpState,
  dropPlumpBird,
  stepPlump,
  FIXED_DT,
  PLUMP_H,
  PLUMP_TIERS,
} from '../src/games/plump/physics';
import { hasNest, validPlumpRun } from '../src/games/plump/checkpoint';
import { landing } from '../src/games/plump/nest';
import { advanceArkFeedback, createArkState, deployOp, moveOp, stepArk } from '../src/games/arkbirds/engine';
import { advanceMeadowFeedback, createMeadowState, placeBird, moveBird } from '../src/games/meadow/engine';
import {
  buy,
  startRookery,
  settleRound,
  refresh,
  totalPoints,
  validRookery,
} from '../src/games/rookery/game';

describe('反馈与暂停调整', () => {
  it('all strengths, including a strong rocket, fit the Android waveform limits', () => {
    for (const name of hapticNames) {
      expect(hapticPlan(name, false, 'standard')).toBeNull();
      expect(hapticPlan(name, true, 'oled-eco')).toBeNull();
      const eco = hapticPlan(name, true, 'eco', 'strong')!;
      expect(eco.timing.length).toBe(1);
      expect(eco.total).toBeLessThanOrEqual(30);
      const plans = (['soft', 'normal', 'strong'] as const).map(
        (x) => hapticPlan(name, true, 'standard', x)!,
      );
      expect(plans[0].total).toBeLessThan(plans[1].total);
      expect(plans[1].total).toBeLessThan(plans[2].total);
      for (const p of plans) {
        expect(p.total).toBeLessThanOrEqual(750);
        expect(p.timing).toHaveLength(p.gain.length);
        expect(p.timing.length % 2).toBe(1);
        expect(p.timing.every((v) => Number.isInteger(v) && v > 0 && v <= 200)).toBe(true);
        expect(p.gain.every((n, i) => (i % 2 ? n === 0 : n > 0 && n <= 255))).toBe(true);
      }
    }
  });
  it('landing feedback only plays on first contact, and the ghost finds the nearest bird', () => {
    const s = createPlumpState('classic', 93);
    s.currentLevel = 3;
    expect(landing(s)).toEqual({ y: PLUMP_H - PLUMP_TIERS[2].radius, match: undefined });
    const b = dropPlumpBird(s)!;
    const signals: number[] = [];
    for (let i = 0; i < 360; i++) stepPlump(s, FIXED_DT, (n) => signals.push(n));
    expect(signals).toEqual([3]);
    s.currentLevel = 3;
    expect(landing(s).match).toBe(b);
    s.balls.push({ ...b, id: 2, level: 1, y: b.y - 70 });
    expect(landing(s).match).toBeUndefined();
    s.balls[1].x += 70;
    expect(landing(s).match).toBe(b);
  });
  it('sums combo, fever and a one-time new-tier bonus without rewarding the tier twice', () => {
    const s = createPlumpState('classic', 71);
    const collide = () => {
      s.balls = [];
      for (const x of [147, 213]) {
        s.currentLevel = 4;
        s.currentShiny = false;
        s.dropCooldown = 0;
        const b = dropPlumpBird(s, x)!;
        b.y = 468;
      }
      s.combo = 2;
      return stepPlump(s, FIXED_DT)[0];
    };
    const ev = collide();
    expect(ev).toMatchObject({ score: 196, multiplier: 3, bonus: 100, combo: 3 });
    expect(s.score).toBe(ev.score);
    expect(s.bestLevel).toBe(5);
    const other = collide();
    expect(other.bonus).toBe(0);
    expect(s.score).toBe(ev.score + other.score);
    s.balls = [];
    expect(hasNest(s)).toBe(true);
  });
  it('validates sprite and drop data before importing a nest', () => {
    const s = createPlumpState('classic', 73);
    dropPlumpBird(s);
    expect(validPlumpRun(s)).toBe(true);
    expect(validPlumpRun({ ...s, dropSeed: 0 })).toBe(false);
    expect(validPlumpRun({ ...s, bestLevel: 12 })).toBe(false);
    expect(validPlumpRun({ ...s, balls: [s.balls[0], s.balls[0]] })).toBe(false);
    expect(validPlumpRun({ ...s, balls: [{ ...s.balls[0], scale: NaN }] })).toBe(false);
  });
  it('lets feedback fade during deployment without moving the combat clock', () => {
    const a = createArkState(0);
    a.dp = 70;
    deployOp(a, 'kingfisher', 1, 1, 2, 'wide');
    const m = createMeadowState(0);
    m.dew = 300;
    placeBird(m, 'woodpecker', 1, 2);
    expect(a.effects.length * m.particles.length).toBeGreaterThan(0);
    const before = JSON.stringify([a.dp, a.elapsed, a.ops, m.dew, m.elapsed, m.cooldowns, m.plants]);
    for (let i = 0; i < 90; i++) {
      advanceArkFeedback(a, 1 / 60);
      advanceMeadowFeedback(m, 1 / 60);
    }
    expect(a.effects.length + m.particles.length).toBe(0);
    expect(JSON.stringify([a.dp, a.elapsed, a.ops, m.dew, m.elapsed, m.cooldowns, m.plants])).toBe(before);
  });
  it('a repositioned operator keeps charges and no longer blocks enemies on its old tile', () => {
    const s = createArkState(0);
    s.dp = 70;
    const op = deployOp(s, 'kingfisher', 1, 1, 2, 'wide')!;
    deployOp(s, 'kestrel', 3, 1, 3);
    for (let i = 0; i < 220; i++) stepArk(s, 1 / 60);
    expect(s.enemies.length).toBeGreaterThan(0);
    s.enemies[0].blockedBy = op.uid;
    const snapshot = { ...op };
    const cost = s.dp;
    expect(moveOp(s, op.uid, 3, 1)).toBe(false);
    expect(moveOp(s, op.uid, 4, 0)).toBe(false);
    expect(moveOp(s, op.uid, -1, 0)).toBe(false);
    expect(moveOp(s, op.uid, 4, 4)).toBe(true);
    expect(op).toEqual({ ...snapshot, col: 4, row: 4 });
    expect(s.dp).toBe(cost);
    expect(s.enemies[0].blockedBy).toBeNull();
  });
  it('keeps lotus carriers in place and validates the new habitat before moving a bird', () => {
    const s = createMeadowState(5);
    s.dew = 900;
    placeBird(s, 'lotus', 2, 4);
    placeBird(s, 'woodpecker', 2, 4);
    const [pad, bird] = s.plants,
      dew = s.dew,
      cd = s.cooldowns.woodpecker;
    expect(moveBird(s, pad.uid, 3, 1)).toBe(false);
    expect(moveBird(s, bird.uid, 2, 6)).toBe(false);
    expect(moveBird(s, bird.uid, 1, 2)).toBe(true);
    expect(bird.onCarrier).toBe(false);
    expect(pad.col).toBe(4);
    expect(moveBird(s, bird.uid, 2, 4)).toBe(true);
    expect(bird.onCarrier).toBe(true);
    expect(s.dew).toBe(dew);
    expect(s.cooldowns.woodpecker).toBe(cd);
  });
  it('recruiting never subtracts points and promotions and clears survive a save', () => {
    const s = startRookery(1, 97);
    s.shop = [0, 0, 0, 1, 2];
    s.gold = 30;
    for (let i = 0; i < 3; i++) buy(s, i);
    expect(totalPoints(s)).toBe(100);
    refresh(s, 'camp');
    expect(totalPoints(s)).toBe(100);
    settleRound(s, true, 3);
    expect(totalPoints(s)).toBe(705);
    expect(validRookery(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect(totalPoints({ ...s, points: undefined })).toBe(500);
  });
});
