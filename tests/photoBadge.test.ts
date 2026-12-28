import { afterEach, describe, expect, it, vi } from 'vitest';
import { photographedBirds } from '../src/games/birds/photos';
import { storePhotos, type Photo } from '../src/games/watch/engine';
import { capture, frameAt, startTour, subjects } from '../src/games/watch/engine';

function memoryStore() {
  let data = '';
  vi.stubGlobal('localStorage', {
    getItem: () => data,
    setItem: (_k: string, v: string) => {
      data = v;
    },
  });
}

describe('cross-game camera badge', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists birds that have a saved 林间快门 photo', () => {
    memoryStore();
    const frame = frameAt(startTour(0, 'medium', () => 0.5), 1450, 0);
    const bird = subjects(frame).find((b) => !b.flight)!;
    const photo = capture(frame, { x: bird.x, y: bird.y }, 1, 100) as Photo;
    storePhotos([photo]);
    expect(photographedBirds().has(photo.bird)).toBe(true);
    expect(photographedBirds().has((photo.bird + 1) % 72)).toBe(false);
  });
});
