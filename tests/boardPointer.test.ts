import { it, expect } from 'vitest';
import { boardPointer } from '../src/games/boardPointer';

it('maps touches to the actual board and excludes letterboxing and borders', () => {
  const canvas = {
    width: 800, height: 480, clientLeft: 2, clientTop: 2,
    getBoundingClientRect: () => ({ left: 20, top: 10, width: 604, height: 244 }),
  } as unknown as HTMLCanvasElement;
  const pointer = (clientX: number, clientY: number) => boardPointer({ currentTarget: canvas, clientX, clientY });
  expect(pointer(122, 12)).toEqual({u: 0, v: 0});
  expect(pointer(322, 132)).toEqual({u: 0.5, v: 0.5});
  expect(pointer(96, 12).u).toBeLessThan(0);
  canvas.width = 1920;
  expect(pointer(322, 22).v).toBeLessThan(0);
});
