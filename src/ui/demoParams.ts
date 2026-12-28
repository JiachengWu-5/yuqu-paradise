import { gameIds, type GameId } from '../platform/types';

export type ActiveGame = 'lobby' | GameId;

const VALID_GAMES: ActiveGame[] = ['lobby', ...gameIds];

export interface DemoParams {
  game: ActiveGame;
  coach: boolean;
  xray: boolean;
  trainer: boolean;
}

const idle: DemoParams = { game: 'lobby', coach: false, xray: false, trainer: false };

/** Debug/cheat query flags are development-only and ignored in production builds. */
export function readDemoParams(
  search = typeof window === 'undefined' ? '' : window.location.search,
  dev = typeof import.meta !== 'undefined' && Boolean(import.meta.env?.DEV),
): DemoParams {
  if (!dev) return { ...idle };
  const sp = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const d = sp.get('demo') as ActiveGame | null;
  return {
    game: d && VALID_GAMES.includes(d) ? d : 'lobby',
    coach: sp.get('coach') === '1',
    xray: sp.get('xray') === '1',
    trainer: sp.get('trainer') === '1',
  };
}
