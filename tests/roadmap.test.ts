import { describe, expect, it } from 'vitest';
import {
  castLudoSkill,
  chooseLudoAiPlane,
  createLudoState,
  FINISH_PROGRESS,
  maybeCastAiLudoSkill,
  moveLudoPlane,
  rollLudoDice,
} from '../src/games/ludo/engine/ludoEngine';
import { capture, collect, frameAt, isPhoto, poseGradeOf, startTour, subjects } from '../src/games/watch/engine';
import {
  computeTileRent,
  createMonopolyState,
  isIceTile,
  monopolyPath,
  rollMonopolyTurn,
  sanctuaryCount,
  seasonOf,
  upgradeCostOf,
} from '../src/games/monopoly/engine/monopolyEngine';
import { Blaster } from '../src/games/arcade/blaster';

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

  it('lets the night heron freeze the next seat and ticks frozen skill cooldown', () => {
    let s = castLudoSkill(createLudoState(false));
    expect(s.frozenSeat).toBe(1);
    s = { ...s, skillCooldown: [4, 3, 0, 0] };
    const next = rollLudoDice({ ...s, currentSeat: 1, phase: 'roll' }, 6);
    expect(next.currentSeat).toBe(2);
    expect(next.skillCooldown[1]).toBe(2);
  });

  it('glides on tailwind tiles, captures and finishes via AI skills, and exposes maybeCastAiLudoSkill', () => {
    let s = createLudoState(false);
    s.planes[0][0] = { id: 0, owner: 0, progress: 4 };
    s.planes[1][0] = { id: 0, owner: 1, progress: 48 }; // track 9 = (13+48)%52 = 9
    s.phase = 'choose_plane';
    s.currentSeat = 0;
    s.lastDice = 2;
    s.movablePlaneIds = [0];
    const mv = moveLudoPlane(s, 0);
    expect(mv.outcome.tailwind).toBe(true);
    expect(mv.state.planes[0][0].progress).toBe(9);
    expect(mv.state.planes[1][0].progress).toBe(-1);

    // Seat 2 castLudoSkill picks lead flyer, captures, and checks victory
    let winState = createLudoState(false);
    winState.currentSeat = 2;
    winState.phase = 'roll';
    winState.planes[2] = [0, 1, 2, 3].map((id) => ({
      id,
      owner: 2,
      progress: id === 3 ? FINISH_PROGRESS - 2 : FINISH_PROGRESS,
    }));
    const won = castLudoSkill(winState);
    expect(won.phase).toBe('finished');
    expect(won.winner).toBe(2);

    // AI skill casting for seat 2
    const aiCast = maybeCastAiLudoSkill(winState);
    expect(aiCast?.phase).toBe('finished');

    // Seat 1 AI nudges dice when improving score >= 200 (e.g. from 4 -> 5 to finish or capture)
    let nudgeState = createLudoState(false);
    nudgeState.currentSeat = 1;
    nudgeState.phase = 'choose_plane';
    nudgeState.lastDice = 5;
    nudgeState.movablePlaneIds = [0];
    nudgeState.planes[1][0] = { id: 0, owner: 1, progress: FINISH_PROGRESS - 6 };
    const nudged = maybeCastAiLudoSkill(nudgeState);
    expect(nudged?.lastDice).toBe(6);
    expect(chooseLudoAiPlane(nudged!)).toBe(0);
  });

  it('grades watch poses, propagates visible shinySlot, and protects shiny photos in collect', () => {
    expect(poseGradeOf('停驻')).toBe(1);
    expect(poseGradeOf('展翅')).toBe(2);
    expect(poseGradeOf('鸣唱')).toBe(3);
    const tour = startTour(0, 'medium', () => 0.01);
    expect(tour.plan.shinySlots?.[0]).toBeGreaterThanOrEqual(0);
    const frame = frameAt(tour, 1450, 0);
    expect(frame.shinySlot).toBeDefined();
    const target = subjects(frame).find((b) => b.slot === frame.shinySlot)!;
    const shinyPhoto = capture(frame, { x: target.x, y: target.y }, 0.4, 10, () => 0.99)!;
    expect(shinyPhoto.shiny).toBe(true);
    expect(isPhoto(shinyPhoto)).toBe(true);

    // Normal photo with higher points must not overwrite a shiny unless >= +120 higher
    const normalHigh = { ...shinyPhoto, shiny: false, points: shinyPhoto.points + 60, frame: { ...frame } };
    expect(collect([shinyPhoto], normalHigh)[0].shiny).toBe(true);
    const normalMuchHigher = { ...shinyPhoto, shiny: false, points: shinyPhoto.points + 150, frame: { ...frame } };
    expect(collect([shinyPhoto], normalMuchHigher)[0].shiny).toBe(false);
    // Shiny replaces normal even if lower points
    const shinyLow = { ...shinyPhoto, shiny: true, points: shinyPhoto.points - 50 };
    expect(collect([normalHigh], shinyLow)[0].shiny).toBe(true);
  });

  it('rotates monopoly seasons, handles winter ice slides and sanctuary start dividends', () => {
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

    // Winter ice slide only on water districts and includes Start in path
    const waterTile = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 25, 26, 27, 29, 30, 31].find(isIceTile)!;
    const landTile = [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15, 17, 18, 19, 21, 22, 23, 25, 26, 27, 29, 30, 31].find((i) => !isIceTile(i))!;
    const waterPath = monopolyPath((waterTile - 2 + 32) % 32, [2], [], true);
    expect(waterPath.length).toBe(4);
    const landPath = monopolyPath((landTile - 2 + 32) % 32, [2], [], true);
    expect(landPath.length).toBe(2);

    // Sanctuary dividend on passing Start
    const div = createMonopolyState();
    div.turnNumber = 9; // 秋: 4000 stipend
    div.players[0].position = 30;
    div.properties[1] = { owner: 0, level: 3, mortgaged: false };
    div.properties[3] = { owner: 0, level: 3, mortgaged: false };
    const beforeCash = div.players[0].cash;
    const afterRoll = rollMonopolyTurn(div, { forcedDice: 3 });
    expect(afterRoll.players[0].cash).toBeGreaterThanOrEqual(beforeCash + 4000 + 1000 - 2000);
  });

  it('supports Blaster stance toggle and graze cooldown refund', () => {
    const g = new Blaster({ width: 900, difficulty: 'medium', cue: () => {} });
    g.begin();
    expect(g.focused).toBe(false);
    g.key();
    expect(g.focused).toBe(true);
    expect(g.hud.focused).toBe(true);
    expect(g.hud.detail.startsWith('集中 · ')).toBe(true);
    const scoreBefore = g.score;
    g.timers = [4, 5, 6];
    g.foes = [
      {
        id: 99,
        kind: 'orb',
        x: g.hero + 55,
        y: 440,
        lane: g.hero + 55,
        vx: 0,
        vy: 50,
        r: 20,
        hp: 50,
        max: 50,
        hit: 0,
        age: 1,
      },
    ];
    g.tick(0.05);
    expect(g.grazes).toBe(1);
    expect(g.score).toBe(scoreBefore + 35);
    expect(g.timers[0]).toBeLessThan(3.1);
  });
});
