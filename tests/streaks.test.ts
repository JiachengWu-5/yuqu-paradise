import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_STATS,
  loadStats,
  recordMatchStats,
  saveStats,
  setPlayerBalance,
} from '../src/platform/storage';
import { gameIds, type GameId, type MatchHistoryItem, type PlayerStats } from '../src/platform/types';

const key = 'qingyi.stats.v1';
let storage: Map<string, string>;
let index = 0;
function result(game: GameId, won: boolean, draw = false): MatchHistoryItem {
  return {
    game,
    won,
    draw,
    role: game,
    id: ++index,
    timestamp: Date.now(),
    difficulty: 'medium',
    score: 24,
    netDelta: won ? 60 : 15,
    multiplier: 1,
  };
}
const finish = (stats: PlayerStats, id: GameId, won = true, draw = false) =>
  recordMatchStats(stats, result(id, won, draw));
const streak = (currentStreak: number, maxStreak = currentStreak) => ({ currentStreak, maxStreak });

describe('Individual and combined winning streaks', () => {
  beforeEach(() => {
    storage = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => storage.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  it('includes all 24 games, resets only the one that lost and never loses a record outside the 24-match log', () => {
    expect(new Set(gameIds).size).toBe(24);
    let live = loadStats();
    for (let run = 0; run < 3; run++) for (const id of gameIds) live = finish(live, id);
    expect(live).toMatchObject(streak(72));
    expect(live.history).toHaveLength(24);
    live = finish(live, 'redfive', false);
    expect(live).toMatchObject(streak(0, 72));
    for (const id of gameIds) {
      expect(loadStats().arcadeStats?.[id]).toMatchObject(id === 'redfive' ? streak(0, 3) : streak(3));
    }
    for (let i = 0; i < 39; i++) live = finish(loadStats(), 'uno');
    expect(live.history.every((h) => h.game === 'uno')).toBe(true);
    expect(live.arcadeStats?.uno).toMatchObject(streak(42));
    expect(live.arcadeStats?.monopoly).toMatchObject(streak(3));
    expect(live.arcadeStats?.redfive).toMatchObject(streak(0, 3));
    live = finish(loadStats(), 'redfive');
    expect(live.arcadeStats?.redfive).toMatchObject({ ...streak(1, 3), played: 5, won: 4 });
    expect(live).toMatchObject(streak(40, 72));
    expect(DEFAULT_STATS.arcadeStats).toEqual({});
  });
  it('draws and changes to points leave the run intact, including mahjong kong payouts. A consolation payout on a loss breaks it', () => {
    let s = finish(finish(loadStats(), 'xiangqi'), 'mahjong');
    s = finish(finish(s, 'xiangqi', false, true), 'mahjong', false, true);
    s = setPlayerBalance(s, 5200);
    expect(loadStats()).toMatchObject({ ...streak(2), gamesWon: 2, gamesPlayed: 4, balance: 5200 });
    expect(s.arcadeStats?.mahjong).toMatchObject(streak(1));
    expect(s.arcadeStats?.xiangqi).toMatchObject(streak(1));
    const loss = finish(s, 'mahjong', false);
    expect(loss).toMatchObject(streak(0, 2));
    expect(loss.arcadeStats?.mahjong).toMatchObject(streak(0, 1));
    expect(loss.arcadeStats?.xiangqi).toMatchObject(streak(1));
    expect(loss.balance).toBeGreaterThan(s.balance);
  });
  it('reconstructs known per-game streaks from older totals and recent outcomes without altering balances, order or reapplying them', () => {
    const history = [
      result('redfive', true),
      result('flap', false),
      result('redfive', true),
      result('redfive', true),
      result('redfive', false),
      result('uno', true),
      result('redfive', true),
      result('uno', false),
      result('tower', true),
    ].reverse();
    const old = {
      ...DEFAULT_STATS,
      balance: 8300,
      gamesPlayed: 200,
      gamesWon: 122,
      currentStreak: 1,
      maxStreak: 11,
      history,
      arcadeStats: {
        redfive: { played: 9, won: 7, bestScore: 5000 },
        uno: { played: 5, won: 2, bestScore: 930 },
        spider: { played: 39, won: 39, bestScore: 720 },
      },
    };
    storage.set(key, JSON.stringify(old));
    const s = loadStats();
    expect(s).toMatchObject({ ...streak(1, 11), balance: 8300, gamesPlayed: 200, gamesWon: 122, history });
    expect(s.arcadeStats?.redfive).toEqual({ ...streak(1, 3), played: 9, won: 7, bestScore: 5000 });
    expect(s.arcadeStats?.uno).toMatchObject(streak(0, 1));
    expect(s.arcadeStats?.flap).toMatchObject(streak(0));
    expect(s.arcadeStats?.tower).toMatchObject(streak(1));
    expect(s.arcadeStats?.spider).toMatchObject(streak(39));
    const updated = finish(s, 'redfive');
    expect(updated.arcadeStats?.redfive).toMatchObject({ ...streak(2, 3), bestScore: 5000 });
    expect(loadStats()).toEqual(updated);
  });
  it('two games with the same local match number do not cancel a win. A full reset also clears individual records', () => {
    const once = result('doudizhu', true);
    const s = recordMatchStats(finish(loadStats(), 'uno'), once);
    const next = recordMatchStats(s, { ...once, game: 'xiangqi', role: 'xiangqi' });
    expect(next).toMatchObject(streak(3));
    expect(next.arcadeStats?.xiangqi).toMatchObject(streak(1));
    saveStats({ ...DEFAULT_STATS, history: [], arcadeStats: {} });
    expect(loadStats()).toEqual(DEFAULT_STATS);
    storage.set(key, '{');
    expect(loadStats()).toEqual(DEFAULT_STATS);
  });
});
