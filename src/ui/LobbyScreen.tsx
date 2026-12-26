import type { Difficulty, ScoringMode } from '../games/doudizhu/engine/types';
import type { AppSettings, PlayerStats, PowerMode } from '../platform/types';

export interface LobbyScreenProps {
  settings: AppSettings;
  stats: PlayerStats;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartDouDizhu: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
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
  { value: 'standard', label: '标准流畅' },
  { value: 'eco', label: '省电模式' },
  { value: 'oled-eco', label: 'OLED 极省' },
];

export function LobbyScreen({
  settings,
  stats,
  onUpdateSettings,
  onStartDouDizhu,
  onOpenRules,
  onOpenSettings,
}: LobbyScreenProps) {
  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
      : 0;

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
            <div className="brand-title">轻弈棋牌 · 斗地主</div>
            <div className="brand-sub">离线单机 · 事件驱动低功耗 · 含安卓打包工程</div>
          </div>
        </div>

        <div className="lobby-stats-bar">
          <span className="stat-pill">
            积分 <strong>{stats.balance}</strong>
          </span>
          <span className="stat-pill">
            胜率 <strong>{winRate}%</strong> ({stats.gamesWon}/{stats.gamesPlayed})
          </span>
          <span className="stat-pill">
            连胜 <strong>{stats.currentStreak}</strong>
          </span>
          <button type="button" className="btn-chip" onClick={onOpenRules}>
            规则
          </button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>
            设置
          </button>
        </div>
      </header>

      <main className="lobby-grid">
        {/* Main Game Card: Dou Dizhu */}
        <section className="panel-card doudizhu-hero">
          <div className="hero-top">
            <div>
              <h1 className="hero-title">欢乐斗地主</h1>
              <p className="hero-desc">
                12 大牌型完整校验 · 记牌器 · 滑动连选 · 双轨积分账单 · 三档公平 AI
              </p>
            </div>
            <span className="mahjong-badge">已就绪</span>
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
                    {base} 分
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
              {settings.scoringMode === 'dual'
                ? '经典倍率 + 顺子/连对/飞机/炸弹额外奖励分'
                : '纯经典欢乐斗地主倍率结算'}
            </span>
            <button
              type="button"
              className="btn btn-gold cta-start"
              onClick={onStartDouDizhu}
            >
              开始对局
            </button>
          </div>
        </section>

        {/* Extensible Roadmap Card: Mahjong */}
        <aside className="panel-card mahjong-card">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <strong style={{ fontSize: 16 }}>国标 / 四川麻将</strong>
              <span className="mahjong-badge">下一阶段</span>
            </div>
            <div className="mahjong-tiles" aria-hidden="true">
              <div className="mj-mini-tile red">中</div>
              <div className="mj-mini-tile">發</div>
              <div className="mj-mini-tile">万</div>
              <div className="mj-mini-tile">筒</div>
            </div>
            <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
              已预留 <code>src/games/mahjong/</code> 模块接口，完成后直接复用当前安卓壳、省电调度、音效与战绩大厅。
            </p>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            共享层：<code>src/platform/</code>
          </div>
        </aside>
      </main>

      <footer className="lobby-footer">
        <span>静止画面零帧率渲染 · 切后台自动冻结计时器与音频</span>
        <span>单机离线运行 · 不收集任何数据</span>
      </footer>
    </div>
  );
}
