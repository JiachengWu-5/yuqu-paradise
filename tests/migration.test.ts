import { describe, it, expect } from 'vitest';
import { habitatLink, nextGuide, riskFork } from '../src/games/squad/tactics';
import { habitats } from '../src/games/birds/species';
import { Squad } from '../src/games/squad/Squad';
import { screenX } from '../src/games/squad/projection';
import { chapters, flightLength, passengers, teamLinks } from '../src/games/squad/migration';
import { birdArts } from '../src/games/birds/skills';
import { validMigration, type MigrationSave } from '../src/games/squad/checkpoint';
import { gear, weapons } from '../src/games/squad/gear';
const stream = (n: number) => () => (n = (n * 48271) % 2147483647) / 2147483647;

function run(lead = 0, gun = 0, difficulty: 'easy' | 'medium' | 'hard' = 'easy', seed = 67132) {
  const checks: MigrationSave[] = [],
    log: number[] = [];
  const random = stream(seed);
  const g = new Squad({ width: 302, difficulty, random }, (id) => log.push(id), [], {
    save: null,
    commit: (s) => {
      if (s) {
        expect(validMigration(s), JSON.stringify(s)).toBe(true);
        checks.push(s);
      }
      return true;
    },
  });
  g.select('bird-' + lead);
  g.select('gun-' + gun);
  g.begin();
  let drafts = 0,
    branches = 0,
    high = 0,
    peak = 0;
  const stages = new Set<string>();
  for (let k = 0; k < 60 * 900 && !g.result; k++) {
    if (g.stage === 'choice') {
      if (g.phase === 'route') {
        const branch = branches % 3;
        const priorAttack = g.stats.attack;
        g.select('route-' + branch);
        if (branch === 1) expect(g.stats.attack).toBeCloseTo(priorAttack * 1.25, 6);
        branches++;
      } else {
        expect(g.options).toHaveLength(3);
        const priorities = [
          'rescue',
          'feathers',
          'boom',
          'spring',
          'keeper',
          'arc',
          'wingbeat',
          'elite',
          'veteran',
          'pierce',
          'ice',
          'barrier',
          'crit',
        ];
        g.select(priorities.find((id) => g.options.some((o) => o.id === id)) ?? g.options[0].id);
        drafts++;
      }
    }
    if (g.boss) stages.add(g.guardian);
    if (k % 9 === 0 && !g.settling) {
      if (g.energy >= 100) g.select('overdrive');
      let aim = g.boss?.x ?? g.enemies.slice().sort((a, b) => a.z - b.z)[0]?.x ?? 1;
      const a = g.alarm;
      if (a && a.left < 0.95 && a.left > -0.1) {
        const safe = Array.from(
          { length: 42 },
          (_, i) => Math.min(4.25, g.sideBound) * (i / 20.5 - 1),
        ).filter((x) => a.zones.every((h) => Math.abs(x - h.x) > h.radius + 0.08));
        aim = safe.sort((x, y) => Math.abs(x - aim) - Math.abs(y - aim))[0] ?? 0;
      } else if (g.cage) aim = g.cage.x;
      else if (g.gates && g.gateZ < 10) aim = g.preview(g.gates[0]) > g.preview(g.gates[1]) ? -1.95 : 1.95;
      g.input('move', screenX(g.w, aim, 0), 0);
    }
    high = Math.max(high, g.shots.length);
    peak = Math.max(peak, g.enemies.length);
    g.update(1 / 60);
  }
  return { g, checks, stages, branches, drafts, log, high, peak };
}
describe('迁徙救援', () => {
  it('gives all 72 species their own mechanical pairing', () => {
    expect(birdArts).toHaveLength(72);
    expect(new Set(birdArts.map((a) => a.key + '/' + a.accent)).size).toBe(72);
    expect(new Set(birdArts.map((a) => a.skill)).size).toBe(72);
    const flock: number[] = [];
    for (let i = 0; i < 12; i++) flock.push(...passengers(i % 3, [], flock, stream(i + 1), true));
    expect(new Set(flock).size).toBe(60);
    expect(teamLinks([0, 1, 2]).length).toBe(3);
  });
  it('supports all 72 chosen leaders and technique-based links', () => {
    for (const art of birdArts) {
      const random = stream(99 + art.id);
      const g = new Squad({ width: 305, difficulty: 'easy', random });
      g.select('bird-' + art.id);
      g.begin();
      for (let step = 0; step < 60; step++) g.update(1 / 60);
      expect(g.leader).toBe(art.id);
      expect(g.guide).not.toBe(art.id);
      expect(g.shots.length + g.kills).toBeGreaterThan(0);
    }
    // The common myna is the only mimic. Pair it with two extended roster leads.
    const ids = [0, 1].map((base) => birdArts.find((a) => a.id >= 12 && a.base === base)!.id).concat(2);
    const combos = teamLinks(ids);
    expect(combos.length).toBeGreaterThanOrEqual(3);
    expect(combos[0].pair).toEqual(ids.slice(0, 2));
    for (const [i, h] of habitats.entries()) {
      expect(habitatLink([h.birds[0], h.birds[1], h.birds[1]])).toBe(-1);
      expect(habitatLink(h.birds.slice(0, 3))).toBe(i);
    }
    expect(nextGuide(42, [41, 42, 43], [41, 42, 43], 34)).toBe(34);
    expect(nextGuide(42, [41, 42, 43], [41, 42, 43, 60], 34)).toBe(60);
  });
  it('has all three optional risk choices each chapter and always retains a normal gate', () => {
    const g = new Squad({ width: 304, difficulty: 'easy', random: stream(17) });
    g.begin();
    g.update(1 / 60);
    for (let chapter = 0; chapter < 4; chapter++) {
      const special = [4, 5, 8].map((i) => {
        const original = g.gates!;
        const forks = riskFork(chapter * 12 + i, g.stats, original, () => 0);
        expect(original).toContain(forks[0]);
        return forks[1].kind;
      });
      expect(special.sort()).toEqual(['escort', 'mystery', 'rescue']);
    }
  });
  it('keeps reach, projectile limit and upgraded weapon range consistent', () => {
    for (const [i, w] of weapons.entries()) {
      const g = new Squad({ width: 302, difficulty: 'medium', random: stream(102) });
      g.select('gun-' + i);
      g.begin();
      g.update(1 / 120);
      expect(g.shots.length).toBeGreaterThan(0);
      expect(g.shots.every((s) => s.limit === g.reach)).toBe(true);
      expect(g.reach).toBe(w.reach);
      expect(gear(w, g.stats, { far: 1 }).reach).toBe(w.reach + 5);
      expect(gear(w, { ...g.stats, reach: 40 }, { far: 2 }).reach).toBe(38);
    }
  });
  it('plays all 48 gates and 12 bosses and restores checkpoint states without re-awarding birds', () => {
    const { g, checks, log, stages, branches, drafts, high, peak } = run();
    expect(peak).toBeLessThan(310);
    expect(high).toBeLessThan(490);
    expect(g.result?.won).toBe(true);
    expect(g.cleared).toBe(flightLength);
    expect([...stages]).toEqual(chapters.flatMap((c) => Array.from(c.bosses)));
    expect(branches).toBe(11);
    expect(drafts).toBe(23);
    expect(log.length).toBe(72);
    expect(new Set(log).size).toBe(72);
    expect(g.result?.summary).toContain('72 / 72');
    expect(checks.filter((s) => s.checkpoint === 'gate').length).toBe(48);
    for (const s of checks) {
      const restored = new Squad(
        { width: 330, difficulty: 'hard', random: stream(42) },
        () => {
          throw Error('unexpected rescue');
        },
        [],
        { save: s, commit: () => true },
      );
      restored.select('resume');
      restored.begin();
      expect(restored.level).toBe(0);
      expect(restored.stats).toEqual(s.stats);
      expect(restored.released).toEqual(s.released);
      expect(restored.freed).toEqual(s.freed);
      expect(restored.cleared).toBe(s.cleared);
      expect(restored.team).toEqual(s.flight);
      if (s.checkpoint === 'draft') expect(restored.options.map((o) => o.id)).toEqual(s.picks);
      if (s.checkpoint === 'route') expect(restored.phase).toBe('route');
      if (s.checkpoint === 'boss') expect(restored.boss).toBeTruthy();
      expect(validMigration({ ...s, cleared: 98 })).toBe(false);
      expect(validMigration({ ...s, ranks: [] })).toBe(false);
      expect(validMigration({ ...s, guide: 72 })).toBe(false);
      expect(validMigration({ ...s, mods: { boom: 10000 } })).toBe(false);
    }
  }, 20000);
});
