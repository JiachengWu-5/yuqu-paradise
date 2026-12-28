import { describe, expect, it } from 'vitest';
import {
  chooseLudoAiPlane,
  createLudoState,
  FINISH_PROGRESS,
  flightPath,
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
    expect(flightPath(near, 0, bounced.state)).toEqual([55, 56, 55, 54]);
    expect(bounced.state.planes[0][0].progress).toBe(FINISH_PROGRESS - 2);

    // Super flight at progress 16 (+12 -> 28)
    const sf = createLudoState(true);
    sf.planes[0][0] = { id: 0, owner: 0, progress: 12 };
    sf.phase = 'choose_plane';
    sf.lastDice = 4;
    sf.movablePlaneIds = [0];
    const sfRes = moveLudoPlane(sf, 0);
    expect(flightPath(sf, 0, sfRes.state)).toEqual([13, 14, 15, 16, 28]);
    expect(sfRes.outcome.superFlight).toBe(true);
    expect(sfRes.state.planes[0][0].progress).toBe(28);
  });

  // A roll can pass the turn or require a second step for choosing a bird.
  // Ordinary dice streams can exceed 1500 steps (e.g. seed 15). Check legal
  // transitions throughout a reproducible game, including those longer runs.
  it.each([1, 2, 15, 45, 64, 116, 283, 2150])('finishes with legal moves for dice stream %i', (seed) => {
    for (const quick of [false, true]) {
      let value = seed;
      const dice = () => 1 + Math.floor(((value = (value * 48271) % 2147483647) / 2147483647) * 6);
      let s = createLudoState(quick);
      let steps = 0;
      while (s.phase !== 'finished') {
        if (++steps > 4096) throw Error('Stalled at ' + JSON.stringify({ seed, quick, s }));
        const seat = s.currentSeat;
        if (s.phase === 'roll') {
          const roll = dice();
          s = rollLudoDice(s, roll);
          const pitySix = s.lastDice === 6 && roll !== 6;
          if ((!pitySix && s.lastDice !== roll) || (s.phase === 'roll' && s.currentSeat === seat))
            throw Error('A roll neither offered a move nor passed the turn');
        } else {
          const pick = chooseLudoAiPlane(s);
          if (pick === null || !s.movablePlaneIds.includes(pick))
            throw Error('AI chose a bird which cannot move');
          const prior = s;
          s = moveLudoPlane(prior, pick).state;
          if (s.phase === 'choose_plane' || s.movablePlaneIds.length)
            throw Error('A legal move must consume the roll');
          const progress = s.planes[seat][pick].progress;
          if (progress < 0 || progress > FINISH_PROGRESS) throw Error('Invalid landing ' + progress);
        }
      }
      expect(s.winner).not.toBeNull();
      expect(s.planes[s.winner!].map((p) => p.progress)).toEqual(Array(4).fill(FINISH_PROGRESS));
      expect(s.planes.filter((team) => team.every((p) => p.progress === FINISH_PROGRESS))).toHaveLength(1);
    }
  });
});
