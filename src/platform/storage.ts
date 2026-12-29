import type { AppSettings, CheatSettings, MatchHistoryItem, PlayerStats } from './types';

import { gameIds } from './types';
import { parseJson, readRaw, saveJson } from './save';

const SETTINGS_KEY = 'qingyi.settings.v1';
const STATS_KEY = 'qingyi.stats.v1';

export const DEFAULT_CHEATS: CheatSettings = {
  xrayVision: false,
  ddzFreezeAi: false,
  mjFreezeAi: false,
  mjForceFeedWin: false,
  unoFreezeAi: false,
  xqFreezeAi: false,
  diceControl: 0,
  monopolyGodMode: false,
  match3InfiniteMoves: false,
  multiplierBoost: 1,
};

export const DEFAULT_SETTINGS: AppSettings = {
  difficulty: 'medium',
  xiangqiLevel: 3,
  scoringMode: 'dual',
  baseScore: 20,
  powerMode: 'standard',
  soundEnabled: true,
  classicChess: false,
  bgmEnabled: true,
  hapticsEnabled: true,
  hapticStrength: 'normal',
  showCardCounter: true,
  sortMode: 'rank',
  cheats: { ...DEFAULT_CHEATS },
};

export const DEFAULT_STATS: PlayerStats = {
  balance: 5000,
  gamesPlayed: 0,
  gamesWon: 0,
  landlordWins: 0,
  peasantWins: 0,
  mahjongPlayed: 0,
  mahjongWins: 0,
  unoPlayed: 0,
  unoWins: 0,
  xiangqiPlayed: 0,
  xiangqiWins: 0,
  currentStreak: 0,
  maxStreak: 0,
  highestSingleWin: 0,
  history: [],
  arcadeStats: {},
};

export function loadSettings(): AppSettings {
  try {
    const raw = readRaw(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
    const parsed = parseJson(raw) as Partial<AppSettings>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
    const lv = Number(parsed.xiangqiLevel);
    const xiangqiLevel = lv >= 1 && lv <= 6 ? (Math.round(lv) as AppSettings['xiangqiLevel']) : 3;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      xiangqiLevel,
      cheats: {
        ...DEFAULT_CHEATS,
        ...(parsed.cheats ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    saveJson(SETTINGS_KEY, settings);
  } catch {
    // ignore storage quota errors
  }
}

// Older saves include 24 recent results and all-time totals. Rebuild only
// known runs, without replaying any rewards. New counters are independent
// of the size of this log and survive the later eviction of old matches.
function restoreGameStats(saved: PlayerStats['arcadeStats'], history: MatchHistoryItem[]) {
  const stats = { ...saved };
  for (const id of gameIds) {
    const prior = stats[id];
    if (
      prior &&
      Number.isSafeInteger(prior.currentStreak) &&
      prior.currentStreak >= 0 &&
      Number.isSafeInteger(prior.maxStreak) &&
      prior.maxStreak >= prior.currentStreak
    )
      continue;
    const entries = history.filter((h) => h.game === id);
    if (!prior && !entries.length) continue;
    const played = prior?.played ?? entries.length;
    const won = prior?.won ?? entries.filter((h) => h.won).length;
    let current = 0,
      peak = 0;
    if (played === won) {
      current = peak = won;
    } else {
      for (const h of entries.reverse()) {
        current = nextStreak(current, h);
        peak = Math.max(peak, current);
      }
    }
    stats[id] = {
      played,
      won,
      bestScore: prior?.bestScore ?? Math.max(0, ...entries.map((h) => h.score ?? h.netDelta)),
      currentStreak: current,
      maxStreak: peak,
    };
  }
  return stats;
}

function nextStreak(current: number, result: MatchHistoryItem) {
  return result.draw ? current : result.won ? current + 1 : 0;
}

export function loadStats(): PlayerStats {
  try {
    const raw = readRaw(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, history: [], arcadeStats: {} };
    const parsed = parseJson(raw) as Partial<PlayerStats>;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATS, history: [], arcadeStats: {} };
    const history = Array.isArray(parsed.history)
      ? parsed.history.filter((h) => h && typeof h.won === 'boolean').slice(0, 24)
      : [];
    return {
      ...DEFAULT_STATS,
      ...parsed,
      history,
      arcadeStats: restoreGameStats(parsed.arcadeStats, history),
    };
  } catch {
    return { ...DEFAULT_STATS, history: [], arcadeStats: {} };
  }
}

export function saveStats(stats: PlayerStats): void {
  try {
    saveJson(STATS_KEY, stats);
  } catch {
    // ignore
  }
}

export function setPlayerBalance(prev: PlayerStats, newBalance: number): PlayerStats {
  const safe = Number.isFinite(newBalance)
    ? Math.max(-99999999, Math.min(999999999, Math.round(newBalance)))
    : prev.balance;
  const next: PlayerStats = { ...prev, balance: safe };
  saveStats(next);
  return next;
}

export function recordMatchStats(prev: PlayerStats, entry: MatchHistoryItem): PlayerStats {
  const gamesPlayed = prev.gamesPlayed + 1;
  const gamesWon = prev.gamesWon + (entry.won ? 1 : 0);
  const isDdz = entry.game === 'doudizhu';
  const isMj = entry.game === 'mahjong';
  const isUno = entry.game === 'uno';
  const isXq = entry.game === 'xiangqi';
  const landlordWins = prev.landlordWins + (isDdz && entry.won && entry.role === 'landlord' ? 1 : 0);
  const peasantWins = prev.peasantWins + (isDdz && entry.won && entry.role === 'peasant' ? 1 : 0);
  const mahjongPlayed = prev.mahjongPlayed + (isMj ? 1 : 0);
  const mahjongWins = prev.mahjongWins + (isMj && entry.won ? 1 : 0);
  const unoPlayed = prev.unoPlayed + (isUno ? 1 : 0);
  const unoWins = prev.unoWins + (isUno && entry.won ? 1 : 0);
  const xiangqiPlayed = prev.xiangqiPlayed + (isXq ? 1 : 0);
  const xiangqiWins = prev.xiangqiWins + (isXq && entry.won ? 1 : 0);
  const currentStreak = nextStreak(prev.currentStreak, entry);
  const maxStreak = Math.max(prev.maxStreak, currentStreak);
  const highestSingleWin = Math.max(prev.highestSingleWin, entry.netDelta > 0 ? entry.netDelta : 0);
  const balance = prev.balance + entry.netDelta;
  const history = [entry, ...prev.history].slice(0, 24);
  const prevArc = prev.arcadeStats?.[entry.game] ?? {
    played: 0,
    won: 0,
    bestScore: 0,
    currentStreak: 0,
    maxStreak: 0,
  };
  const gameStreak = nextStreak(prevArc.currentStreak, entry);
  const arcadeStats = {
    ...(prev.arcadeStats ?? {}),
    [entry.game]: {
      played: prevArc.played + 1,
      currentStreak: gameStreak,
      maxStreak: Math.max(prevArc.maxStreak, gameStreak),
      won: prevArc.won + (entry.won ? 1 : 0),
      bestScore: Math.max(prevArc.bestScore, entry.score ?? entry.netDelta, 0),
    },
  };
  const next: PlayerStats = {
    balance,
    gamesPlayed,
    gamesWon,
    landlordWins,
    peasantWins,
    mahjongPlayed,
    mahjongWins,
    unoPlayed,
    unoWins,
    xiangqiPlayed,
    xiangqiWins,
    currentStreak,
    maxStreak,
    highestSingleWin,
    history,
    arcadeStats,
  };
  saveStats(next);
  return next;
}
