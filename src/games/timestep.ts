/** Fixed-step helpers for canvas games that must not accumulate unbounded lag. */

export const SIM_STEP = 1 / 60;

export function consumeFixedSteps(
  accumulator: number,
  step: number,
  maxSteps: number,
  tick: () => void,
): number {
  let acc = accumulator;
  let steps = 0;
  while (acc >= step && steps < maxSteps) {
    tick();
    acc -= step;
    steps++;
  }
  if (steps >= maxSteps) return 0;
  return acc;
}

export function substep(dt: number, step: number, tick: (slice: number) => void) {
  let left = Math.max(0, dt);
  const slice = Math.max(1 / 240, step);
  while (left > 1e-8) {
    const use = Math.min(slice, left);
    tick(use);
    left -= use;
  }
}
