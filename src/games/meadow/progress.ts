import { loadNumberArray, saveJson } from '../../platform/save';

export const CLEAR_KEY = 'qingyi.meadow.cleared.v1';

export function loadCleared(): number[] {
  return loadNumberArray(CLEAR_KEY).filter((n) => n >= 0 && n <= 20);
}

export function saveCleared(arr: number[]) {
  saveJson(CLEAR_KEY, arr.filter((n) => Number.isInteger(n)));
}
