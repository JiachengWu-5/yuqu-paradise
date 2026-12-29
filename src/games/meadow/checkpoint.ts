import { isPlainObject, loadJson, removeKey, saveJson } from '../../platform/save';
import { MEADOW_STAGES, BIRD_DEF_MAP, COLS, ENEMY_INFO, type MeadowState } from './engine';

export const MEADOW_RUN_KEY = 'yuqu.meadow.run.v1';

interface MeadowRunSave {
  version: 1;
  stageIndex: number;
  state: Omit<MeadowState, 'stage'> & { stage?: unknown };
}

export function validMeadowRun(value: unknown): value is MeadowRunSave {
  if (!isPlainObject(value) || value.version !== 1) return false;
  if (!Number.isInteger(value.stageIndex) || (value.stageIndex as number) < 0) return false;
  if ((value.stageIndex as number) >= MEADOW_STAGES.length) return false;
  const state = value.state;
  if (!isPlainObject(state) || state.status !== 'playing') return false;
  const stage=MEADOW_STAGES[Number(value.stageIndex)];
  const row=(v:unknown)=>Number.isInteger(v)&&Number(v)>=0&&Number(v)<stage.rows;
  const known=(id:unknown)=>typeof id==='string'&&Object.hasOwn(BIRD_DEF_MAP,id);
  const finite=(o:Record<string,unknown>,fields:string[])=>fields.every(k=>Number.isFinite(o[k]));
  return finite(state,['dew','nextUid','wave','waveTimer','skyTimer','defogTimer','conveyorTimer','kills','cagesSaved','score','elapsed']) &&
    Array.isArray(state.plants)&&state.plants.length<=COLS*stage.rows*2&&state.plants.every(p=>
      isPlainObject(p)&&known(p.defId)&&row(p.row)&&Number.isInteger(p.col)&&Number(p.col)>=0&&Number(p.col)<COLS&&
      finite(p,['uid','hp','maxHp','timer'])) &&
    Array.isArray(state.enemies)&&state.enemies.length<=1000&&state.enemies.every(e=>
      isPlainObject(e)&&ENEMY_INFO.some(t=>t.kind===e.kind)&&row(e.row)&&finite(e,['uid','x','hp','maxHp','speed'])) &&
    Array.isArray(state.bullets)&&state.bullets.every(o=>isPlainObject(o)&&row(o.row)&&Number.isFinite(o.x)) &&
    Array.isArray(state.orbs)&&state.orbs.every(o=>isPlainObject(o)&&finite(o,['x','y'])) &&
    Array.isArray(state.cartReady)&&state.cartReady.length===stage.rows&&state.cartReady.every(v=>typeof v==='boolean') &&
    Array.isArray(state.cartActive)&&state.cartActive.length===stage.rows&&state.cartActive.every(Number.isFinite) &&
    Array.isArray(state.conveyor)&&state.conveyor.every(known)&&isPlainObject(state.cooldowns)&&Object.values(state.cooldowns).every(Number.isFinite);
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
