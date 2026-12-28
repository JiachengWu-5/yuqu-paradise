import { isPlainObject, loadJson, removeKey, saveJson } from '../../platform/save';
import { ARK_MAPS, type ArkState } from './engine';

export const ARK_RUN_KEY = 'yuqu.arkbirds.run.v1';

interface ArkRunSave {
  version: 1;
  mapIndex: number;
  challenge: boolean;
  state: Omit<ArkState, 'map'> & { map?: unknown };
}

function validArkRun(value: unknown): value is ArkRunSave {
  if (!isPlainObject(value) || value.version !== 1) return false;
  if (!Number.isInteger(value.mapIndex) || (value.mapIndex as number) < 0) return false;
  if ((value.mapIndex as number) >= ARK_MAPS.length) return false;
  const state = value.state;
  if (!isPlainObject(state) || state.status !== 'playing') return false;
  return Array.isArray(state.ops) && Array.isArray(state.enemies) && Number.isFinite(state.dp);
}

export function saveArkRun(state: ArkState): boolean {
  if (state.status !== 'playing') {
    clearArkRun();
    return true;
  }
  const { map, ...rest } = state;
  const payload: ArkRunSave = {
    version: 1,
    mapIndex: map.index,
    challenge: state.challenge,
    state: {
      ...rest,
      ops: state.ops.map((o) => ({ ...o })),
      enemies: state.enemies.map((e) => ({ ...e })),
      floats: [],
      effects: [],
      usedBirds: [...state.usedBirds],
      eliteIds: [...state.eliteIds],
      redeployCd: { ...state.redeployCd },
      waveSent: [...state.waveSent],
    },
  };
  return saveJson(ARK_RUN_KEY, payload);
}

export function loadArkRun(): ArkState | null {
  const saved = loadJson(ARK_RUN_KEY, null as ArkRunSave | null, (v): v is ArkRunSave | null => v === null || validArkRun(v));
  if (!saved) return null;
  return {
    ...(saved.state as Omit<ArkState, 'map'>),
    map: ARK_MAPS[saved.mapIndex],
    challenge: saved.challenge,
    floats: [],
    effects: [],
    usedBirds: Array.isArray(saved.state.usedBirds) ? [...(saved.state.usedBirds as number[])] : [],
  };
}

export function clearArkRun() {
  removeKey(ARK_RUN_KEY);
}
