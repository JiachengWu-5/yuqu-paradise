import type {
  AppSettings,
  CheatSettings,
  MatchHistoryItem,
  PlayerStats,
} from './types';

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
  dressupPerfectScore: false,
  multiplierBoost: 1,
};

export const DEFAULT_SETTINGS: AppSettings = {
  difficulty: 'medium',
  xiangqiLevel: 3,
  scoringMode: 'dual',
  baseScore: 20,
  powerMode: 'standard',
  soundEnabled: true,
  bgmEnabled: true,
  hapticsEnabled: true,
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
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, cheats: { ...DEFAULT_CHEATS } };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const lv = Number(parsed.xiangqiLevel);
    const xiangqiLevel =
      lv >= 1 && lv <= 6 ? (Math.round(lv) as AppSettings['xiangqiLevel']) : 3;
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
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS, history: [], arcadeStats: {} };
    const parsed = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...DEFAULT_STATS,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history : [],
      arcadeStats:
        parsed.arcadeStats && typeof parsed.arcadeStats === 'object'
          ? parsed.arcadeStats
          : {},
    };
  } catch {
    return { ...DEFAULT_STATS, history: [], arcadeStats: {} };
  }
}

export function saveStats(stats: PlayerStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
}

export function setPlayerBalance(
  prev: PlayerStats,
  newBalance: number,
): PlayerStats {
  const safe = Number.isFinite(newBalance)
    ? Math.max(-99999999, Math.min(999999999, Math.round(newBalance)))
    : prev.balance;
  const next: PlayerStats = { ...prev, balance: safe };
  saveStats(next);
  return next;
}

export function recordMatchStats(
  prev: PlayerStats,
  entry: MatchHistoryItem,
): PlayerStats {
  const gamesPlayed = prev.gamesPlayed + 1;
  const gamesWon = prev.gamesWon + (entry.won ? 1 : 0);
  const isDdz = entry.game === 'doudizhu';
  const isMj = entry.game === 'mahjong';
  const isUno = entry.game === 'uno';
  const isXq = entry.game === 'xiangqi';
  const landlordWins =
    prev.landlordWins +
    (isDdz && entry.won && entry.role === 'landlord' ? 1 : 0);
  const peasantWins =
    prev.peasantWins +
    (isDdz && entry.won && entry.role === 'peasant' ? 1 : 0);
  const mahjongPlayed = prev.mahjongPlayed + (isMj ? 1 : 0);
  const mahjongWins = prev.mahjongWins + (isMj && entry.won ? 1 : 0);
  const unoPlayed = prev.unoPlayed + (isUno ? 1 : 0);
  const unoWins = prev.unoWins + (isUno && entry.won ? 1 : 0);
  const xiangqiPlayed = prev.xiangqiPlayed + (isXq ? 1 : 0);
  const xiangqiWins = prev.xiangqiWins + (isXq && entry.won ? 1 : 0);
  const currentStreak = entry.won ? prev.currentStreak + 1 : 0;
  const maxStreak = Math.max(prev.maxStreak, currentStreak);
  const highestSingleWin = Math.max(
    prev.highestSingleWin,
    entry.netDelta > 0 ? entry.netDelta : 0,
  );
  const balance = prev.balance + entry.netDelta;
  const history = [entry, ...prev.history].slice(0, 24);
  const prevArc = prev.arcadeStats?.[entry.game] ?? {
    played: 0,
    won: 0,
    bestScore: 0,
  };
  const arcadeStats = {
    ...(prev.arcadeStats ?? {}),
    [entry.game]: {
      played: prevArc.played + 1,
      won: prevArc.won + (entry.won ? 1 : 0),
      bestScore: Math.max(prevArc.bestScore, Math.max(0, entry.netDelta)),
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
