import { isPlainObject, loadJson, removeKey, saveJson } from '../../platform/save';
import { ARK_MAPS, OP_MAP, RANGE_MODES, MAP_COLS, MAP_ROWS, ARK_ENEMY_INFO, type ArkState } from './engine';

export const ARK_RUN_KEY = 'yuqu.arkbirds.run.v1';

interface ArkRunSave {
  version: 1;
  mapIndex: number;
  challenge: boolean;
  state: Omit<ArkState, 'map'> & { map?: unknown };
}

export function validArkRun(value: unknown): value is ArkRunSave {
  if (!isPlainObject(value) || value.version !== 1) return false;
  if (!Number.isInteger(value.mapIndex) || (value.mapIndex as number) < 0) return false;
  if ((value.mapIndex as number) >= ARK_MAPS.length) return false;
  const state = value.state;
  if (!isPlainObject(state) || state.status !== 'playing') return false;
  const map = ARK_MAPS[Number(value.mapIndex)];
  const coord = (v: unknown, n: number) => Number.isInteger(v) && Number(v) >= 0 && Number(v) < n;
  const finite = (o: Record<string, unknown>, fields: string[]) => fields.every(k => Number.isFinite(o[k]));
  return typeof value.challenge === 'boolean' &&
    finite(state, ['dp','life','maxLife','elapsed','nextUid','totalEnemies','defeated','leaked','pits','score']) &&
    Array.isArray(state.ops) && state.ops.length <= MAP_ROWS * MAP_COLS && state.ops.every(op =>
      isPlainObject(op) && typeof op.defId === 'string' && Object.hasOwn(OP_MAP, op.defId) &&
      coord(op.dir,4) && coord(op.row,MAP_ROWS) && coord(op.col,MAP_COLS) &&
      (op.rangeMode===undefined||typeof op.rangeMode==='string'&&Object.hasOwn(RANGE_MODES,op.rangeMode)) &&
      finite(op,['uid','hp','maxHp','sp','atkTimer','skillTimer','deployedAt'])) &&
    Array.isArray(state.enemies) && state.enemies.length<=1000 && state.enemies.every(e =>
      isPlainObject(e) && ARK_ENEMY_INFO.some(t=>t.kind===e.kind) && coord(e.pathIdx,map.paths.length) &&
      coord(e.seg,map.paths[Number(e.pathIdx)].length) && finite(e,['uid','x','y','t','hp','maxHp','speed'])) &&
    Array.isArray(state.eliteIds) && state.eliteIds.every(id=>typeof id==='string'&&Object.hasOwn(OP_MAP,id)) &&
    Array.isArray(state.waveSent) && state.waveSent.length === map.waves.length && state.waveSent.every(Number.isInteger) &&
    isPlainObject(state.redeployCd) && Object.values(state.redeployCd).every(Number.isFinite);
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
