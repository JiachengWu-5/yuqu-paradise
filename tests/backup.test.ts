import { readLineups, rememberLineup, setShortcut } from '../src/games/birds/lineup';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backupKeys, exportBackup, previewBackup, importBackup, fileLimit } from '../src/platform/backup';
import {
  DEFAULT_SETTINGS,
  DEFAULT_STATS,
  saveSettings,
  recordMatchStats,
  loadStats,
} from '../src/platform/storage';
import { saveJson } from '../src/platform/save';
import { rememberStart, readRecent } from '../src/platform/recent';
import { dailyScore, readDaily, recordDaily, validDaily } from '../src/platform/daily';
import { feat } from '../src/platform/milestones';
import { storeAwards } from '../src/ui/honors';
import { markStudy } from '../src/games/practice/progress';
import { rememberNote } from '../src/games/birds/fieldNotes';
import { observe } from '../src/games/birds/journal';
import { setWallpaper } from '../src/games/watch/wallpaper';
import { capture, frameAt, startTour, storePhotos, subjects } from '../src/games/watch/engine';
import { save as saveRed, start as deal, read as readRed } from '../src/games/redfive/session';
import { newJourney, readRun, saveRun } from '../src/games/ranger/engine';
import { startingStation, stationKey } from '../src/games/squad/station';
import { Squad } from '../src/games/squad/Squad';
import { recordBird } from '../src/games/squad/birds';
import { chessKey, initial, loadChess } from '../src/games/chess/game';
import { survivorKey } from '../src/games/survivor/key';
import { Survival } from '../src/games/survivor/game';
import { snapshot, loadSurvival } from '../src/games/survivor/checkpoint';
import { rookeryKey, startRookery } from '../src/games/rookery/game';
import { saveMeadowRun } from '../src/games/meadow/checkpoint';
import { createMeadowState, placeBird, stepMeadow } from '../src/games/meadow/engine';
import { saveArkRun } from '../src/games/arkbirds/checkpoint';
import { createArkState, stepArk } from '../src/games/arkbirds/engine';
import { createPlumpState, dropPlumpBird } from '../src/games/plump/physics';
import { loadPlumpRun, savePlumpRun } from '../src/games/plump/checkpoint';
function memory() {
  const values = new Map<string, string>();
  const store = {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => {
      values.set(k, v);
    },
    removeItem: (k: string) => {
      values.delete(k);
    },
  };
  vi.stubGlobal('localStorage', store);
  return { values, store };
}
afterEach(() => vi.unstubAllGlobals());

