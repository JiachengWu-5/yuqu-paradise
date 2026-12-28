import { afterEach, describe, expect, it, vi } from 'vitest';
import { SoundEngine, type VoiceStatus } from '../src/platform/soundEngine';

class Source {
  buffer?: string;
  loop = false;
  start = vi.fn();
  stop = vi.fn();
  connect = vi.fn();
  disconnect = vi.fn();
  onended?: () => void;
}
class Bus {
  gain = { value: 1, cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() };
  connect = vi.fn();
  disconnect = vi.fn();
}
const drain = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
function mock() {
  vi.useFakeTimers();
  const created: Source[] = [];
  const buses: Bus[] = [];
  const ctx = {
    destination: {},
    currentTime: 0,
    state: 'running',
    createBufferSource: () => {
      const source = new Source();
      created.push(source);
      return source;
    },
    createGain: () => {
      const bus = new Bus();
      buses.push(bus);
      return bus;
    },
    suspend: vi.fn(async () => {
      ctx.state = 'suspended';
    }),
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    decodeAudioData: vi.fn(async (data: string) => data),
  };
  const read = vi.fn(async (url: URL, { signal }: { signal: AbortSignal }) => ({
    ok: !signal.aborted,
    arrayBuffer: async () => url.pathname,
  }));
  vi.stubGlobal('window', {
    AudioContext: class {
      constructor() {
        return ctx;
      }
    },
    setTimeout,
    clearTimeout,
  });
  vi.stubGlobal('document', { baseURI: 'https://localhost/' });
  vi.stubGlobal('fetch', read);
  const s = new SoundEngine();
  return { s, created, buses, ctx, read };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('local soundtrack and guide', () => {
  it('rotates local music while preserving the active theme', async () => {
    const { s, created } = mock();
    s.setBgmTheme('trail');
    s.resumeIfNeeded();
    await drain();
    for (let i = 0; i < 3; i++) {
      created[i].onended?.();
      await drain();
    }
    expect(created.map((c) => c.buffer)).toEqual(
      ['trail', 'patrol', 'canopy', 'trail'].map((n) => '/audio/' + n + '.mp3'),
    );
  });
  it('skips tracks without letting old callbacks skip again', async () => {
    const { s, created } = mock();
    s.setBgmTheme('marsh');
    s.resumeIfNeeded();
    await drain();
    s.nextTrack();
    created[0].onended?.();
    await drain();
    expect(created[1].buffer).toBe('/audio/canopy.mp3');
    s.setBgmEnabled(false);
    s.nextTrack();
    await drain();
    expect(created.length).toBe(2);
  });
  it('drops late background music when the player changes games or leaves the app', async () => {
    const { s, created, read, ctx } = mock();
    s.setBgmTheme('marsh');
    expect(read).not.toHaveBeenCalled();
    s.resumeIfNeeded();
    s.setBgmTheme('trail');
    s.setBgmTheme('flight');
    await drain();
    expect(read.mock.calls[0][1].signal.aborted).toBe(true);
    expect(created.map((src) => src.buffer)).toEqual(['/audio/flight.mp3']);
    expect(created[0].loop).toBe(false);
    s.setBgmTheme('orbit');
    s.suspendNow();
    await drain();
    expect(created[0].stop).toHaveBeenCalledOnce();
    expect(created).toHaveLength(1);
    expect(ctx.state).toBe('suspended');
    s.onForeground();
    await drain();
    expect(ctx.state).toBe('running');
    expect(created.at(-1)?.buffer).toBe('/audio/orbit.mp3');
    s.onForeground();
    s.resumeIfNeeded();
    await drain();
    expect(created).toHaveLength(2);
  });
  it('keeps only the newest call, ducks music and protects a new voice from stale screen cleanup', async () => {
    const { s, created, buses } = mock();
    s.setBgmTheme('marsh');
    s.resumeIfNeeded();
    await drain();
    const a: VoiceStatus[] = [],
      b: VoiceStatus[] = [];
    const old = s.playBirdCall(0, (state) => a.push(state));
    s.playBirdCall(1, (state) => b.push(state));
    await drain();
    old?.();
    expect(a).toEqual(['finished']);
    expect(b).toEqual(['playing']);
    expect(created.map((src) => src.buffer)).toEqual(['/audio/marsh.mp3', '/calls/01.mp3']);
    const mix = buses[0].gain.setTargetAtTime;
    expect(mix.mock.calls.at(-1)?.[0]).toBeLessThan(0.1);
    created[1].onended?.();
    expect(mix.mock.calls.at(-1)?.[0]).toBeGreaterThan(0.3);
    expect(b).toEqual(['playing', 'finished']);
    expect(created[1].disconnect).toHaveBeenCalled();
  });
  it('limits easter eggs, guarantees the eighth opportunity, and lets the player interrupt one', async () => {
    const { s, created } = mock();
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    for (let i = 0; i < 7; i++) s.discover('answer', 1);
    await drain();
    expect(created).toHaveLength(0);
    s.discover('rescue', 0);
    await drain();
    expect(created[0].buffer).toBe('/audio/drops.mp3');
    s.playBirdCall(2);
    await drain();
    expect(created[0].stop).toHaveBeenCalled();
    expect(created[1].buffer).toBe('/calls/02.mp3');
    created[1].onended?.();
    vi.advanceTimersByTime(23499);
    for (let i = 0; i < 10; i++) s.discover('fly', 8);
    await drain();
    expect(created).toHaveLength(2);
    vi.advanceTimersByTime(2);
    for (let i = 0; i < 20; i++) s.discover('fly', 8);
    await drain();
    expect(created[2].buffer).toBe('/audio/wings.mp3');
    expect(created).toHaveLength(3);
  });
  it('does not fetch while muted, evicts the seventh voice, stops active calls on mute', async () => {
    const { s, read, created, ctx } = mock();
    const states: VoiceStatus[] = [];
    const listener = (x: VoiceStatus) => states.push(x);
    s.setBgmEnabled(false);
    s.setEnabled(false);
    s.playBirdCall(0, listener);
    s.playBirdCall(72, listener);
    s.discover('rescue', 0);
    expect(states).toEqual(['silent', 'unavailable']);
    expect(read).not.toHaveBeenCalled();
    s.setEnabled(true);
    for (const id of [0, 1, 2, 3, 4, 5, 0, 6, 1]) {
      s.playBirdCall(id, listener);
      await drain();
    }
    expect(read).toHaveBeenCalledTimes(8);
    expect(created[8].buffer).toBe('/calls/01.mp3');
    s.setEnabled(false);
    expect(states.at(-1)).toBe('finished');
    expect(created[8].stop).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(3501);
    expect(ctx.state).toBe('suspended');
  });
  it('backs off a missing file without permanently disabling the next soundtrack or bird', async () => {
    const { s, read, created } = mock();
    read.mockRejectedValueOnce(new Error('not found'));
    s.setBgmTheme('marsh');
    s.resumeIfNeeded();
    await drain();
    for (let i = 0; i < 5; i++) s.resumeIfNeeded();
    expect(read).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(12001);
    s.resumeIfNeeded();
    await drain();
    expect(created[0].buffer).toBe('/audio/marsh.mp3');
    read.mockRejectedValueOnce(new Error('unavailable'));
    const state = vi.fn();
    s.playBirdCall(71, state);
    await drain();
    expect(state).toHaveBeenLastCalledWith('unavailable');
    s.playBirdCall(71, state);
    await drain();
    expect(state).toHaveBeenLastCalledWith('playing');
  });
});
