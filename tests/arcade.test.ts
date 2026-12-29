import { describe, expect, it } from 'vitest';
import { birdArts } from '../src/games/birds/skills';
import { Blaster } from '../src/games/arcade/blaster';
import { Bricks } from '../src/games/arcade/bricks';
import { Slice } from '../src/games/arcade/slice';
import { Tower, landFloor } from '../src/games/arcade/tower';
import { segmentDistance, type ArcadeScene } from '../src/games/arcade/core';
import { DEFAULT_STATS, recordMatchStats } from '../src/platform/storage';

function setup(width = 1310, difficulty: 'easy' | 'medium' | 'hard' = 'medium') {
  let seed = 99;
  return { width, difficulty, random: () => (seed = (seed * 48271) % 2147483647) / 2147483647 };
}
const dt = 1 / 120;
function advance(game: ArcadeScene, seconds: number) {
  for (let i = 0; i < Math.floor(seconds * 120); i++) game.update(dt);
}

describe('Arcade frame loop and persistent scores', () => {
  it('keeps every game idle until the first input', () => {
    for (const Game of [Blaster, Slice, Tower, Bricks]) {
      const g = new Game(setup(920));
      const start = g.hud;
      advance(g, 1);
      expect(g.time).toBe(0);
      expect(g.hud).toEqual(start);
    }
  });
  it('stores best scores independently from the shared points multiplier', () => {
    const base = {
      id: 1,
      timestamp: 1,
      game: 'blaster',
      role: 'blaster',
      won: true,
      multiplier: 100,
      difficulty: 'medium',
    } as const;
    let s = recordMatchStats(DEFAULT_STATS, { ...base, score: 510, netDelta: 2000 });
    s = recordMatchStats(s, { ...base, id: 2, score: 30, netDelta: 5000 });
    expect(s.arcadeStats?.blaster).toMatchObject({ played: 2, won: 2, bestScore: 510 });
    expect(s.balance).toBe(DEFAULT_STATS.balance + 7000);
  });
});

