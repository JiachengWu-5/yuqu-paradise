import { describe, expect, it, vi } from 'vitest';
import { Chess } from 'chess.js';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chessKey, chessPerformance, initial, pieceOrder, birdPieces } from '../src/games/chess/game';
import { rookeryKey } from '../src/games/rookery/game';
import { survivorKey } from '../src/games/survivor/key';
import { speciesNames } from '../src/games/birds/species';
import { exitCopy, GAME_REGISTRY } from '../src/ui/gameRegistry';
import { games } from '../src/ui/games';

describe('国际象棋 · 飞鸟棋子与成绩', () => {
  it('双方共十二枚造型在图集中独立，六种鸟均能对应图鉴', () => {
    const art = pieceOrder.flatMap((key) => {
      const { row, column, name, bird } = birdPieces[key];
      expect(speciesNames[bird]).toContain(name);
      return [row * 4 + column, row * 4 + column + 1];
    });
    expect(art.sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i));
  });
  it('同样获胜，难度、用时回合和子力各自影响成绩，双方轮流对弈不享用电脑难度加分', () => {
    const board = new Chess();
    for (const san of ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']) board.move(san);
    expect(board.isCheckmate()).toBe(true);
    const position = { ...initial('w', 1), moves: board.history({ verbose: true }) };
    const slow = new Chess();
    for (const san of ['Nf3', 'Nf6', 'Ng1', 'Ng8', ...board.history()]) slow.move(san);
    expect(slow.fen().split(' ')[0]).toBe(board.fen().split(' ')[0]);
    const score = chessPerformance(board, position, true, false);
    expect(score).toBeGreaterThan(1000);
    expect(chessPerformance(board, { ...position, depth: 2 }, true, false)).toBe(score + 300);
    expect(
      chessPerformance(slow, { ...position, moves: slow.history({ verbose: true }) }, true, false),
    ).toBeLessThan(score);
    expect(chessPerformance(board, { ...position, depth: 2, mode: 'both' }, true, false)).toBe(score - 300);
    expect(chessPerformance(board, position, false, true)).toBeLessThan(score);
    expect(chessPerformance(board, position, false, false)).toBe(5);
    expect(chessPerformance(board, { ...position, mode: 'b' }, false, false)).toBe(0);
  });
});

describe('存档导入保护', () => {
  it('成功导入后，在刷新前写入与删除都失效', async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => data.get(k),
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    });
    vi.resetModules();
    try {
      const { freezeSavesForReload, saveJson, removeKey } = await import('../src/platform/save');
      const keys = [chessKey, rookeryKey, survivorKey];
      for (const key of keys) expect(saveJson(key, 'imported')).toBe(true);
      freezeSavesForReload();
      for (const key of keys) {
        expect(saveJson(key, 'stale')).toBe(false);
        expect(removeKey(key)).toBe(false);
        expect(data.get(key)).toBe('"imported"');
      }
    } finally {
      vi.unstubAllGlobals();
      vi.resetModules();
    }
  });
  it('局内代码不得直接写本地存储，避免卸载清理或回后台绕开冻结', () => {
    function files(dir: string): string[] {
      return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : [],
      );
    }
    const direct = files('src/games').filter((path) =>
      /localStorage\s*\.\s*(setItem|removeItem|clear)\s*\(/.test(readFileSync(path, 'utf8')),
    );
    expect(direct).toEqual([]);
  });
  it('24 个大厅入口和登记表一致，守林可续玩并准确说明', () => {
    expect(games).toHaveLength(24);
    expect(games.map((g) => g.id).sort()).toEqual(Object.keys(GAME_REGISTRY).sort());
    expect(GAME_REGISTRY.survivor.resume).toBe(true);
    expect(exitCopy('survivor', { runSave: true })).toContain('继续守林');
    expect(exitCopy('survivor', { runSave: false })).not.toContain('继续守林');
  });
});
