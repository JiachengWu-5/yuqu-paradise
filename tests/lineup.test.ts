import { describe, expect, it } from 'vitest';
import { readLineups, selectPilot, setShortcut, validLineups, type Duo } from '../src/games/birds/lineup';
import { Blaster } from '../src/games/arcade/blaster';
import { Flap, styles, traitOf } from '../src/games/arcade/flap';
import { Squad } from '../src/games/squad/Squad';
import { birdArts } from '../src/games/birds/skills';
const opts = { width: 1090, difficulty: 'medium' as const, random: () => 0.43 };

describe('自选飞鸟', () => {
  it('accepts every captain, remembers the second pilot and swaps the two without duplicates', () => {
    for (const b of birdArts) {
      const pair: Duo = [b.id, (b.id + 27) % 72];
      const g = new Blaster(opts, pair);
      expect([g.leader, g.wing]).toEqual(pair);
      g.select('wing-' + b.id);
      expect([g.leader, g.wing]).toEqual([pair[1], b.id]);
      g.select('bird-' + b.id);
      expect([g.leader, g.wing]).toEqual(pair);
      const chosen = (b.id + 17) % 72;
      g.select('wing-' + chosen);
      const saved = selectPilot(pair, 1, chosen);
      expect([g.leader, g.wing]).toEqual(saved);
      expect(
        g.foes.filter((f) => f.kind === 'box').every((f) => f.bird !== g.wing && f.bird !== g.leader),
      ).toBe(true);
      g.begin();
      g.select('wing-' + b.id);
      expect([g.leader, g.wing]).toEqual(saved);
    }
  });
  it('supports 72 chosen migration guides, even when they are also on the initial rescue route', () => {
    for (const b of birdArts) {
      const captain = (b.id + 1) % 72;
      const opening = { leader: captain, guide: b.id };
      const g = new Squad(opts, undefined, [], undefined, opening);
      expect([g.leader, g.guide]).toEqual([captain, b.id]);
      g.select('bird-' + b.id);
      expect([g.leader, g.guide]).toEqual([b.id, captain]);
      g.select('guide-' + ((b.id + 2) % 72));
      expect(g.guide).toBe((b.id + 2) % 72);
      g.begin();
      expect(g.guide).not.toBe(g.leader);
    }
  });
  it('keeps the captain on the four shortcuts and swaps occupied slots', () => {
    const first = readLineups();
    let team = first.squad;
    team = setShortcut(team, 1, 16);
    expect(team).toEqual({ leader: 16, guide: 0, slots: [0, 16, null, null] });
    team = setShortcut(team, 3, 42);
    team = setShortcut(team, 1, 42);
    expect(team.slots).toEqual([0, 42, null, 16]);
    expect(first.squad.slots).toEqual([0, null, null, null]);
    expect(validLineups({ ...first, squad: team })).toBe(true);
    expect(validLineups({ ...first, blaster: [1, 1] })).toBe(false);
    expect(validLineups({ ...first, squad: { ...team, leader: 1 } })).toBe(false);
    expect(validLineups({ ...first, squad: { ...team, slots: [0, 42, 42, 16] } })).toBe(false);
    for (const invalid of [-1, 72, 2.5, NaN]) {
      expect(validLineups({ ...first, flap: invalid })).toBe(false);
      expect(setShortcut(team, 1, invalid)).toBe(team);
    }
  });
  it('gives the six flight styles distinct scoring and control effects', () => {
    const samples = styles.map((_, trait) => {
      const lead = birdArts.find((a) => traitOf(a.id) === trait)!.id;
      const g = new Flap(opts, lead);
      expect(g.lead).toBe(lead);
      g.begin();
      g.gates[0].x = g.x;
      g.gates[0].center = g.y + 43;
      g.update(1 / 120);
      return g;
    });
    expect(samples.map((g) => g.feathers)).toEqual([0, 0, 0, 1, 0, 0]);
    for (const g of samples) {
      g.gates[0].x = g.x - 75;
      g.gates[0].center = g.y;
      g.vy = 430;
      g.update(1 / 120);
    }
    expect(samples[4].score).toBe(30);
    expect(samples[5].vy).toBe(294);
  });
});