describe('换机和存档文件', () => {
  it('tracks both trio difficulty records while awarding one daily stamp', () => {
    memory();
    const day = '2027-05-03';
    recordDaily('trio', day, true, 330, false);
    expect(dailyScore(readDaily()[day].trio, true)).toBeUndefined();
    recordDaily('trio', day, true, 770, true);
    recordDaily('trio', day, true, 260, false);
    const page = readDaily()[day];
    expect(Object.keys(page)).toEqual(['trio']);
    expect(page.trio).toMatchObject({ plays: 3, won: true, best: 770 });
    expect(dailyScore(page.trio, false)).toEqual({ plays: 2, won: true, best: 330 });
    expect(dailyScore(page.trio, true)).toEqual({ plays: 1, won: true, best: 770 });
    expect(validDaily({ [day]: { trio: { ...page.trio, easy: { won: 'yes' } } } })).toBe(false);
  });
  it('round-trips all supported entries including a migration, original red-five deal and separate nests', () => {
    const { values } = memory();
    rememberLineup('blaster', [71, 35]);
    rememberLineup('flap', 24);
    rememberLineup('squad', setShortcut(readLineups().squad, 3, 63));
    saveSettings({ ...DEFAULT_SETTINGS, hapticStrength: 'strong' });
    recordMatchStats(DEFAULT_STATS, {
      id: 2,
      timestamp: 10,
      game: 'chess',
      role: 'chess',
      netDelta: 82,
      won: true,
      score: 308,
      multiplier: 1,
      difficulty: 'medium',
    });
    recordDaily('trio', '2026-11-30', true, 312);
    feat('assembly');
    storeAwards({ unlocked: ['chess'], crest: 'chess', frame: 0, gold: false });
    for (const id of ['plump', 'chess', 'plump'] as const) rememberStart(id);
    expect(readRecent()).toEqual(['plump', 'chess']);
    observe('watch', 0, 26, 47);
    markStudy('xiangqi', 15, 2);
    rememberNote(2);
    const frame = frameAt(
      startTour(0, 'medium', () => 0.5),
      1450,
      0,
    );
    const b = subjects(frame).find((b) => !b.flight)!;
    const photo = capture(frame, { x: b.x, y: b.y }, 1, 100)!;
    storePhotos([photo]);
    expect(setWallpaper(photo)).toBe(true);
    const book = deal().book;
    saveRed(book);
    recordBird(22);
    const r = newJourney(4, 'medium');
    saveRun(r);
    saveJson('qingyi.ranger.secrets.v1', [1, 2, 3, 4]);
    saveJson(stationKey, startingStation());
    const g = new Squad({ width: 302, difficulty: 'medium', random: Math.random }, () => {}, [], {
      save: null,
      commit: (s) => !s || saveJson('yuqu.squad.migration.v1', s),
    });
    g.select('bird-71');
    g.begin();
    saveJson(chessKey, { ...initial(), moves: [{ from: 'd2', to: 'd4' }] });
    saveJson(rookeryKey, startRookery(2, 1));
    const survival = new Survival(4, 0, 360);
    survival.update(1 / 30, 0, 1);
    saveJson(survivorKey, snapshot(survival));
    const meadow = createMeadowState(0);
    placeBird(meadow, 'sunbird', 0, 1);
    const ark = createArkState(1);
    for (let n = 0; n < 580; n++) {
      stepMeadow(meadow, 1 / 60);
      stepArk(ark, 1 / 60);
    }
    saveMeadowRun(meadow);
    saveArkRun(ark);
    saveJson('qingyi.arkbirds.v1', { stars: { 1: 2 }, elites: [] });
    saveJson('qingyi.meadow.cleared.v1', [1, 2]);
    saveJson('qingyi.plump.best.v1', { classic: 128 });
    for (const mode of ['classic', 'daily'] as const) {
      const nest = createPlumpState(mode, mode === 'classic' ? 6 : 23);
      dropPlumpBird(nest);
      savePlumpRun(nest);
    }
    values.set('foreign', 'private');
    const { json, skipped } = exportBackup();
    expect(skipped).toEqual([]);
    expect(json).not.toContain('private');
    const view = previewBackup(json);
    expect(Object.keys(view.data).sort()).toEqual([...backupKeys].sort());
    expect(view).toMatchObject({ balance: 5082, birds: 3, games: 1, photos: 1, medals: 1 });
    const copy = memory();
    copy.values.set('foreign', 'local only');
    importBackup(json);
    expect(copy.values.get('foreign')).toBe('local only');
    for (const key of backupKeys)
      expect(JSON.parse(copy.values.get(key)!)).toEqual(JSON.parse(values.get(key)!));
    expect(readLineups()).toMatchObject({
      blaster: [71, 35],
      flap: 24,
      squad: { leader: 63, slots: [0, null, null, 63] },
    });
    expect(snapshot(loadSurvival()!)).toEqual(snapshot(survival));
    expect(loadStats().arcadeStats?.chess?.maxStreak).toBe(1);
    expect(readRun()?.seed).toBe(r.seed);
    expect(readRed().book.deck).toEqual(book.deck);
    expect(loadPlumpRun()?.mode).toBe('classic');
    expect(loadPlumpRun(true)?.mode).toBe('daily');
    expect(loadChess()?.moves[0].to).toBe('d4');
  });
  it('rejects unknown keys, bad versions and invalid game data before the first write', () => {
    const { values } = memory();
    const { json } = exportBackup();
    rememberStart('chess');
    const value = JSON.parse(json);
    const baseline = new Map(values);
    const extra = (k: string, x: unknown) => JSON.stringify({ ...value, data: { ...value.data, [k]: x } });
    for (const raw of [
      'x',
      'x'.repeat(fileLimit + 1),
      JSON.stringify({ ...value, version: 42 }),
      extra('not.ours', []),
      extra('__proto__', {}),
      extra('yuqu.chess.1', { ...initial(), moves: [{ from: 'a1', to: 'h8' }] }),
      extra('qingyi.stats.v1', {}),
      extra('yuqu.arkbirds.run.v1', { state: {} }),
      extra('qingyi.ranger.v1', {}),
      extra('yuqu.redfive.v2', { deck: [] }),
      extra('yuqu.photos.v1', [{}]),
      extra('yuqu.squad.migration.v1', { cleared: 1 }),
    ]) {
      expect(() => importBackup(raw)).toThrow();
      expect(values).toEqual(baseline);
    }
    values.set('yuqu.photos.v1', 'broken');
    expect(exportBackup().skipped).toEqual(['相册']);
  });
  it('rolls back earlier replacements and removals if writing fails mid-import', () => {
    const { values, store } = memory();
    rememberStart('plump');
    feat('lake');
    const { json } = exportBackup();
    values.clear();
    values.set('yuqu.photos.v1', '[]');
    values.set('foreign', 'test');
    rememberStart('chess');
    const before = new Map(values);
    let calls = 0;
    const fault = {
      ...store,
      setItem: (key: string, val: string) => {
        if (++calls === 3) throw new Error('quota');
        store.setItem(key, val);
      },
    };
    expect(() => importBackup(json, fault)).toThrow(/原存档已保留/);
    expect(values).toEqual(before);
    importBackup(json);
    expect(values.has('yuqu.photos.v1')).toBe(false);
    expect(readRecent()).toEqual(['plump']);
  });
});
