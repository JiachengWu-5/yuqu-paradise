/** Shared localStorage helpers: safe JSON parse, schema checks, quota-tolerant writes. */

// Do not let the old in-memory nests or defence maps overwrite an import on pagehide.
let restoring=false;
export function freezeSavesForReload(){restoring=true}

export function readRaw(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function saveJson(key: string, value: unknown): boolean {
  if(restoring)return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): boolean {
  if(restoring)return false;
  try {
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function parseJson(raw: string | null): unknown {
  if (raw == null || raw === '') return undefined;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

export function loadJson<T>(key: string, fallback: T, guard: (value: unknown) => value is T): T {
  const parsed = parseJson(readRaw(key));
  return guard(parsed) ? parsed : fallback;
}

export function loadNumberArray(key: string): number[] {
  const parsed = parseJson(readRaw(key) ?? '[]');
  if (!Array.isArray(parsed)) return [];
  return parsed.filter((n): n is number => Number.isInteger(n));
}

export function loadRecord<T>(key: string, fallback: T, guard: (value: unknown) => value is T): T {
  return loadJson(key, fallback, guard);
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
