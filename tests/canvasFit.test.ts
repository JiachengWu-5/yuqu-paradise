import { describe, expect, it } from 'vitest';
import { boardPointer } from '../src/games/boardPointer';
import { canvasPixelRatio, logicalCanvasSize } from '../src/games/canvasFit';
import { consumeFixedSteps, substep } from '../src/games/timestep';

describe('HiDPI canvas helpers', () => {
  it('caps devicePixelRatio and never drops below 1', () => {
    expect(canvasPixelRatio(0)).toBe(1);
    expect(canvasPixelRatio(1.5)).toBe(1.5);
    expect(canvasPixelRatio(3)).toBe(2);
    expect(canvasPixelRatio(2, true)).toBe(1.3);
  });

  it('maps pointer coordinates with logical size even after DPR backing-store growth', () => {
    const canvas = {
      width: 1600,
      height: 960,
      clientLeft: 2,
      clientTop: 2,
      getBoundingClientRect: () => ({ left: 20, top: 10, width: 604, height: 244 }),
    } as unknown as HTMLCanvasElement;
    const logical = logicalCanvasSize(800, 480);
    const pointer = (clientX: number, clientY: number) =>
      boardPointer({ currentTarget: canvas, clientX, clientY, logical });
    expect(pointer(122, 12)).toEqual({ u: 0, v: 0 });
    expect(pointer(322, 132)).toEqual({ u: 0.5, v: 0.5 });
  });
});

describe('fixed timestep helpers', () => {
  it('drops leftover accumulator time after hitting the per-frame step cap', () => {
    const seen: number[] = [];
    const next = consumeFixedSteps(0.2, 1 / 60, 3, () => seen.push(1));
    expect(seen).toHaveLength(3);
    expect(next).toBe(0);
  });

  it('keeps remainder when the step cap is not reached', () => {
    let steps = 0;
    const next = consumeFixedSteps(0.04, 1 / 60, 3, () => {
      steps++;
    });
    expect(steps).toBe(2);
    expect(next).toBeCloseTo(0.04 - 2 / 60);
  });

  it('substeps a large dt so fast movers cannot skip a collision window', () => {
    let x = 0;
    const hits: number[] = [];
    substep(0.1, 1 / 60, (dt) => {
      x += 5.2 * dt;
      if (Math.abs(x - 0.4) < 0.36) hits.push(x);
    });
    expect(hits.length).toBeGreaterThan(0);
  });
});
