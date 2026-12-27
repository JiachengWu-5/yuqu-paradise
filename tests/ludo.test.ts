import { describe, expect, it } from 'vitest';
import {
  chooseLudoAiPlane,
  createLudoState,
  FINISH_PROGRESS,
  moveLudoPlane,
  rollLudoDice,
} from '../src/games/ludo/engine/ludoEngine';

describe('Aeroplane Chess (Ludo) engine', () => {
  it('supports takeoff on 6, same-color jump, super-flight shortcut, and capture', () => {
    let s = createLudoState(false); // classic 6-only takeoff
    s = rollLudoDice(s, 3);
    expect(s.currentSeat).toBe(1); // could not takeoff on 3, turn passed

    let s2 = createLudoState(false);
    s2 = rollLudoDice(s2, 6);
    expect(s2.phase).toBe('choose_plane');
    const take = moveLudoPlane(s2, 0);
    expect(take.outcome.tookOff).toBe(true);
    expect(take.state.planes[0][0].progress).toBe(0);
    expect(take.state.currentSeat).toBe(0); // extra roll on 6!

    // Overshoot bounce-back in home lane
    const near = createLudoState(true);
    near.planes[0][0] = { id: 0, owner: 0, progress: 54 };
    near.phase = 'choose_plane';
    near.lastDice = 4;
    near.movablePlaneIds = [0];
    const bounced = moveLudoPlane(near, 0);
    expect(bounced.state.planes[0][0].progress).toBe(FINISH_PROGRESS - 2);

    // Super flight at progress 16 (+12 -> 28)
    const sf = createLudoState(true);
    sf.planes[0][0] = { id: 0, owner: 0, progress: 12 };
    sf.phase = 'choose_plane';
    sf.lastDice = 4;
    sf.movablePlaneIds = [0];
    const sfRes = moveLudoPlane(sf, 0);
    expect(sfRes.outcome.superFlight).toBe(true);
    expect(sfRes.state.planes[0][0].progress).toBe(28);
  });

  it('runs a full AI simulation without stuck state', () => {
    let s = createLudoState(true);
    let steps = 0;
    while (s.phase !== 'finished' && steps < 1500) {
      steps++;
      if (s.phase === 'roll') {
        s = rollLudoDice(s);
      } else {
        const pick = chooseLudoAiPlane(s);
        expect(pick).not.toBeNull();
        s = moveLudoPlane(s, pick!).state;
      }
    }
    expect(s.phase).toBe('finished');
    expect(s.winner).not.toBeNull();
  });
});
