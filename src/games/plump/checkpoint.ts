import { isPlainObject, loadJson, removeKey, saveJson } from '../../platform/save';
import { PLUMP_MODES, type PlumpMode, type PlumpState } from './physics';

export const PLUMP_RUN_KEY = 'yuqu.plump.run.v1';

function isMode(v: unknown): v is PlumpMode {
  return typeof v === 'string' && v in PLUMP_MODES;
}

function validBall(b: unknown): boolean {
  if (!isPlainObject(b)) return false;
  return (
    Number.isInteger(b.id) &&
    Number.isInteger(b.level) &&
    (b.level as number) >= 1 &&
    (b.level as number) <= 11 &&
    Number.isFinite(b.x) &&
    Number.isFinite(b.y) &&
    Number.isFinite(b.vx) &&
    Number.isFinite(b.vy)
  );
}

export function validPlumpRun(value: unknown): value is PlumpState {
  if (!isPlainObject(value) || !isMode(value.mode) || value.gameOver === true) return false;
  if (!Array.isArray(value.balls) || !value.balls.every(validBall)) return false;
  return (
    Number.isFinite(value.seed) &&
    Number.isFinite(value.score) &&
    Number.isInteger(value.currentLevel) &&
    Number.isInteger(value.nextLevel)
  );
}

export function savePlumpRun(state: PlumpState): boolean {
  if (state.gameOver || state.balls.length === 0) {
    clearPlumpRun();
    return true;
  }
  const snapshot: PlumpState = {
    ...state,
    balls: state.balls.map((b) => ({ ...b })),
    particles: [],
    floats: [],
    discovered: [...state.discovered],
  };
  return saveJson(PLUMP_RUN_KEY, snapshot);
}

export function loadPlumpRun(): PlumpState | null {
  return loadJson(PLUMP_RUN_KEY, null as PlumpState | null, (v): v is PlumpState | null => v === null || validPlumpRun(v));
}

export function clearPlumpRun() {
  removeKey(PLUMP_RUN_KEY);
}
