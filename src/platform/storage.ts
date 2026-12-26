import type { AppSettings, MatchHistoryItem, PlayerStats } from './types';

const SETTINGS_KEY = 'qingyi.settings.v1';
const STATS_KEY = 'qingyi.stats.v1';

export const DEFAULT_SETTINGS: AppSettings = {
  difficulty: 'medium',
  scoringMode: 'dual',
  baseScore: 20,
  powerMode: 'standard',
  soundEnabled: true,
  hapticsEnabled: true,
  showCardCounter: true,
  sortMode: 'rank',
};

export const DEFAULT_STATS: PlayerStats = {
  balance: 5000,
  gamesPlayed: 0,
  gamesWon: 0,
  landlordWins: 0,
  peasantWins: 0,
  currentStreak: 0,
  maxStreak: 0,
  highestSingleWin: 0,
  history: [],
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, history: [] };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { ...DEFAULT_STATS, history: [] };
  }
}

export function saveStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function recordMatchStats(
  prev: PlayerStats,
  entry: MatchHistoryItem,
): PlayerStats {
  const gamesPlayed = prev.gamesPlayed + 1;
  const gamesWon = prev.gamesWon + (entry.won ? 1 : 0);
  const landlordWins =
    prev.landlordWins + (entry.won && entry.role === 'landlord' ? 1 : 0);
  const peasantWins =
    prev.peasantWins + (entry.won && entry.role === 'peasant' ? 1 : 0);
  const currentStreak = entry.won ? prev.currentStreak + 1 : 0;
  const maxStreak = Math.max(prev.maxStreak, currentStreak);
  const highestSingleWin = Math.max(
    prev.highestSingleWin,
    entry.netDelta > 0 ? entry.netDelta : 0,
  );
  const balance = prev.balance + entry.netDelta;
  const history = [entry, ...prev.history].slice(0, 15);
  const next: PlayerStats = {
    balance,
    gamesPlayed,
    gamesWon,
    landlordWins,
    peasantWins,
    currentStreak,
    maxStreak,
    highestSingleWin,
    history,
  };
  saveStats(next);
  return next;
}
