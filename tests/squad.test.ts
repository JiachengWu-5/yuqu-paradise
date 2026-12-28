import { describe, expect, it } from 'vitest';
import { Squad, strikes } from '../src/games/squad/Squad';
import { route, resolveCall, convoyFlock, convoyPools, rescueTotal } from '../src/games/squad/birds';
import {
  weapons,
  addStats,
  gear,
  makeGates,
  gateStats,
  describeUpgrade,
  upgrade,
  digits,
} from '../src/games/squad/gear';
import { formation, pointerX, screenX } from '../src/games/squad/projection';
import { birds } from '../src/games/birds/species';

const randomStream = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const dt = 1 / 120;
describe('护羽行动', () => {
  it('previews the actual attack, range, projectile count and capped critical chance for every loadout', () => {
    for (const weapon of weapons) {
      const s = { count: 6, armor: 2, attack: 2.7, rapid: 1.9, crit: 0.745, multiplier: 64 };
      const now = gear(weapon, s, {});
      const boosted = gear(weapon, upgrade(s, 'veteran'), { veteran: 1 });
      const spread = gear(weapon, s, { split: 1 });
      expect(describeUpgrade(weapon, s, {}, 'veteran')).toContain(
        digits(now.power) + ' → ' + digits(boosted.power),
      );
      expect(describeUpgrade(weapon, s, {}, 'split')).toContain(now.pellets + ' → ' + spread.pellets);
      expect(describeUpgrade(weapon, s, {}, 'crit')).toContain('74.5% → 94%');
      expect(describeUpgrade(weapon, s, {}, 'far')).toContain(now.reach + ' → ' + (now.reach + 5));
      expect(describeUpgrade(weapon, s, { arc: 1 }, 'pulse')).toContain(
        now.chain + 2 + ' → ' + (now.chain + 4),
      );
    }
  });
  it('introduces the other two lead species before the first draft and never duplicates a rescue', () => {
    for (let lead = 0; lead < 3; lead++) {
      const random = randomStream(7 + lead);
      for (let n = 0; n < 32; n++) {
        const order = route(lead, random);
        expect(order).toHaveLength(12);
        expect(new Set(order)).toEqual(new Set(birds.map((_, i) => i)));
        expect(new Set([lead, ...order.slice(0, 2)])).toEqual(new Set([0, 1, 2]));
      }
    }
    expect(resolveCall(2, null).skill).toBe('echo');
    expect(resolveCall(2, 0)).toMatchObject({ skill: 'still', label: '模仿夜鹭' });
    expect(resolveCall(2, 1).skill).toBe('song');
  });
  it('frees all sixty additional species from the trucks before repeating any within a district', () => {
    const rnd = randomStream(643),
      log: number[] = new Array(72).fill(0);
    expect(convoyPools.flat().sort((a, b) => a - b)).toEqual(Array.from({ length: 60 }, (_, i) => i + 12));
    for (let run = 0; run < 8; run++) {
      const rescued: number[] = [];
      for (let area = 0; area < 3; area++) {
        const flock = convoyFlock(area, log, rnd);
        expect(flock).toHaveLength(3);
        const missing = convoyPools[area].filter((id) => !log[id]);
        expect(flock.filter((id) => !log[id])).toHaveLength(Math.min(missing.length, 3));
        flock.forEach((id) => log[id]++);
        rescued.push(...flock);
      }
      expect(new Set(rescued).size).toBe(9);
    }
    expect(log.slice(12).every((n) => n >= 1)).toBe(true);
  });
  it('maps touch to road space at different aspect ratios and leaves a path through each telegraphed attack', () => {
    for (const width of [242, 310, 422, 900])
      for (const point of [-4.2, -2.16, 0, 2.16, 4.2])
        expect(pointerX(width, screenX(width, point, 0))).toBeCloseTo(point);
    const limits = new Set<number>();
    for (let size = 1; size <= 30; size++) {
      const people = formation(size);
      expect(people).toHaveLength(size);
      const edge = 4.58 - Math.max(...people.map((p) => Math.abs(p.x)));
      limits.add(Math.min(edge, 4.25));
    }
    for (const bound of limits)
      for (let district = 0; district < 3; district++)
        for (const turn of [0, 1]) {
          const lane = Array.from({ length: 31 }, (_, i) => bound * (i / 15 - 1));
          for (const x of lane) {
            const zones = strikes(district, x, turn, bound);
            expect(lane.some((pos) => zones.every((q) => Math.abs(pos - q.x) > q.radius + 0.1))).toBe(true);
          }
        }
  });
  it('uses the same boosts for the bridge preview as for actual firepower, across all six weapons', () => {
    const random = randomStream(41);
    const game = new Squad({ width: 324, difficulty: 'medium', random });
    expect(weapons.length).toBe(6);
    for (let gun = 0; gun < weapons.length; gun++) {
      game.select('gun-' + gun);
      const choices = makeGates(4, game.stats, game.mods, random);
      for (const gate of choices) {
        const projected = gateStats(game.stats, gate, game.mods);
        expect(game.preview(gate)).toBe(gear(weapons[gun], projected, game.mods).power * (gate.burst ?? 1));
        expect(game.preview(gate)).toBeGreaterThanOrEqual(game.power);
      }
    }
    expect(addStats(game.stats, { armor: 40, count: 75 })).toMatchObject({ armor: 12, count: 30 });
  });
  it('does not start on its own, locks the loadout on departure and penalizes idling', () => {
    const game = new Squad({ width: 306, difficulty: 'medium', random: randomStream(99) });
    for (let i = 0; i < 240; i++) game.update(dt);
    expect(game.time).toBe(0);
    game.select('bird-2');
    game.select('gun-3');
    game.begin();
    game.select('bird-0');
    game.select('gun-1');
    expect([game.leader, game.gunIndex]).toEqual([2, 3]);
    for (let i = 0; i < 120 * 150 && !game.result; i++) {
      if (game.stage === 'choice') game.select(game.options[0].id);
      game.update(dt);
    }
    expect(game.result?.won).toBe(false);
    expect(game.freed).toHaveLength(0);
  });
  it('rescues 12 skill partners plus 9 from three convoys, and completes all five drafts using only player inputs', () => {
    const seen: number[] = [];
    const game = new Squad({ width: 324, difficulty: 'easy', random: randomStream(11) }, (id) =>
      seen.push(id),
    );
    game.select('bird-2');
    game.select('gun-0');
    game.begin();
    const nets = [0, 0, 0],
      bosses = new Set<number>();
    let casting = false,
      drafts = 0,
      largest = 0;
    const order = [
      'rescue',
      'split',
      'boom',
      'arc',
      'elite',
      'veteran',
      'pierce',
      'ice',
      'barrier',
      'crit',
      'revive',
      'charge',
    ];
    for (let i = 0; i < 120 * 160 && !game.result; i++) {
      if (game.stage === 'choice') {
        expect(new Set(game.options.map((o) => o.id)).size).toBe(3);
        game.select('unknown');
        expect(game.stage).toBe('choice');
        if (drafts === 0) {
          game.select('refresh');
          game.select('refresh');
          const options = game.options.slice();
          game.select('refresh');
          expect(game.options).toEqual(options);
          expect(game.rerolls).toBe(0);
        }
        game.select(order.find((id) => game.options.some((o) => o.id === id)) ?? game.options[0].id);
        drafts++;
      }
      if (game.boss) bosses.add(game.district);
      if (!casting && game.netCast) nets[game.district]++;
      casting = game.netCast;
      largest = Math.max(largest, game.stats.count);
      if (i % 20 === 0 && !game.settling) {
        if (game.energy >= 100) game.select('overdrive');
        const threat = game.alarm;
        let aim = game.boss?.x ?? game.enemies.slice().sort((a, b) => a.z - b.z)[0]?.x ?? 0;
        if (threat && threat.left <= 0.89 && threat.left > -0.08) {
          const safe = Array.from(
            { length: 40 },
            (_, k) => Math.min(game.sideBound, 4.25) * (k / 19.5 - 1),
          ).filter((x) => threat.zones.every((q) => Math.abs(x - q.x) > q.radius + 0.087));
          const target = game.boss?.x ?? 0;
          aim = safe.sort((a, b) => Math.abs(a - target) - Math.abs(b - target))[0] ?? 0;
        } else if (game.cage) aim = game.cage.x;
        else if (game.gates && game.gateZ < 9)
          aim = game.preview(game.gates[0]) > game.preview(game.gates[1]) ? -1.7 : 1.7;
        game.input('move', screenX(game.w, aim, 0), 0);
      }
      game.update(dt);
    }
    expect(game.result?.won).toBe(true);
    expect(game.cleared).toBe(12);
    expect(seen.filter((id) => id < birds.length)).toEqual(game.freed);
    expect(seen.filter((id) => id >= birds.length)).toEqual(game.released);
    expect(game.released).toHaveLength(9);
    expect(game.freed).toHaveLength(12);
    expect(new Set(seen).size).toBe(rescueTotal);
    expect(game.result?.summary).toContain('21 / 21');
    expect(drafts).toBe(5);
    expect(largest).toBeLessThanOrEqual(30);
    expect(bosses.size).toBe(3);
    expect(nets).toEqual([1, 1, 2]);
  });
});
