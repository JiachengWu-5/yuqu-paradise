import { afterEach, describe, expect, it, vi } from 'vitest';
import { Flap, flightTarget } from '../src/games/arcade/flap';
import { observe, readJournal } from '../src/games/birds/journal';
import { readGuide, recordBird } from '../src/games/squad/birds';

const dt = 1 / 120;
function flight(width = 1000, difficulty: 'easy' | 'medium' | 'hard' = 'medium') {
  let seed = 7;
  return new Flap({ width, difficulty, random: () => (seed = (seed * 48271) % 2147483647) / 2147483647 });
}

describe('扑扑飞鸟', () => {
  it('keeps the chosen bird and moves the first opening ahead of the player on resize', () => {
    const g = flight(610);
    g.select('bird-1');
    g.fitPreview(1500);
    expect(g.lead).toBe(1);
    expect(g.gates[0].x - g.x).toBeGreaterThan(300);
    expect(g.gates.at(-1)!.x).toBeGreaterThan(g.w);
    g.begin();
    g.fitPreview(670);
    g.select('bird-2');
    expect([g.w, g.lead]).toEqual([1500, 1]);
    for (let i = 0; i < 300; i++) g.update(dt);
    expect(g.result?.won).toBe(false);
    expect(g.through).toBe(0);
  });
  it('records the selected flyer once, only after a successful interaction', () => {
    const seen: number[] = [];
    const g = new Flap({ width: 1050, difficulty: 'easy', onBird: (id) => seen.push(id) });
    g.select('bird-2');
    g.begin();
    expect(seen).toEqual([]);
    g.gates[0].x = g.x;
    g.gates[0].center = g.y;
    g.update(dt);
    expect(g.feathers).toBe(1);
    expect(seen).toEqual([2]);
    g.gates[0].x = g.x - 65;
    g.update(dt);
    expect(seen).toEqual([2]);
  });
  it('protects against duplicate taps and distinguishes the three flight traits', () => {
    const games = [0, 1, 2].map((i) => {
      const g = flight();
      g.select('bird-' + i);
      g.begin();
      g.update(dt);
      const speed = g.vy;
      g.input('down');
      expect(g.vy).toBe(speed);
      g.gates[0].x = g.x;
      g.gates[0].center = g.y;
      g.update(dt);
      return g;
    });
    expect(games[0].gravity).toBeLessThan(games[2].gravity);
    expect(games[1].vy).toBeLessThan(games[2].vy);
    expect(games[2].score).toBe(2 * games[1].score);
    for (const g of games) expect(g.feathers).toBe(1);
  });
  it.each(['easy', 'medium', 'hard'] as const)(
    'allows every species to continue after the target on %s',
    (difficulty) => {
      for (let id = 0; id < 72; id++) {
        const g = flight(id % 2 ? 610 : 1500, difficulty);
        g.select('bird-' + id);
        expect(g.lead).toBe(id);
        g.begin();
        for (let i = 0; i < 120 * 40 && !g.settling && g.through <= flightTarget; i++) {
          if (i % 4 === 0) {
            const gate = g.gates.find((b) => !b.passed && b.x >= g.x - 39)!;
            if (g.vy > 0 && g.y + (4 / 240) * g.vy > gate.center + [26, 33, 28, 28, 28, 28][g.trait])
              g.input('down');
          }
          g.update(dt);
        }
        expect(g.through).toBeGreaterThan(flightTarget);
        expect(g.stage).toBe('playing');
        for (let j = 0; j < 300; j++) g.update(dt);
        expect(g.result?.won).toBe(true);
      }
    },
  );
});

describe('鸟友图鉴', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('imports existing rescues, records the first encounter only, and ignores invalid IDs', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    recordBird(0);
    recordBird(0);
    observe('watch', 1, -1, 72, 2.2);
    observe('ranger', 1, 2);
    recordBird(1);
    expect(readGuide().slice(0, 3)).toEqual([2, 1, 0]);
    expect(readJournal().slice(0, 4)).toEqual(['squad', 'watch', 'ranger', null]);
    observe('lianliankan', ...Array.from({ length: 72 }, (_, i) => i));
    expect(readJournal().filter(Boolean)).toHaveLength(72);
    expect(readJournal()[1]).toBe('watch');
    store.set('qingyi.sightings.v1', '["toString","__proto__",5,"unknown"]');
    expect(readJournal().slice(0, 4)).toEqual(['squad', 'squad', null, null]);
  });
  it('does not interrupt the game when storage is corrupted or disabled', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => '{',
      setItem: () => {
        throw new Error('storage full');
      },
    });
    expect(() => {
      recordBird(7);
      observe('trio', 9);
    }).not.toThrow();
    expect(readJournal()).toEqual(new Array(72).fill(null));
  });
});