describe('Blaster', () => {
  it('activates every species immediately on rescue, with independent art, timer, effect and journal id', () => {
    const signatures = new Set<string>();
    for (const art of birdArts) {
      const seen: number[] = [];
      const g = new Blaster({ ...setup(), onBird: (id) => seen.push(id) });
      g.begin();
      const cage = g.foes.find((f) => f.kind === 'box')!;
      cage.bird = art.id;
      g.input('move', cage.x);
      for (let step = 0; step < 240 && !seen.length; step++) g.update(dt);
      expect(seen).toEqual([art.id]);
      expect(g.hud.guest).toBe(art.id);
      expect(g.hud.casting?.id).toBe(art.id);
      expect(g.hud.casting?.name).toContain(art.skill);
      expect(g.waves.at(-1)).toMatchObject({ id: art.id, actual: art.base });
      expect(g.timers[2]).toBeGreaterThan(0);
      if (art.base === 0) expect(g.silence).toBeGreaterThan(1);
      if (art.base === 1) expect(g.fireRate).toBeGreaterThan(g.rate * 1.5);
      if (art.base === 6) expect(g.immune).toBeGreaterThan(2);
      if (art.base === 9) expect(g.barrels).toBeGreaterThanOrEqual(5);
      if (art.base === 10) expect(g.hp).toBe(6);
      signatures.add(art.key + '/' + art.accent);
    }
    expect(signatures.size).toBe(72);
  });
  it('can specialise or mix both gun evolutions after waves three and six', () => {
    for (const [first, second] of [
      ['ion', 'pulse'],
      ['pulse', 'pulse'],
      ['ion', 'ion'],
    ]) {
      const g = new Blaster(setup());
      g.begin();
      for (const [wave, id] of [
        [3, first],
        [6, second],
      ] as const) {
        g.wave = wave;
        // Resolve the boss, run the normal clear delay and select the actual offer.
        g['beginClear']();
        advance(g, 1.15);
        expect(g.stage).toBe('choice');
        expect(g.options.slice(0, 2).map((x) => x.id)).toEqual(['pulse', 'ion']);
        g.select(id);
        expect(g.wave).toBe(wave + 1);
      }
      expect(g.pulseLevel + g.ionLevel).toBe(2);
      expect(g.fireRate).toBeCloseTo(g.rate * (1 + 0.25 * g.pulseLevel));
      const forms = new Set();
      for (let i = 0; i < 170; i++) {
        g.update(dt);
        for (const shot of g.shots) forms.add(shot.form);
      }
      expect(forms.has('ion')).toBe(g.ionLevel > 0);
      expect(forms.has('pulse')).toBe(g.pulseLevel > 0);
    }
  });
  it('lets the myna echo a rescued heron, freezing a second time', () => {
    const g = new Blaster(setup());
    g.begin();
    const cage = g.foes.find((f) => f.kind === 'box')!;
    cage.bird = 0;
    g.input('move', cage.x);
    advance(g, 3.1);
    expect(g.leader).toBe(2);
    expect(g.hud.casting?.name).toContain('模仿夜鹭');
    expect(g.waves.at(-1)).toMatchObject({ id: 2, actual: 0 });
    expect(g.silence).toBeGreaterThan(0);
  });
  it('allows both loss by inaction and a complete 9-wave clear with choices', () => {
    const idle = new Blaster(setup());
    idle.begin();
    advance(idle, 30);
    if (idle.stage === 'choice') idle.select(idle.options[0].id);
    advance(idle, 30);
    expect(idle.result?.won).toBe(false);
    const g = new Blaster(setup());
    g.begin();
    const bosses = new Set<number>();
    let upgrades = 0;
    for (let i = 0; i < 120 * 140 && g.stage !== 'finished'; i++) {
      if (g.boss && g.rays.length) bosses.add(g.wave);
      if (g.stage === 'choice') {
        expect(new Set(g.options.map((o) => o.id)).size).toBe(3);
        const before = g.time;
        advance(g, 2);
        expect(g.time).toBe(before);
        const option = ['spread', 'damage', 'rapid', 'repair', 'blast', 'pierce'].find((name) =>
          g.options.some((c) => c.id === name),
        )!;
        g.select(option);
        g.select(option);
        upgrades++;
      }
      if (i % 32 === 0) {
        const enemy = g.foes
          .filter((f) => f.y > 0)
          .sort((a, b) => b.y + (b.kind === 'box' ? 30 : 0) - a.y - (a.kind === 'box' ? 30 : 0))[0];
        if (enemy) {
          const danger = g.rays.some(
            (r) => Math.abs(g.hero - r.x) < r.width * 0.7 && r.left < 0.66 && r.left > 0,
          );
          g.input('move', danger ? g.hero + (g.hero > g.w / 2 ? -199 : 199) : enemy.x);
        }
      }
      g.update(dt);
    }
    expect(bosses).toEqual(new Set([3, 6, 9]));
    expect(upgrades).toBe(8);
    expect(g.result?.won).toBe(true);
    expect(g.killed).toBeGreaterThan(90);
    const score = g.score;
    advance(g, 10);
    expect(g.score).toBe(score);
  });
  it('records the bird actually freed from a cage, then ends overdrive', () => {
    const sightings: number[] = [];
    const g = new Blaster({ ...setup(), onBird: (id) => sightings.push(id) });
    g.begin();
    const cage = g.foes.find((f) => f.kind === 'box')!;
    expect(cage.bird).toBeDefined();
    expect(sightings).toEqual([]);
    g.input('move', cage.x);
    advance(g, 2);
    expect(g.boost).toBeGreaterThan(0);
    expect(sightings).toEqual([cage.bird]);
    expect(g.guest).toBe(cage.bird);
    expect(g.barrels).toBeGreaterThanOrEqual(3);
    advance(g, 7);
    expect(g.boost).toBe(0);
    // Guest and wing birds can still independently grant additional lanes.
    expect([1, 3]).toContain(g.barrels);
  });
});

