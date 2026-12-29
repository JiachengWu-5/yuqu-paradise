import { describe, expect, it } from 'vitest';
import {
  OPERATORS,
  canDeploy,
  canRushWave,
  computeRangeCells,
  configureOpRange,
  createArkState,
  deployOp,
  opRange,
  retreatOp,
  rotateOffset,
  rushNextWave,
  stepArk,
  triggerOpSkill,
} from '../src/games/arkbirds/engine';

describe('羽翼防线 · 明日方舟塔防', () => {
  it('rotates attack ranges across all 4 directions and separates high/ground tiles', () => {
    expect(rotateOffset(1, 0, 0)).toEqual([1, 0]);
    expect(rotateOffset(1, 0, 1)).toEqual([0, 1]);
    expect(rotateOffset(1, 0, 2)).toEqual([-1, 0]);
    expect(rotateOffset(1, 0, 3)).toEqual([0, -1]);

    const s = createArkState(0);
    s.dp = 50;
    expect(canDeploy(s, 'kestrel', 3, 1)).toBe(true); // H high-ground
    expect(canDeploy(s, 'kestrel', 1, 1)).toBe(false); // ground
    expect(canDeploy(s, 'penguin', 1, 1)).toBe(true);
    expect(canDeploy(s, 'penguin', 3, 1)).toBe(false);
    const op = deployOp(s, 'kestrel', 3, 1, 2)!; // face left
    expect(opRange(op).some(([c, r]) => c === 1 && r === 1)).toBe(true);
    expect(retreatOp(s, op.uid)).toBe(true);
    expect(s.redeployCd.kestrel).toBeGreaterThan(0);
  });

  it('applies bulbul haste only in its configured range and boosts it during the skill', () => {
    const s = createArkState(0);
    s.dp = 90;
    const aura = deployOp(s, 'bulbul', 3, 1, 2)!;
    const ally = deployOp(s, 'penguin', 1, 1, 0)!;
    ally.atkTimer = 5;
    stepArk(s, 0.1);
    expect(ally.atkTimer).toBeCloseTo(4.9);
    configureOpRange(s, aura.uid, 2, 'reach');
    stepArk(s, 0.1);
    expect(ally.atkTimer).toBeCloseTo(4.775);
    aura.sp = 18;
    expect(triggerOpSkill(s, aura.uid)).toBe(true);
    stepArk(s, 0.1);
    expect(ally.atkTimer).toBeCloseTo(4.63);
  });

  it('allows hoopoe push into deep water terrain-kill pits on map 2-1', () => {
    const s = createArkState(1); // 断桥深潭: ~ at (5,1), (6,1)
    s.dp = 50;
    const hoopoe = deployOp(s, 'hoopoe', 3, 1, 0)!;
    s.enemies.push({
      uid: 99,
      kind: 'armored',
      pathIdx: 0,
      seg: 0,
      t: 0,
      x: 4.1,
      y: 1.5,
      hp: 2900,
      maxHp: 2900,
      atk: 420,
      def: 520,
      res: 0,
      speed: 0.45,
      flying: false,
      ranged: false,
      blockedBy: null,
      atkTimer: 1,
      slowTimer: 0,
      markTimer: 0,
      stunTimer: 0,
      hitFlash: 0,
    });
    hoopoe.sp = OPERATORS.find((o) => o.id === 'hoopoe')!.skillSp;
    expect(triggerOpSkill(s, hoopoe.uid)).toBe(true);
    expect(s.pits).toBe(1);
    expect(s.defeated).toBe(1);
  });

  it('regenerates DP and resolves vanguard skill refunds', () => {
    const s = createArkState(0);
    const startDp = s.dp;
    stepArk(s, 3.0);
    expect(s.dp).toBeCloseTo(startDp + 3.0, 1);
    const kf = deployOp(s, 'kingfisher', 2, 1, 0)!;
    const afterDeploy = s.dp;
    kf.sp = OPERATORS.find((o) => o.id === 'kingfisher')!.skillSp;
    expect(triggerOpSkill(s, kf.uid)).toBe(true);
    expect(s.dp).toBeCloseTo(afterDeploy + 8, 1);
  });

  it('supports customizable range modes and live re-configuration', () => {
    const std = computeRangeCells('kestrel', 3, 2, 0, 'standard');
    const reach = computeRangeCells('kestrel', 3, 2, 0, 'reach');
    const wide = computeRangeCells('kestrel', 3, 2, 0, 'wide');
    expect(Math.max(...reach.map(([c]) => c))).toBeGreaterThan(Math.max(...std.map(([c]) => c)));
    expect(wide.some(([c, r]) => c === 2 && r === 2)).toBe(true);
    expect(std.some(([c, r]) => c === 2 && r === 2)).toBe(false);

    const s = createArkState(0);
    s.dp = 50;
    const op = deployOp(s, 'kestrel', 3, 1, 0, 'reach')!;
    expect(op.rangeMode).toBe('reach');
    expect(configureOpRange(s, op.uid, 2, 'wide')).toBe(true);
    expect(op.dir).toBe(2);
    expect(op.rangeMode).toBe('wide');
    expect(opRange(op).some(([c, r]) => c === 4 && r === 1)).toBe(true);
  });

  it('supports rushing the next wave for bonus DP and challenge modifiers', () => {
    const s = createArkState(0, true);
    expect(s.challenge).toBe(true);
    expect(canRushWave(s)).toBe(true);
    const beforeDp = s.dp;
    expect(rushNextWave(s)).toBe(true);
    expect(s.dp).toBe(beforeDp + 4);
    stepArk(s, 0.05);
    expect(s.enemies.length).toBeGreaterThanOrEqual(1);
  });
});
