import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadJson,
  loadNumberArray,
  loadRecord,
  saveJson,
  removeKey,
} from '../src/platform/save';

function memoryStore(initial: Record<string, string> = {}) {
  const data = { ...initial };
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key in data ? data[key] : null),
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
  });
  return data;
}

describe('fault-tolerant save helper', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns fallback for missing, corrupt, or non-matching JSON', () => {
    memoryStore({ broken: '{', obj: '{"a":1}', arr: '[1,2]' });
    expect(loadJson('missing', [] as number[], Array.isArray)).toEqual([]);
    expect(loadJson('broken', [] as number[], Array.isArray)).toEqual([]);
    expect(loadJson('obj', [] as number[], Array.isArray)).toEqual([]);
    expect(loadJson('arr', [] as number[], Array.isArray)).toEqual([1, 2]);
  });

  it('keeps only finite integers when loading a number array', () => {
    memoryStore({
      ok: '[0, 3, 9]',
      mixed: '[1, "x", 2.5, null, 4]',
      bad: '{"0":1}',
    });
    expect(loadNumberArray('ok')).toEqual([0, 3, 9]);
    expect(loadNumberArray('mixed')).toEqual([1, 4]);
    expect(loadNumberArray('bad')).toEqual([]);
  });

  it('loads objects through a validator and writes JSON safely', () => {
    const data = memoryStore();
    expect(saveJson('best', { classic: 12 })).toBe(true);
    expect(data.best).toBe('{"classic":12}');
    expect(
      loadRecord('best', { classic: 0 }, (v): v is { classic: number } =>
        !!v && typeof v === 'object' && typeof (v as { classic?: unknown }).classic === 'number',
      ),
    ).toEqual({ classic: 12 });
    removeKey('best');
    expect(data.best).toBeUndefined();
  });
});
