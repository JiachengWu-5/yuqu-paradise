import { gameIds, type GameId } from './types';
import { loadJson, saveJson } from './save';
export const recentKey = 'yuqu.recent.1';
export function validRecent(v: unknown): v is GameId[] {
  return (
    Array.isArray(v) && v.length <= 6 && new Set(v).size === v.length && v.every((id) => gameIds.includes(id))
  );
}
export const readRecent = () => loadJson<GameId[]>(recentKey, [], validRecent);
export const rememberStart = (game: GameId) =>
  saveJson(recentKey, [game, ...readRecent().filter((id) => id !== game)].slice(0, 6));
