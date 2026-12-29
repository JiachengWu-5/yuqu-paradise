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
function stream(seed: number) {
  const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return { next, cursor: () => seed };
}
export function openingRng(id: DailyGame, challenge?: Challenge) {
  return challenge ? stream(openingSeed(id, challenge.day)).next : Math.random;
}
// Keep the cursor on each board so undo, replay and React's double initialization
// cannot consume a random draw belonging to another game or another move.
export function withDailyDraw<T extends object>(
  id: DailyGame,
  challenge: Challenge | undefined,
  build: (next: () => number) => T,
  cursor?: number,
): T & { dailyCursor?: number } {
  if (!challenge) return build(Math.random);
  const rng = stream(cursor ?? openingSeed(id, challenge.day));
  const board = build(rng.next);
  return { ...board, dailyCursor: rng.cursor() };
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
export function recentDays(book: RecordBook, day: string) {
  const cutoff = new Date(day + 'T00:00:00Z');
  cutoff.setUTCDate(cutoff.getUTCDate() - 59);
  if (!Number.isFinite(cutoff.getTime())) return book;
  const first = cutoff.toISOString().slice(0, 10);
  const days = Object.keys(book)
    .filter((d) => d >= first)
    .sort()
    .slice(-60);
  return Object.fromEntries(days.map((d) => [d, book[d]])) as RecordBook;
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
  if (validDaily(data)) saveJson(dailyKey, recentDays(data, day));
}
