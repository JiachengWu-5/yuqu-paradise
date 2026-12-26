import type { Difficulty, ScoringMode } from '../games/doudizhu/engine/types';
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
  onStartMahjong: () => void;
  onOpenRules: (game: 'doudizhu' | 'mahjong') => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
}

const DIFF_OPTIONS: Array<{ value: Difficulty; label: string }> = [
  { value: 'easy', label: '新手' },
  { value: 'medium', label: '进阶' },
  { value: 'hard', label: '大师' },
];

const SCORE_OPTIONS: Array<{ value: ScoringMode; label: string }> = [
  { value: 'dual', label: '双轨积分' },
  { value: 'classic', label: '经典倍率' },
];

const BASE_OPTIONS = [10, 20, 50, 100];

const POWER_OPTIONS: Array<{ value: PowerMode; label: string }> = [
  { value: 'standard', label: '标准' },
  { value: 'eco', label: '省电' },
  { value: 'oled-eco', label: 'OLED极省' },
];

export function LobbyScreen({
  settings,
  stats,
  onUpdateSettings,
  onStartDouDizhu,
  onStartMahjong,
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
            <div className="brand-title">轻弈棋牌 · 斗地主 &amp; 麻将</div>
            <div className="brand-sub">离线单机 · 事件驱动低功耗 · 内置修改器</div>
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

      <main className="lobby-grid" style={{ gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)' }}>
        {/* Game 1: Dou Dizhu */}
        <section className="panel-card doudizhu-hero">
          <div className="hero-top">
            <div>
              <h1 className="hero-title">欢乐斗地主</h1>
              <p className="hero-desc">
                12 大牌型 · 记牌器 · 滑动连选 · 双轨积分 · 透视/定身修改器
              </p>
            </div>
            <button
              type="button"
              className="btn-chip"
              onClick={() => onOpenRules('doudizhu')}
            >
              规则
            </button>
          </div>

          <div className="config-rows">
            <div className="config-row">
              <span className="config-label">AI 难度</span>
              <div className="chip-group">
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
            </div>

            <div className="config-row">
              <span className="config-label">计分模式</span>
              <div className="chip-group">
                {SCORE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`btn-chip ${settings.scoringMode === opt.value ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ scoringMode: opt.value })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="config-row">
              <span className="config-label">底分</span>
              <div className="chip-group">
                {BASE_OPTIONS.map((base) => (
                  <button
                    key={base}
                    type="button"
                    className={`btn-chip ${settings.baseScore === base ? 'active' : ''}`}
                    onClick={() => onUpdateSettings({ baseScore: base })}
                  >
                    {base}分
                  </button>
                ))}
              </div>
            </div>

            <div className="config-row">
              <span className="config-label">功耗模式</span>
              <div className="chip-group">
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
          </div>

          <div className="hero-cta">
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              {cheatActive ? '⚡ 修改器生效中' : '支持透视 / 定身 / 倍率修改'}
            </span>
            <button
              type="button"
              className="btn btn-gold cta-start"
              onClick={onStartDouDizhu}
            >
              开始斗地主
            </button>
          </div>
        </section>

        {/* Game 2: Classic 136-Tile Mahjong */}
        <section className="panel-card doudizhu-hero">
          <div className="hero-top">
            <div>
              <h2 className="hero-title">经典大众麻将</h2>
              <p className="hero-desc">
                136张 · 吃碰杠胡 · 十三幺/清一色/七对 · 听牌提示 · 强制点炮
              </p>
            </div>
            <button
              type="button"
              className="btn-chip"
              onClick={() => onOpenRules('mahjong')}
            >
              番表
            </button>
          </div>

          <div className="mahjong-tiles" aria-hidden="true">
            <div className="mj-mini-tile red">中</div>
            <div className="mj-mini-tile">發</div>
            <div className="mj-mini-tile">白</div>
            <div className="mj-mini-tile red">万</div>
            <div className="mj-mini-tile">筒</div>
          </div>

          <div style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
            共用上方 <strong>AI 难度</strong>、<strong>底分 ({settings.baseScore}分)</strong>、<strong>功耗模式</strong> 与 <strong>修改器</strong>。
            {stats.mahjongPlayed > 0 && (
              <div style={{ marginTop: 3 }}>
                麻将战绩：<strong>{stats.mahjongWins}</strong> 胜 / {stats.mahjongPlayed} 局
              </div>
            )}
          </div>

          <div className="hero-cta">
            <span className="mahjong-badge">已就绪</span>
            <button
              type="button"
              className="btn btn-gold cta-start"
              onClick={onStartMahjong}
            >
              开始麻将
            </button>
          </div>
        </section>
      </main>

      <footer className="lobby-footer">
        <span>静止画面零帧率渲染 · 切后台自动冻结计时器与音频</span>
        <span>单机离线运行 · 不收集任何数据</span>
      </footer>
    </div>
  );
}
