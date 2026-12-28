import { it, expect, describe } from 'vitest';
import { portraitDeck, castFor } from '../src/games/birds/seatPortraits';
import { Squad } from '../src/games/squad/Squad';
import { responseFor } from '../src/games/squad/plumage';
import { gear, gateStats, makeGates, weapons, type Stats } from '../src/games/squad/gear';
import { nextWave, reportWave, convoyHull } from '../src/games/squad/director';
import { flankRate, validTools, toolChoices } from '../src/games/squad/mounts';
import {
  carry,
  depart,
  deliver,
  train,
  pinText,
  renovate,
  startingStation,
  validDeparture,
  validStation,
  type Station,
} from '../src/games/squad/station';
import { validMigration, type MigrationSave } from '../src/games/squad/checkpoint';
import { activePins } from '../src/games/squad/signals';
import { screenX } from '../src/games/squad/projection';

const stream = (n: number) => () => (n = (n * 48271) % 2147483647) / 2147483647;
const plain: Stats = { count: 1, armor: 2, attack: 1, rapid: 1, crit: 0.05 };
describe('轮换鸟友和护鸟站', () => {
  it('seats every species once in 24 three-player games, independent of who wins the bid', () => {
    const deck = portraitDeck(stream(7));
    expect(deck).toHaveLength(72);
    expect(new Set(Array.from({ length: 24 }, (_, i) => castFor(deck, i, 3)).flat()).size).toBe(72);
    expect(castFor(deck, 5, 3)).toEqual(castFor(deck, 5, 3));
    expect(castFor(deck, 0, 3)).not.toEqual(castFor(portraitDeck(stream(9)), 0, 3));
  });
  it('banks partial rescues once, allows a short trip, and survives long-trip retries', () => {
    const a = startingStation(),
      r = { gates: 2, birds: 2, convoys: 0, kills: 32, won: false, score: 1080, combo: 18 };
    const b = deliver(a, 'aa', true, 0, r);
    expect(b.supplies).toBe(6);
    const c = deliver(b, 'xx', false, 4, { ...r, score: 3600 });
    expect(c.supplies).toBe(21);
    expect(deliver(c, 'aa', true, 0, r)).toEqual(c);
    const d = deliver(c, 'aa', true, 0, { ...r, won: true, gates: 48, birds: 72, convoys: 12, kills: 1400 });
    expect(d.totals.birds).toBe(74);
    expect(d.supplies).toBe(319);
    expect(d.records[5].wins).toBe(1);
    expect(d.records[4].score).toBe(3600);
    expect(
      deliver(d, 'aa', true, 0, { ...r, won: true, gates: 48, birds: 72, convoys: 12, kills: 1400 }),
    ).toEqual(d);
    expect(validStation(d)).toBe(true);
    expect(validStation({ ...d, supplies: -1 })).toBe(false);
  });
  it('never silently replaces a pin, debits once, and supports 72 distinct abilities up to level 3', () => {
    let s = startingStation();
    expect(renovate(s)).toBe(s);
    expect(train(s, 0)).toBe(s);
    expect(carry(s, 1)).toBe(s);
    expect(carry(s, 22)).toBe(s);
    s = carry(s, 1, 0);
    expect(s.active).toEqual([1]);
    s = renovate({ ...s, supplies: 126 });
    s = carry(s, 2);
    s = train(train(s, 2), 2);
    expect(s.supplies).toBe(0);
    expect(s.pins[2]).toBe(3);
    expect(s.active).toEqual([1, 2]);
    const d = depart(s);
    expect(validDeparture(d)).toBe(true);
    expect(validDeparture({ ...d, level: 1 })).toBe(false);
    expect(new Set(Array.from({ length: 72 }, (_, i) => pinText(i, 1))).size).toBe(72);
    const wild = activePins(Array(72).fill(3));
    expect(new Set(wild.map((x) => x.base + '-' + x.accent)).size).toBe(60);
    for (const w of wild) expect(w.value).toBeGreaterThan(activePins(Array(72).fill(2))[w.id - 12].value);
  });
  it('freezes the chosen departure for an ongoing high-difficulty migration', () => {
    let s: Station = { ...startingStation(), level: 6, pins: Array(72).fill(3), active: [1, 2, 3, 10] };
    const saves: MigrationSave[] = [];
    const store = {
      save: null,
      commit: (k: MigrationSave | null) => {
        if (k) saves.push(k);
        return true;
      },
      station: { read: () => s, write: () => true },
    };
    const setup = { width: 321, difficulty: 'easy' as const, random: stream(777) };
    const g = new Squad(setup, undefined, [], store);
    g.select('level-4');
    g.begin();
    expect(g.level).toBe(4);
    expect(g.stats.attack).toBeCloseTo(1.3);
    expect(g.stats.count).toBe(4);
    expect(g.rerolls).toBe(5);
    expect(g.stats.rapid).toBeCloseTo(1.24);
    expect(g.reach).toBe(29);
    expect(validMigration(saves[0])).toBe(true);
    expect(validMigration({ ...saves[0], difficulty: 5 })).toBe(false);
    expect(validMigration({ ...saves[0], tools: [{ gun: 0, rank: 1 }] })).toBe(false);
    s = startingStation();
    const resumed = new Squad(setup, undefined, [], { ...store, save: saves[0] });
    resumed.select('resume');
    resumed.begin();
    expect(resumed.level).toBe(4);
    expect(resumed.stats).toEqual(g.stats);
    expect(resumed.departure).toEqual(g.departure);
  });
});
describe('护羽行动的强化、援军和闪避反击', () => {
  it('applies x2 and x4 even at the crew limit, with separate temporary and permanent gates', () => {
    const rnd = stream(42);
    const start = makeGates(0, plain, {}, rnd);
    expect(start.map((g) => gateStats(plain, g, {}).count)).toEqual([4, 2]);
    const full = { ...plain, count: 30, armor: 12 };
    const forks = makeGates(2, full, {}, rnd);
    expect(forks.map((g) => g.factor).sort()).toEqual([2, 4]);
    const initial = gear(weapons[0], full, {}).power;
    for (const option of forks) {
      const next = gateStats(full, option, {});
      expect(Math.abs(gear(weapons[0], next, {}).power - initial * option.factor!)).toBeLessThan(3);
    }
    expect(
      makeGates(3, full, {}, rnd)
        .map((x) => x.burst)
        .sort(),
    ).toEqual([2, 4]);
  });
  it('reacts to losses and fast clears without changing the power already earned', () => {
    const pace = { pressure: 0, previousPower: 260 };
    const ahead = reportWave(
      pace,
      { loss: 0, near: 0, kills: 100, size: 103 },
      { ...plain, count: 18 },
      1200,
    );
    const hurt = reportWave(pace, { loss: 5, near: 8, kills: 93, size: 103 }, { ...plain, count: 3 }, 1200);
    expect(nextWave(9, ahead, 1).size).toBeGreaterThan(nextWave(9, hurt, 1).size);
    expect(nextWave(9, ahead, 1).speed).toBeGreaterThan(nextWave(9, hurt, 1).speed);
    expect(convoyHull(3, 1, ahead, 4800)).toBe(convoyHull(3, 1, ahead, 1200));
    expect(convoyHull(8, 4, ahead, 4800)).toBeGreaterThan(convoyHull(8, 1, ahead, 4800));
  });
  it('supports all 18 leader and instrument combinations and the two distinct supporting slots', () => {
    const names = new Set<string>();
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) names.add(responseFor(i, j).name);
      expect(toolChoices(i, [])).toHaveLength(5);
    }
    expect(names.size).toBe(18);
    const slots = [
      { gun: 1, rank: 3 },
      { gun: 4, rank: 2 },
    ];
    expect(validTools(0, slots)).toBe(true);
    expect(validTools(1, slots)).toBe(false);
    expect(toolChoices(0, slots)).toEqual(['flank-4']);
    expect(flankRate(slots)).toBeCloseTo(1.66);
  });
  it('can resume the two strongest stages, avoid a follow-up net, and convert shots to an actual counter', () => {
    for (const level of [3, 4]) {
      const history: MigrationSave[] = [];
      const setup = { width: 340, difficulty: 'easy' as const, random: stream(212) };
      const k = new Squad(setup, undefined, [], {
        save: null,
        commit: (s) => {
          if (s) history.push(s);
          return true;
        },
      });
      k.begin();
      const save: MigrationSave = {
        ...history[0],
        checkpoint: 'boss',
        cleared: 4,
        difficulty: level,
        tools: [
          { gun: 3, rank: 2 },
          { gun: 2, rank: 1 },
        ],
        stats: { ...plain, armor: 9, attack: 5, count: 19 },
      };
      expect(validMigration(save)).toBe(true);
      const g = new Squad(setup, undefined, [], { save, commit: () => true });
      g.select('resume');
      g.begin();
      let charge = 0,
        second = false;
      for (let k = 0; k < 3600 && g.boss; k++) {
        const a = g.alarm;
        let aim = g.boss.x;
        if (a && !a.fired) {
          const safe = Array.from(
            { length: 60 },
            (_, i) => Math.min(g.sideBound, 4.25) * (i / 29.5 - 1),
          ).filter((x) => a.zones.every((h) => Math.abs(x - h.x) > h.radius + 0.1));
          expect(safe.length).toBeGreaterThan(0);
          aim = safe[Math.floor(safe.length / 2)];
        }
        const old = g.boss.health,
          sc = g.storedStrike,
          was = g.secondCast;
        g.input('move', screenX(g.w, aim, 0), 0);
        g.update(1 / 120);
        second ||= g.secondCast;
        charge = Math.max(charge, g.storedStrike);
        if (was && !g.secondCast && g.boss) {
          expect(old - g.boss.health).toBeGreaterThanOrEqual(sc - 0.01);
          expect(g.supplies).toBe(0);
          break;
        }
      }
      expect(second).toBe(true);
      expect(charge).toBeGreaterThan(0);
      expect(g.stats.armor).toBe(9);
    }
  });
});
