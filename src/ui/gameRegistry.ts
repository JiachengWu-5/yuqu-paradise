import { gameIds, type GameId } from '../platform/types';
import { readMigration } from '../games/squad/checkpoint';
import { loadMeadowRun } from '../games/meadow/checkpoint';
import { loadPlumpRun } from '../games/plump/checkpoint';
import { loadArkRun } from '../games/arkbirds/checkpoint';

export type ActiveGame = 'lobby' | GameId;

export interface ExitContext {
  squadCheckpoint?: boolean;
  runSave?: boolean;
}

export interface GameMeta {
  id: GameId;
  pause: boolean;
  resume: boolean;
}

export const GAME_REGISTRY: Record<GameId, GameMeta> = {
  doudizhu: { id: 'doudizhu', pause: true, resume: false },
  mahjong: { id: 'mahjong', pause: true, resume: false },
  uno: { id: 'uno', pause: true, resume: false },
  xiangqi: { id: 'xiangqi', pause: true, resume: false },
  spider: { id: 'spider', pause: false, resume: false },
  match3: { id: 'match3', pause: false, resume: false },
  lianliankan: { id: 'lianliankan', pause: true, resume: false },
  ludo: { id: 'ludo', pause: true, resume: false },
  monopoly: { id: 'monopoly', pause: true, resume: false },
  watch: { id: 'watch', pause: true, resume: false },
  ranger: { id: 'ranger', pause: false, resume: true },
  trio: { id: 'trio', pause: false, resume: false },
  squad: { id: 'squad', pause: true, resume: true },
  blaster: { id: 'blaster', pause: true, resume: false },
  slice: { id: 'slice', pause: true, resume: false },
  redfive: { id: 'redfive', pause: true, resume: true },
  tower: { id: 'tower', pause: true, resume: false },
  flap: { id: 'flap', pause: true, resume: false },
  meadow: { id: 'meadow', pause: true, resume: true },
  plump: { id: 'plump', pause: true, resume: true },
  survivor: { id: 'survivor', pause: true, resume: false },
  rookery: { id: 'rookery', pause: true, resume: true },
  chess: { id: 'chess', pause: true, resume: true },
  arkbirds: { id: 'arkbirds', pause: true, resume: true },
};

export const VALID_GAMES: ActiveGame[] = ['lobby', ...gameIds];

export function liveExitContext(game: ActiveGame): ExitContext {
  if (game === 'squad') return { squadCheckpoint: Boolean(readMigration()) };
  if (game === 'meadow') return { runSave: Boolean(loadMeadowRun()) };
  if (game === 'plump') return { runSave: Boolean(loadPlumpRun()) };
  if (game === 'arkbirds') return { runSave: Boolean(loadArkRun()) };
  return {};
}

export function exitCopy(game: ActiveGame, ctx: ExitContext = liveExitContext(game)): string {
  if (game === 'rookery') return '重返时从本波布阵继续，保留商店与候补。';
  if (game === 'chess') return '棋谱会自动保留，重返时接着走。';
  if (game === 'watch') return '已保存的照片会留在相册里。';
  if (game === 'redfive') return '重返牌桌时，可从本机存档接着打。';
  if (game === 'ranger') return '未完成的远征可在出发页从本机存档继续。';
  if (game === 'squad' && ctx.squadCheckpoint) return '长程迁徙已保存在本机，可从「继续迁徙」接着飞。';
  if ((game === 'meadow' || game === 'plump' || game === 'arkbirds') && ctx.runSave) {
    return '未完成的本局已写入本机存档，重返时可继续。';
  }
  return '本局进度将结束，不计入战绩。';
}
