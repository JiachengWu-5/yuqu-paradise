import { afterEach, describe, expect, it, vi } from 'vitest';
import { habitats, collections, speciesNames, findHabitat } from '../src/games/birds/species';
import {
  aimAt,
  capture,
  collect,
  commit,
  ended,
  frameAt,
  height,
  isPhoto,
  readPhotos,
  reward,
  settings,
  startTour,
  storePhotos,
  subjects,
  successful,
  type Frame,
  type Photo,
} from '../src/games/watch/engine';
import { photoCrop } from '../src/games/watch/scene';

function localAlbum() {
  let data = '';
  const api = {
    getItem: () => data,
    setItem: (_key: string, value: string) => {
      data = value;
    },
  };
  vi.stubGlobal('localStorage', api);
  return api;
}
function perch(frame: Frame, id: number, focus = 1, date = 100) {
  const bird = subjects(frame).find((b) => !b.flight && b.id === id)!;
  // Keep the 1% surprise shiny roll out of ordinary photo comparisons.
  return capture(frame, { x: bird.x, y: bird.y }, focus, date, () => 0.5)!;
}
const still = () =>
  frameAt(
    startTour(0, 'medium', () => 0.5),
    1450,
    0,
  );

describe('林间快门', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('assigns all stable species IDs to exactly one location and one two-location page', () => {
    const ids = speciesNames.map((_, i) => i);
    expect(new Set(speciesNames).size).toBe(72);
    expect(habitats.map((h) => h.birds.length)).toEqual([12, 12, 12, 12, 12, 12]);
    expect(habitats.flatMap((h) => h.birds).sort((a, b) => a - b)).toEqual(ids);
    expect(collections.flatMap((g) => g.ids).sort((a, b) => a - b)).toEqual(ids);
    expect(collections.map((g) => g.ids.length)).toEqual([24, 24, 24]);
    expect([0, 1, 2].map(findHabitat)).toEqual([0, 1, 1]);
  });
  it.each(['easy', 'medium', 'hard'] as const)(
    'can start with and photograph any of 72 species and complete every %s assignment',
    (difficulty) => {
      for (let id = 0; id < speciesNames.length; id++) {
        let t = startTour(id, difficulty, () => ((id * 23 + 7) % 127) / 127);
        const p = t.plan;
        const level = settings[difficulty];
        expect(p.targets[0]).toBe(id);
        expect(new Set(p.targets).size).toBe(level.goal);
        for (let i = 0; i < level.goal; i++) {
          const width = [760, 1067, 1450, 1950][(i + id) % 4];
          const f = frameAt(t, width, (i * 3 + id) * 0.72, id % 2 === 0);
          expect(new Set(f.ids).size).toBe(3);
          expect(f.ids.every((bird) => findHabitat(bird) === p.spot)).toBe(true);
          const photo = perch(f, p.targets[i]);
          expect(isPhoto(photo)).toBe(true);
          expect(photo!.bird).toBe(t.plan.targets[i]);
          expect(photo!.alignment).toBe(1);
          const crop = photoCrop(photo!);
          expect(crop.x).toBeGreaterThanOrEqual(0);
          expect(crop.x + crop.w).toBeLessThanOrEqual(width + 0.0001);
          expect(crop.y).toBeGreaterThanOrEqual(0);
          expect(crop.y + crop.h).toBeLessThanOrEqual(height + 0.0001);
          expect(crop.w / crop.h).toBeCloseTo(1.5);
          expect(ended(t)).toBe(false);
          t = commit(t, photo);
        }
        expect(t.film).toBe(level.film - level.goal);
        expect(t.streak).toBe(level.goal);
        expect(successful(t) && ended(t)).toBe(true);
        expect(reward(t)).toBeGreaterThan(120);
        expect(commit(t, null)).toBe(t);
      }
    },
  );
  it('distinguishes a tap, full focus, song, and in-flight capture and clips the scoring reticle', () => {
    const f = still(),
      id = f.ids[0];
    const tap = perch(f, id, -4),
      sharp = perch(f, id, 2);
    const singer = perch({ ...f, light: 0 }, id);
    const flying = { ...f, flightTime: 0.5 };
    const { x, y } = subjects(flying)[3];
    const shot = capture(flying, { x, y }, 1, 100, () => 0.5)!;
    expect([tap.stars, sharp.stars, singer.stars, shot.stars]).toEqual([3, 4, 5, 5]);
    expect([tap.focus, sharp.focus]).toEqual([0, 1]);
    expect(tap.points).toBeLessThan(sharp.points);
    expect(sharp.points).toBeLessThan(singer.points);
    expect(singer.points).toBeLessThan(shot.points);
    expect(shot.moment).toBe('展翅');
    expect(singer.moment).toBe('鸣唱');
    expect(isPhoto(shot)).toBe(true);
    expect(capture(f, { x: 1, y: 1 }, 1)).toBeNull();
    expect(aimAt({ ...f, flightTime: 0 }, { x: 0, y }).subject).toBeUndefined();
  });
  it('awards incidental photos, resets the streak, and stops when film runs out', () => {
    let t = startTour(1, 'hard', () => 0.3);
    t = commit(t, perch(frameAt(t, 1200, 0), 1));
    const before = t.score;
    const f = frameAt(t, 1200, 0);
    const extra = perch(f, f.ids.find((id) => id !== t.plan.targets[1])!);
    t = commit(t, extra);
    expect(t.score).toBe(before + extra.points);
    expect(t.index).toBe(1);
    expect(t.streak).toBe(0);
    while (!ended(t)) t = commit(t, null);
    expect(t.film).toBe(0);
    expect(t.shots).toBe(settings.hard.film);
    expect(successful(t)).toBe(false);
    expect(reward(t)).toBe(Math.floor(t.score / 32));
    expect(commit(t, extra)).toBe(t);
  });
  it('persists one compact best photo per species, and recovers data around corrupt or repeated entries', () => {
    const db = localAlbum();
    const f = still(),
      low = perch(f, 0, 0, 100),
      high = perch(f, 0, 1, 120);
    const initial = collect([low], high);
    expect(initial).toEqual([high]);
    expect(collect(initial, low)).toBe(initial);
    const album: Photo[] = speciesNames.map((_, id) =>
      perch(
        frameAt(
          startTour(id, 'easy', () => 0.5),
          1360,
          0,
        ),
        id,
        1,
        200 - id,
      ),
    );
    expect(storePhotos(album)).toBe(true);
    expect(readPhotos()).toEqual(album);
    expect(db.getItem().length).toBeLessThan(32000);
    db.setItem(
      '',
      JSON.stringify([
        { ...low, slot: 9 },
        null,
        low,
        high,
        { ...low, frame: { ...f, ids: [0, 1, 2] } },
        { ...low, focus: 'NaN' },
        {},
      ]),
    );
    expect(readPhotos()).toEqual([high]);
    db.setItem('', 'broken');
    expect(readPhotos()).toEqual([]);
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw Error('quota');
      },
      getItem: () => {
        throw Error('disabled');
      },
    });
    expect(storePhotos([high])).toBe(false);
    expect(readPhotos()).toEqual([]);
  });
});
