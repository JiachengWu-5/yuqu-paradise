import { describe, expect, it } from 'vitest';
import { createLudoState, rollLudoDice, castLudoSkill } from '../src/games/ludo/engine/ludoEngine';
import { capture, frameAt, poseGradeOf, startTour, subjects } from '../src/games/watch/engine';
import {
  computeTileRent,
  createMonopolyState,
  sanctuaryCount,
  seasonOf,
  upgradeCostOf,
} from '../src/games/monopoly/engine/monopolyEngine';

describe('roadmap upgrades', () => {
  it('gives a takeoff 6 on the third consecutive hangar miss', () => {
    let s = createLudoState(false);
    s = rollLudoDice(s, 2);
    expect(s.phase).toBe('roll');
    s = { ...s, currentSeat: 0 };
    s = rollLudoDice(s, 3);
    s = { ...s, currentSeat: 0 };
    s = rollLudoDice(s, 4);
    expect(s.currentSeat).toBe(0);
    expect(s.phase).toBe('choose_plane');
    expect(s.lastDice).toBe(6);
  });

  it('lets the night heron freeze the next seat', () => {
    const s = castLudoSkill(createLudoState(false));
    expect(s.frozenSeat).toBe(1);
    const next = rollLudoDice({ ...s, currentSeat: 1, phase: 'roll' }, 6);
    expect(next.currentSeat).toBe(2);
  });

  it('grades watch poses and can mark a shiny capture', () => {
    expect(poseGradeOf('停驻')).toBe(1);
    expect(poseGradeOf('展翅')).toBe(2);
    expect(poseGradeOf('鸣唱')).toBe(3);
    const frame = frameAt(startTour(0, 'medium', () => 0.5), 1450, 0);
    const bird = subjects(frame).find((b) => !b.flight)!;
    const photo = capture(frame, { x: bird.x, y: bird.y }, 1, 10, () => 0);
    expect(photo?.poseGrade).toBeGreaterThanOrEqual(1);
    expect(photo?.shiny).toBe(true);
  });

  it('rotates monopoly seasons and ends when four sanctuaries are built', () => {
    expect(seasonOf(1)).toBe('春');
    expect(seasonOf(5)).toBe('夏');
    expect(seasonOf(9)).toBe('秋');
    expect(seasonOf(13)).toBe('冬');
    const s = createMonopolyState();
    expect(upgradeCostOf(s, 1)).toBeLessThan(400);
    s.turnNumber = 5;
    s.properties[1] = { owner: 0, level: 0, mortgaged: false };
    const spring = createMonopolyState();
    spring.properties[1] = { owner: 0, level: 0, mortgaged: false };
    expect(computeTileRent(s, 1)).toBe(computeTileRent(spring, 1) * 2);
    for (const idx of [1, 3, 5, 7]) s.properties[idx] = { owner: 0, level: 3, mortgaged: false };
    expect(sanctuaryCount(s, 0)).toBe(4);
  });
});
