import { describe, expect, it } from 'vitest';
import { dailyGames, dayString, openingRng, openingSeed, type RecordBook } from '../src/platform/daily';
import { createSpiderState } from '../src/games/spider/engine/spiderEngine';
import { deal, provesSolvable } from '../src/games/trio/engine';
import { createLlkGrid, findAnyLlkPair } from '../src/games/lianliankan/engine/llkEngine';
import { createPlumpState, dailySeed } from '../src/games/plump/physics';
import { awardIds, earn, awardProgress, validAwards } from '../src/ui/honors';
import { games } from '../src/ui/games';
import { DEFAULT_STATS, recordMatchStats } from '../src/platform/storage';
import { feats } from '../src/platform/milestones';
import { readStudy } from '../src/games/practice/progress';

describe('离线馆藏与每日挑战', () => {
  it('uses the local date and a distinct stable sequence for each game', () => {
    const day = dayString(new Date(2027, 0, 5, 0, 10));
    expect(day).toBe('2027-01-05');
    const seeds = dailyGames.map((id) => openingSeed(id, day));
    expect(new Set(seeds).size).toBe(4);
    expect(dailySeed(new Date(2027, 0, 5, 23, 59))).toBe(seeds[3]);
    const setup = (d: string) => {
      const spider = createSpiderState(1, 1, openingRng('spider', { day: d }));
      const trio = deal('hard', openingRng('trio', { day: d }));
      const llk = createLlkGrid('medium', openingRng('lianliankan', { day: d }));
      const plump = createPlumpState('daily', openingSeed('plump', d));
      expect(provesSolvable(trio)).toBe(true);
      expect(findAnyLlkPair(llk)).not.toBeNull();
      return [spider, trio, llk, plump];
    };
    const a = setup(day),
      b = setup('2027-01-06');
    expect(setup(day)).toEqual(a);
    b.forEach((v, i) => expect(v).not.toEqual(a[i]));
  });
  it('exposes 24 games across six groups and all 36 local cosmetic achievements can be earned', () => {
    expect(games.length).toBe(24);
    expect(new Set(awardIds).size).toBe(36);
    const categories = new Set(games.map((g) => g.group));
    expect(categories.size).toBe(6);
    for (const group of categories) expect(games.filter((g) => g.group === group)).toHaveLength(4);
    let stats = DEFAULT_STATS;
    const book: RecordBook = {};
    const study = readStudy();
    const base = { unlocked: [], crest: '', frame: 0, gold: false };
    expect(awardProgress(earn(stats, 0, 0, {}, study, {}), base)).toEqual(base);
    expect(validAwards({ ...base, gold: true })).toBe(false);
    expect(validAwards({ ...base, frame: 1 })).toBe(false);
    for (let k = 0; k < 5; k++)
      for (const { id } of games) {
        stats = recordMatchStats(stats, {
          id: k,
          timestamp: 1,
          game: id,
          role: id,
          won: true,
          netDelta: 1,
          multiplier: 1,
          difficulty: 'easy',
        });
      }
    for (let d = 1; d <= 7; d++)
      book['2026-12-0' + d] = Object.fromEntries(
        dailyGames.map((id) => [id, { best: 42, plays: 1, won: true }]),
      );
    Object.values(study).forEach((arr) => arr.fill(3));
    const before = JSON.stringify(stats);
    const awards = awardProgress(
      earn(stats, 72, 18, book, study, Object.fromEntries(feats.map((k) => [k, true]))),
      base,
    );
    expect(awards.unlocked).toEqual(awardIds);
    expect(validAwards({ ...awards, crest: 'rookery', frame: 3, gold: true })).toBe(true);
    expect(awardProgress([], awards)).toEqual(awards);
    expect(JSON.stringify(stats)).toBe(before);
  });
});
