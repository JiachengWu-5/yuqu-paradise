import { describe, expect, it } from 'vitest';
import { readDemoParams } from '../src/ui/demoParams';

describe('debug URL params', () => {
  it('ignores demo, coach, xray and trainer outside development builds', () => {
    const params = readDemoParams('?demo=mahjong&coach=1&xray=1&trainer=1', false);
    expect(params).toEqual({ game: 'lobby', coach: false, xray: false, trainer: false });
  });

  it('honours the same params in development builds', () => {
    const params = readDemoParams('?demo=plump&coach=1&xray=1&trainer=1', true);
    expect(params).toEqual({ game: 'plump', coach: true, xray: true, trainer: true });
  });
});
