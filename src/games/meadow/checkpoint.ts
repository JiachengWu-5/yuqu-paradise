import { isPlainObject, loadJson, removeKey, saveJson } from '../../platform/save';
import { MEADOW_STAGES, type MeadowState } from './engine';

export const MEADOW_RUN_KEY = 'yuqu.meadow.run.v1';

interface MeadowRunSave {
  version: 1;
  stageIndex: number;
  state: Omit<MeadowState, 'stage'> & { stage?: unknown };
}

function validMeadowRun(value: unknown): value is MeadowRunSave {
  if (!isPlainObject(value) || value.version !== 1) return false;
  if (!Number.isInteger(value.stageIndex) || (value.stageIndex as number) < 0) return false;
  if ((value.stageIndex as number) >= MEADOW_STAGES.length) return false;
  const state = value.state;
  if (!isPlainObject(state) || state.status !== 'playing') return false;
  return Array.isArray(state.plants) && Array.isArray(state.enemies) && Number.isFinite(state.dew);
}

export function saveMeadowRun(state: MeadowState): boolean {
  if (state.status !== 'playing') {
    clearMeadowRun();
    return true;
  }
  const { stage, ...rest } = state;
  const payload: MeadowRunSave = {
    version: 1,
    stageIndex: stage.index,
    state: {
      ...rest,
      plants: state.plants.map((p) => ({ ...p })),
      enemies: state.enemies.map((e) => ({ ...e })),
      bullets: state.bullets.map((b) => ({ ...b })),
      orbs: state.orbs.map((o) => ({ ...o })),
      particles: [],
      floats: [],
      rescuedEvents: [],
      cooldowns: { ...state.cooldowns },
      cartReady: [...state.cartReady],
      cartActive: [...state.cartActive],
      conveyor: [...state.conveyor],
    },
  };
  return saveJson(MEADOW_RUN_KEY, payload);
}

export function loadMeadowRun(): MeadowState | null {
  const saved = loadJson(MEADOW_RUN_KEY, null as MeadowRunSave | null, (v): v is MeadowRunSave | null => v === null || validMeadowRun(v));
  if (!saved) return null;
  const stage = MEADOW_STAGES[saved.stageIndex];
  return { ...(saved.state as Omit<MeadowState, 'stage'>), stage, particles: [], floats: [], rescuedEvents: [] };
}

export function clearMeadowRun() {
  removeKey(MEADOW_RUN_KEY);
}
