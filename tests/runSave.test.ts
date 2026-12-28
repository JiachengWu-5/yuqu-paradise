import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPlumpState, dropPlumpBird } from '../src/games/plump/physics';
import { clearPlumpRun, loadPlumpRun, savePlumpRun } from '../src/games/plump/checkpoint';
import { createMeadowState, placeBird } from '../src/games/meadow/engine';
import { clearMeadowRun, loadMeadowRun, saveMeadowRun } from '../src/games/meadow/checkpoint';
import { createArkState, deployOp } from '../src/games/arkbirds/engine';
import { clearArkRun, loadArkRun, saveArkRun } from '../src/games/arkbirds/checkpoint';
import { loadCleared, saveCleared } from '../src/games/meadow/progress';

function memoryStore() {
  const data: Record<string, string> = {};
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
  });
  return data;
}

describe('mid-run checkpoints', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('round-trips a plump nest and rejects corrupt payloads', () => {
    memoryStore();
    const state = createPlumpState('classic', 42);
    dropPlumpBird(state, 180);
    expect(savePlumpRun(state)).toBe(true);
    const loaded = loadPlumpRun();
    expect(loaded?.mode).toBe('classic');
    expect(loaded?.balls.length).toBe(state.balls.length);
    expect(loaded?.score).toBe(state.score);
    localStorage.setItem('yuqu.plump.run.v1', '{"mode":"classic"}');
    expect(loadPlumpRun()).toBeNull();
    clearPlumpRun();
    expect(loadPlumpRun()).toBeNull();
  });

  it('round-trips a meadow defense and validates cleared-stage arrays', () => {
    const data = memoryStore();
    const state = createMeadowState(0);
    state.dew = 400;
    placeBird(state, 'sunbird', 0, 1);
    expect(saveMeadowRun(state)).toBe(true);
    const loaded = loadMeadowRun();
    expect(loaded?.stage.index).toBe(0);
    expect(loaded?.plants).toHaveLength(1);
    expect(loaded?.dew).toBe(350);
    data['qingyi.meadow.cleared.v1'] = '{"nope":true}';
    expect(loadCleared()).toEqual([]);
    saveCleared([0, 2]);
    expect(loadCleared()).toEqual([0, 2]);
    clearMeadowRun();
    expect(loadMeadowRun()).toBeNull();
  });

  it('round-trips an arkbirds deployment', () => {
    memoryStore();
    const state = createArkState(0, false, []);
    state.dp = 40;
    expect(deployOp(state, 'kingfisher', 1, 1, 0, 'standard')).toBeTruthy();
    expect(saveArkRun(state)).toBe(true);
    const loaded = loadArkRun();
    expect(loaded?.map.index).toBe(0);
    expect(loaded?.ops).toHaveLength(1);
    clearArkRun();
    expect(loadArkRun()).toBeNull();
  });
});