describe('Fruit strokes', () => {
  it('detects all three fruits even on a single large pointer jump, and never repeats a hit', () => {
    expect(segmentDistance(1, 3, 1, 1, 1, 1)).toBe(2);
    const g = new Slice(setup());
    g.begin();
    g.input('down', 10, 142);
    g.input('up', 1300, 142);
    expect(g.sliced).toBe(3);
    expect(g.bestBlade).toBe(3);
    expect(g.halves).toHaveLength(6);
    const score = g.score;
    g.input('down', 1300, 142);
    g.input('move', 10, 142);
    expect(g.score).toBe(score);
    g.interrupt();
    expect(g.trail).toHaveLength(0);
    advance(g, 30);
    expect(g.result?.won).toBe(false);
  });
  it('distinguishes bombs from golden fruit, and accepts a 60-second no-miss run', () => {
    const plates: number[] = [];
    const g = new Slice({ ...setup(), onBird: (id) => plates.push(id) });
    const start = g.hp;
    g.fruit[0].kind = -1;
    g.fruit[1].gold = true;
    g.begin();
    for (let i = 0; i < 120 * 62 && g.stage !== 'finished'; i++) {
      if (i % 6 === 0)
        for (const f of g.fruit) {
          if (f.cut || f.y > 470 || (f.kind === -1 && i !== 0)) continue;
          g.input('down', f.x - 4, f.y);
          g.input('up', f.x + 5, f.y);
        }
      g.update(dt);
    }
    expect(g.hp).toBeLessThan(start);
    expect(g.result?.won).toBe(true);
    expect(g.sliced).toBeGreaterThan(65);
    expect(plates).toEqual([1]);
  });
});

describe('Neon bricks', () => {
  it('attaches the next serve after losing the last ball, and ends after all lives', () => {
    const g = new Bricks(setup(1200));
    g.begin();
    for (let i = g.hp; i > 0; i--) {
      g.key();
      Object.assign(g.balls[0], { x: g.left + 18, y: 537, vx: 0, vy: 500 });
      advance(g, 0.1);
      expect(g.hp).toBe(i - 1);
      expect(g.docked).toBe(i > 1);
    }
    advance(g, 1);
    expect(g.result?.won).toBe(false);
  });
  it('clears all three layouts with a returning paddle, including narrow and wide boards', () => {
    for (const width of [760, 1250]) {
      const flock: number[] = [];
      const g = new Bricks({ ...setup(width), onBird: (id) => flock.push(id) });
      g.begin();
      g.input('down', width / 2);
      let zapped = false;
      for (let i = 0; i < 120 * 240 && g.stage !== 'finished'; i++) {
        if (g.docked) g.key();
        if (i % 10 === 0 && g.balls.length) {
          const target = g.balls.slice().sort((a, b) => b.y - a.y)[0];
          g.input('move', target.x);
        }
        g.update(dt);
        zapped = zapped || g.zaps.length > 0;
      }
      expect(zapped).toBe(true);
      expect(g.result?.won).toBe(true);
      expect(g.level).toBe(3);
      expect(g.broken).toBeGreaterThan(100);
      expect([...flock].sort()).toEqual([0, 1, 2]);
    }
  });
});

describe('Tower', () => {
  it('clips on either side and correctly handles a complete miss', () => {
    const base = { x: 100, w: 200, index: 0 };
    const drop = (x: number) => landFloor(base, { x, w: 200, index: 1 }, 14);
    expect(drop(60)).toMatchObject({ x: 100, w: 160, excess: 40, extraX: 60 });
    expect(drop(145)).toMatchObject({ x: 145, w: 155, excess: 45, extraX: 300 });
    expect(drop(99).perfect).toBe(true);
    expect(drop(399).w).toBe(0);
  });
  it('rewards three perfect landings, reaches the milestone and can cash out', () => {
    const residents: number[] = [];
    const g = new Tower({ ...setup(), onBird: (id) => residents.push(id) });
    g.begin();
    advance(g, 0.1);
    g.input('down');
    const width = g.top.w;
    for (let i = 2; i <= 20; i++) {
      advance(g, 0.21);
      for (let t = 0; t < 600 && Math.abs(g.current.x - g.top.x) > g.precision; t++) g.update(dt);
      g.input('down');
      expect(g.height).toBe(i);
      expect(g.top.resident).toBe((i - 2) % 3);
      if (i === 4) expect(g.top.w).toBeGreaterThan(width);
    }
    advance(g, 1);
    expect(g.stage).toBe('choice');
    expect(residents).toEqual([0, 1, 2]);
    g.select('collect');
    advance(g, 2);
    expect(g.result?.won).toBe(true);
  });
});
