import type { Difficulty, ScoringMode } from '../games/doudizhu/engine/types';
import { MahjongTile } from '../games/mahjong/ui/MahjongTile';
import { UnoCard } from '../games/uno/ui/UnoCard';
import {
  isAnyCheatActive,
  type AppSettings,
  type PlayerStats,
  type PowerMode,
} from '../platform/types';

export interface LobbyScreenProps {
  settings: AppSettings;
  stats: PlayerStats;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartDouDizhu: () => void;
  onStartMahjong: (withTutorial: boolean) => void;
  onStartUno: () => void;
  onOpenRules: (game: 'doudizhu' | 'mahjong' | 'uno') => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

const DIFF_OPTIONS: Array<{ value: Difficulty; label: string }> = [
  { value: 'easy', label: '新手' },
  { value: 'medium', label: '进阶' },
  { value: 'hard', label: '大师' },
];

const BASE_OPTIONS = [10, 20, 50, 100];

const POWER_OPTIONS: Array<{ value: PowerMode; label: string }> = [
  { value: 'standard', label: '标准' },
  { value: 'eco', label: '省电' },
  { value: 'oled-eco', label: 'OLED极省' },
];

const SCORE_OPTIONS: Array<{ value: ScoringMode; label: string }> = [
  { value: 'dual', label: '双轨' },
  { value: 'classic', label: '经典' },
];

export function LobbyScreen({
  settings,
  stats,
  onUpdateSettings,
  onStartDouDizhu,
  onStartMahjong,
  onStartUno,
  onOpenRules,
  onOpenSettings,
  onOpenTrainer,
}: LobbyScreenProps) {
  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
      : 0;
  const cheatActive = isAnyCheatActive(settings.cheats);

  return (
    <div className="lobby safe-area">
      <header className="lobby-header">
        <div className="brand-group">
          <img
            src="./icons/icon.svg"
            alt="轻弈棋牌图标"
            className="brand-logo"
          />
          <div>
            <div className="brand-title">轻弈棋牌 · 三合一离线厅</div>
            <div className="brand-sub">斗地主 · 经典大众麻将 · 经典 UNO · 内置修改器</div>
          </div>
        </div>

        <div className="lobby-stats-bar">
          <span className="stat-pill">
            积分 <strong>{stats.balance}</strong>
          </span>
          <span className="stat-pill">
            胜率 <strong>{winRate}%</strong> ({stats.gamesWon}/{stats.gamesPlayed})
          </span>
          <button
            type="button"
            className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`}
            onClick={onOpenTrainer}
          >
            ⚡修改器
          </button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>
            设置
          </button>
        </div>
      </header>

      {/* Shared compact config toolbar */}
      <div className="lobby-toolbar">
        <div className="chip-group">
          <span className="toolbar-label">难度</span>
          {DIFF_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`btn-chip ${settings.difficulty === opt.value ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ difficulty: opt.value })}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="chip-group">
          <span className="toolbar-label">底分</span>
          {BASE_OPTIONS.map((base) => (
            <button
              key={base}
              type="button"
              className={`btn-chip ${settings.baseScore === base ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ baseScore: base })}
            >
              {base}
            </button>
          ))}
        </div>
        <div className="chip-group">
          <span className="toolbar-label">功耗</span>
          {POWER_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`btn-chip ${settings.powerMode === opt.value ? 'active' : ''}`}
              onClick={() => onUpdateSettings({ powerMode: opt.value })}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Game Showcase Grid */}
      <main className="lobby-grid-3">
        {/* Card 1: Dou Dizhu */}
        <section className="panel-card game-showcase-card">
          <div className="hero-top">
            <h1 className="hero-title" style={{ fontSize: 17 }}>欢乐斗地主</h1>
            <button type="button" className="btn-chip" onClick={() => onOpenRules('doudizhu')}>
              规则
            </button>
          </div>
          <p className="hero-desc">12 大牌型 · 记牌器 · 滑动连选 · 透视/定身</p>
          <div className="chip-group">
            {SCORE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`btn-chip ${settings.scoringMode === opt.value ? 'active' : ''}`}
                onClick={() => onUpdateSettings({ scoringMode: opt.value })}
              >
                {opt.label}计分
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-gold"
            style={{ width: '100%', padding: '8px 12px' }}
            onClick={onStartDouDizhu}
          >
            开始斗地主
          </button>
        </section>

        {/* Card 2: Classic 136-Tile Mahjong */}
        <section className="panel-card game-showcase-card">
          <div className="hero-top">
            <h2 className="hero-title" style={{ fontSize: 17 }}>经典大众麻将</h2>
            <button type="button" className="btn-chip" onClick={() => onOpenRules('mahjong')}>
              番表
            </button>
          </div>
          <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
            <MahjongTile tile={{ id: 'lv1', kind: 18 }} size="compact" />
            <MahjongTile tile={{ id: 'lv2', kind: 9 }} size="compact" />
            <MahjongTile tile={{ id: 'lv3', kind: 31 }} size="compact" />
            <MahjongTile tile={{ id: 'lv4', kind: 32 }} size="compact" />
            <MahjongTile tile={{ id: 'lv5', kind: 4 }} size="compact" />
          </div>
          <p className="hero-desc">红木玉翠牌桌 · 互动教学 · 强制点炮</p>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              type="button"
              className="btn btn-green"
              style={{ flex: 1, padding: '8px 6px', fontSize: 12 }}
              onClick={() => onStartMahjong(true)}
            >
              🎓 新手教学
            </button>
            <button
              type="button"
              className="btn btn-gold"
              style={{ flex: 1, padding: '8px 6px', fontSize: 12 }}
              onClick={() => onStartMahjong(false)}
            >
              开始麻将
            </button>
          </div>
        </section>

        {/* Card 3: Classic 108-Card UNO */}
        <section className="panel-card game-showcase-card">
          <div className="hero-top">
            <h2 className="hero-title" style={{ fontSize: 17 }}>经典 UNO</h2>
            <button type="button" className="btn-chip" onClick={() => onOpenRules('uno')}>
              规则
            </button>
          </div>
          <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
            <UnoCard card={{ id: 'lu1', color: 'red', value: '7' }} size="tiny" />
            <UnoCard card={{ id: 'lu2', color: 'blue', value: 'skip' }} size="tiny" />
            <UnoCard card={{ id: 'lu3', color: 'green', value: 'draw2' }} size="tiny" />
            <UnoCard card={{ id: 'lu4', color: 'yellow', value: 'reverse' }} size="tiny" />
            <UnoCard card={{ id: 'lu5', color: 'wild', value: 'wild4' }} size="tiny" />
          </div>
          <p className="hero-desc">108张官方牌 · +2/+4叠加 · 抓漏喊 UNO!</p>
          <button
            type="button"
            className="btn btn-gold"
            style={{ width: '100%', padding: '8px 12px' }}
            onClick={onStartUno}
          >
            开始 UNO
          </button>
        </section>
      </main>

      <footer className="lobby-footer">
        <span>静止画面零帧率渲染 · 三套五声/拉丁律动 BGM · 切后台自动暂停</span>
        <span>单机离线 · v1.2</span>
      </footer>
    </div>
  );
}
