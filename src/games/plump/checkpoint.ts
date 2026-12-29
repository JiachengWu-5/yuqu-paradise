import { isPlainObject, loadJson, removeKey, saveJson } from '../../platform/save';
import { PLUMP_MODES, type PlumpMode, type PlumpState } from './physics';

export const PLUMP_DAILY_KEY = 'yuqu.plump.daily.v1';
export const PLUMP_RUN_KEY = 'yuqu.plump.run.v1';

function isMode(v: unknown): v is PlumpMode {
  return typeof v === 'string' && Object.hasOwn(PLUMP_MODES, v);
}

function validBall(b: unknown): boolean {
  if (!isPlainObject(b)) return false;
  return (
    Number.isSafeInteger(b.id) &&
    Number(b.id) > 0 &&
    Number.isInteger(b.level) &&
    (b.level as number) >= 1 &&
    (b.level as number) <= 11 &&
    Number.isFinite(b.x) &&
    Number.isFinite(b.y) &&
    Number.isFinite(b.vx) &&
    Number.isFinite(b.vy) &&
    ['angle', 'angVel', 'age', 'squash', 'scale'].every((k) => Number.isFinite(b[k])) &&
    typeof b.shiny === 'boolean'
  );
}

export function validPlumpRun(value: unknown): value is PlumpState {
  if (!isPlainObject(value) || !isMode(value.mode) || value.gameOver === true) return false;
  if (!Array.isArray(value.balls) || value.balls.length > 256 || !value.balls.every(validBall)) return false;
  if (
    !Array.isArray(value.discovered) ||
    !value.discovered.every((n) => Number.isInteger(n) && n >= 0 && n < 72)
  )
    return false;
  if (
    new Set(value.balls.map((b) => b.id)).size !== value.balls.length ||
    value.balls.some((b) => b.id >= Number(value.nextId))
  )
    return false;
  if (
    !Array.isArray(value.particles) ||
    value.particles.length ||
    !Array.isArray(value.floats) ||
    value.floats.length
  )
    return false;
  if (
    value.dailyDate !== undefined &&
    (typeof value.dailyDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.dailyDate))
  )
    return false;
  return (
    [value.seed, value.dropSeed].every(
      (n) => Number.isSafeInteger(n) && Number(n) > 0 && Number(n) < 2147483647,
    ) &&
    ['score', 'merges', 'maxCombo', 'combo', 'nextId', 'shinyCount', 'grandReleases'].every(
      (k) => Number.isSafeInteger(value[k]) && Number(value[k]) >= 0,
    ) &&
    ['currentShiny', 'nextShiny', 'gameOver', 'releaseMode'].every((k) => typeof value[k] === 'boolean') &&
    (value.feverTimer === undefined || Number.isFinite(value.feverTimer)) &&
    [value.currentLevel, value.nextLevel, value.bestLevel].every(
      (v) => Number.isInteger(v) && Number(v) > 0 && Number(v) <= 11,
    ) &&
    ['dropX', 'dropCooldown', 'dangerTimer', 'energy', 'shakeTimer', 'shakeAmp'].every((k) =>
      Number.isFinite(value[k]),
    )
  );
}

// Older daily saves did not carry their date. Keep their queue playable in the
// original slot without claiming today's challenge or overwriting a dated run.
export function datedNest(state: PlumpState) {
  return state.mode === 'daily' && !!state.dailyDate;
}
export function hasNest(state: PlumpState) {
  return state.balls.length > 0 || state.nextId > 1 || state.score > 0;
}
export function savePlumpRun(state: PlumpState): boolean {
  if (state.gameOver || !hasNest(state)) {
    clearPlumpRun(datedNest(state));
    return true;
  }
  const snapshot: PlumpState = {
    ...state,
    balls: state.balls.map((b) => ({ ...b })),
    particles: [],
    floats: [],
    discovered: [...state.discovered],
  };
  return saveJson(datedNest(state) ? PLUMP_DAILY_KEY : PLUMP_RUN_KEY, snapshot);
}

export function loadPlumpRun(daily = false): PlumpState | null {
  const state = loadJson(
    daily ? PLUMP_DAILY_KEY : PLUMP_RUN_KEY,
    null as PlumpState | null,
    (v): v is PlumpState | null => v === null || (validPlumpRun(v) && datedNest(v) === daily),
  );
  if (state) state.bestLevel = Math.max(state.bestLevel, ...state.balls.map((b) => b.level));
  return state;
}

export function clearPlumpRun(daily = false) {
  removeKey(daily ? PLUMP_DAILY_KEY : PLUMP_RUN_KEY);
}
