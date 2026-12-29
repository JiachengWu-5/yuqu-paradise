import { describe, expect, it, vi } from 'vitest';
import { recentDays, withDailyDraw, type RecordBook } from '../src/platform/daily';
import { deal, pick, provesSolvable, shuffleRemaining } from '../src/games/trio/engine';
import {
  createLlkGrid,
  findAnyLlkPair,
  removeLlkPair,
  shuffleLlkGrid,
} from '../src/games/lianliankan/engine/llkEngine';

describe('每日挑战重排', () => {
  const daily = { day: '2028-02-29' };
  it.each(['easy', 'hard'] as const)('鸟了个鸟 %s 连续洗牌、撤回和再次重开均可复现', (level) => {
    const run = () => {
      const board = withDailyDraw('trio', daily, (r) => deal(level, r));
      const chosen = pick(board, board.route[0]);
      if (!chosen.ok) throw Error('首张提示不可用');
      expect(chosen.next).toHaveProperty('dailyCursor', board.dailyCursor);
      const remix = () =>
        withDailyDraw('trio', daily, (r) => shuffleRemaining(chosen.next, r), board.dailyCursor);
      const a = remix();
      expect(a).toEqual(remix());
      const b = withDailyDraw('trio', daily, (r) => shuffleRemaining(a, r), a.dailyCursor);
      expect(b.birds).not.toEqual(a.birds);
      expect(provesSolvable(a)).toBe(true);
      expect(provesSolvable(b)).toBe(true);
      return [board, a, b];
    };
    const first = run();
    const random = vi.spyOn(Math, 'random').mockImplementation(() => {
      throw Error('意外使用普通随机源');
    });
    try {
      expect(run()).toEqual(first);
    } finally {
      random.mockRestore();
    }
  });
  it('百鸟连连看消除后的手动重排与死局重排连续使用同一随机流', () => {
    const play = (day: string) => {
      const game = withDailyDraw('lianliankan', { day }, (r) => ({ grid: createLlkGrid('hard', r) }));
      const pair = findAnyLlkPair(game.grid)!;
      const remaining = removeLlkPair(game.grid, pair.a, pair.b, 'down');
      const a = withDailyDraw(
        'lianliankan',
        { day },
        (r) => ({ grid: shuffleLlkGrid(remaining, r) }),
        game.dailyCursor,
      );
      const b = withDailyDraw(
        'lianliankan',
        { day },
        (r) => ({ grid: shuffleLlkGrid(a.grid, r) }),
        a.dailyCursor,
      );
      expect(a.dailyCursor).not.toBe(b.dailyCursor);
      expect(a.grid).not.toEqual(b.grid);
      expect(findAnyLlkPair(b.grid)).toBeTruthy();
      return [game, a, b];
    };
    expect(play(daily.day)).toEqual(play(daily.day));
    expect(play('2028-03-01')).not.toEqual(play(daily.day));
    const normal = withDailyDraw('lianliankan', undefined, (r) => ({ grid: createLlkGrid('easy', r) }));
    expect(normal.dailyCursor).toBeUndefined();
  });
  it('只保留含当天的 60 个自然日，跨闰年与缺席天数不延长窗口', () => {
    const book: RecordBook = {};
    for (let i = 0; i < 90; i++) book[new Date(Date.UTC(2028, 2, 1 - i)).toISOString().slice(0, 10)] = {};
    const cut = recentDays(book, '2028-03-01');
    expect(Object.keys(cut)).toHaveLength(60);
    expect(Object.keys(cut)[0]).toBe('2028-01-02');
    expect(cut['2028-02-29']).toBeDefined();
    expect(cut['2028-03-01']).toBeDefined();
    expect(Object.keys(recentDays(book, '2028-04-01'))).toHaveLength(29);
    expect(Object.keys(book)).toHaveLength(90);
  });
});
