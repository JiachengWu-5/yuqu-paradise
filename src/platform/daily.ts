import { isPlainObject, loadJson, saveJson } from './save';

export const dailyGames = ['spider', 'trio', 'lianliankan', 'plump'] as const;
export type DailyGame = (typeof dailyGames)[number];
export type Challenge = { day: string; hard?: boolean };
export const dailyKey = 'yuqu.daily.1';
export const dayString = (date = new Date()) =>
  [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
export function openingSeed(id: DailyGame, day = dayString()) {
  const text = id + day;
  let hash = 2166136261;
  for (let k = 0; k < text.length; k++) hash = Math.imul(hash ^ text.charCodeAt(k), 16777619);
  return ((hash >>> 0) % 2147483646) + 1;
}
export function openingRng(id: DailyGame, challenge?: Challenge) {
  if (!challenge) return Math.random;
  let n = openingSeed(id, challenge.day);
  return () => (n = (n * 48271) % 2147483647) / 2147483647;
}
export function badge(d: Challenge) {
  return '每日 · ' + d.day.slice(5).replace('-', '/');
}
type Score = { best: number; plays: number; won: boolean };
export type DayResult = Score & { easy?: Score; hard?: Score };
function validScore(row: unknown): boolean {
  return (
    isPlainObject(row) &&
    Number.isFinite(row.best) &&
    Number.isSafeInteger(row.plays) &&
    Number(row.plays) > 0 &&
    typeof row.won === 'boolean'
  );
}

export type RecordBook = Record<string, Partial<Record<DailyGame, DayResult>>>;
export function validDaily(data: unknown): data is RecordBook {
  return (
    isPlainObject(data) &&
    Object.entries(data).every(
      ([day, json]) =>
        /^\d{4}-\d{2}-\d{2}$/.test(day) &&
        isPlainObject(json) &&
        Object.entries(json).every(
          ([id, row]) =>
            dailyGames.includes(id as DailyGame) &&
            isPlainObject(row) &&
            validScore(row) &&
            (row.easy === undefined || (id === 'trio' && validScore(row.easy))) &&
            (row.hard === undefined || (id === 'trio' && validScore(row.hard))),
        ),
    )
  );
}
export function readDaily() {
  return loadJson<RecordBook>(dailyKey, {}, validDaily);
}
// Both trio boards count as one daily stamp. High scores belong to the actual board played.
export function dailyScore(row: DayResult | undefined, hard: boolean) {
  if (!row?.easy && !row?.hard) return row;
  return hard ? row.hard : row.easy;
}
export function recordDaily(
  id: DailyGame,
  day: string | undefined,
  won: boolean,
  score: number,
  hard = false,
) {
  if (!day || !Number.isFinite(score)) return;
  const data = readDaily();
  const page = data[day] ?? (data[day] = {});
  const prev = page[id];
  const next = (entry?: Score): Score => ({
    best: Math.max(entry?.best ?? 0, score),
    plays: (entry?.plays ?? 0) + 1,
    won: won || !!entry?.won,
  });
  const result: DayResult = { ...prev, ...next(prev) };
  if (id === 'trio') {
    const level = hard ? 'hard' : 'easy';
    result[level] = next(prev?.[level]);
  }
  page[id] = result;
  if (validDaily(data)) saveJson(dailyKey, data);
}
