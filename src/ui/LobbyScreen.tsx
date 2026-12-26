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
  onStartXiangqi: () => void;
  onOpenRules: (game: 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi') => void;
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
  onStartXiangqi,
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
    <div className="lobby safe-area" style={{ gap: 6 }}>
      <header className="lobby-header">
        <div className="brand-group">
          <img
            src="./icons/icon.svg"
            alt="轻弈棋牌图标"
            className="brand-logo"
            style={{ width: 32, height: 32 }}
          />
          <div>
            <div className="brand-title" style={{ fontSize: 16 }}>
              轻弈棋牌 · 四合一离线厅
            </div>
            <div className="brand-sub">斗地主 · 经典麻将 · UNO · 中国象棋</div>
          </div>
        </div>

        <div className="lobby-stats-bar">
          <span className="stat-pill">
            积分 <strong>{stats.balance}</strong>
          </span>
          <span className="stat-pill">
            胜率 <strong>{winRate}%</strong>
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
      <div className="lobby-toolbar" style={{ padding: '4px 9px' }}>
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

      {/* 2x2 Four-Game Showcase Grid */}
      <main className="lobby-grid-4">
        {/* 1. Dou Dizhu */}
        <section className="panel-card game-tile-card">
          <div className="hero-top">
            <h1 className="hero-title" style={{ fontSize: 16, margin: 0 }}>欢乐斗地主</h1>
            <div style={{ display: 'flex', gap: 4 }}>
              {SCORE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`btn-chip ${settings.scoringMode === opt.value ? 'active' : ''}`}
                  style={{ padding: '2px 7px', fontSize: 10 }}
                  onClick={() => onUpdateSettings({ scoringMode: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
              <button type="button" className="btn-chip" style={{ padding: '2px 7px', fontSize: 10 }} onClick={() => onOpenRules('doudizhu')}>
                规则
              </button>
            </div>
          </div>
          <div className="lobby-card-mid">
            <span className="hero-desc">大牌滑动连选 · 12大牌型 · 记牌器 · 透视/定身</span>
          </div>
          <button type="button" className="btn btn-gold" style={{ padding: '6px 12px' }} onClick={onStartDouDizhu}>
            开始斗地主
          </button>
        </section>

        {/* 2. Classic Mahjong */}
        <section className="panel-card game-tile-card">
          <div className="hero-top">
            <h2 className="hero-title" style={{ fontSize: 16, margin: 0 }}>经典大众麻将</h2>
            <button type="button" className="btn-chip" style={{ padding: '2px 7px', fontSize: 10 }} onClick={() => onOpenRules('mahjong')}>
              番表
            </button>
          </div>
          <div className="lobby-card-mid">
            <div style={{ display: 'flex', gap: 2 }}>
              <MahjongTile tile={{ id: 'lv1', kind: 18 }} size="tiny" />
              <MahjongTile tile={{ id: 'lv2', kind: 9 }} size="tiny" />
              <MahjongTile tile={{ id: 'lv3', kind: 31 }} size="tiny" />
              <MahjongTile tile={{ id: 'lv4', kind: 32 }} size="tiny" />
            </div>
            <span className="hero-desc">红木玉翠SVG · 5关教学</span>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-green" style={{ flex: 1, padding: '6px 6px', fontSize: 12 }} onClick={() => onStartMahjong(true)}>
              🎓 新手教学
            </button>
            <button type="button" className="btn btn-gold" style={{ flex: 1, padding: '6px 6px', fontSize: 12 }} onClick={() => onStartMahjong(false)}>
              开始麻将
            </button>
          </div>
        </section>

        {/* 3. Classic UNO */}
        <section className="panel-card game-tile-card">
          <div className="hero-top">
            <h2 className="hero-title" style={{ fontSize: 16, margin: 0 }}>经典 UNO</h2>
            <button type="button" className="btn-chip" style={{ padding: '2px 7px', fontSize: 10 }} onClick={() => onOpenRules('uno')}>
              规则
            </button>
          </div>
          <div className="lobby-card-mid">
            <div style={{ display: 'flex', gap: 2 }}>
              <UnoCard card={{ id: 'lu1', color: 'red', value: '7' }} size="tiny" />
              <UnoCard card={{ id: 'lu2', color: 'blue', value: 'skip' }} size="tiny" />
              <UnoCard card={{ id: 'lu3', color: 'green', value: 'draw2' }} size="tiny" />
              <UnoCard card={{ id: 'lu4', color: 'wild', value: 'wild4' }} size="tiny" />
            </div>
            <span className="hero-desc">108张 · +2/+4叠加</span>
          </div>
          <button type="button" className="btn btn-gold" style={{ padding: '6px 12px' }} onClick={onStartUno}>
            开始 UNO
          </button>
        </section>

        {/* 4. Chinese Chess (Xiangqi) */}
        <section className="panel-card game-tile-card">
          <div className="hero-top">
            <h2 className="hero-title" style={{ fontSize: 16, margin: 0 }}>中国象棋</h2>
            <button type="button" className="btn-chip" style={{ padding: '2px 7px', fontSize: 10 }} onClick={() => onOpenRules('xiangqi')}>
              规则
            </button>
          </div>
          <div className="lobby-card-mid">
            <div className="xq-mini-icons" aria-hidden="true">
              <span className="xq-mini-disc red">帅</span>
              <span className="xq-mini-disc black">将</span>
              <span className="xq-mini-disc red">炮</span>
            </div>
            <span className="hero-desc">楚河汉界 · 步法推演</span>
          </div>
          <button type="button" className="btn btn-gold" style={{ padding: '6px 12px' }} onClick={onStartXiangqi}>
            开始象棋
          </button>
        </section>
      </main>

      <footer className="lobby-footer">
        <span>静止零帧率省电 · 四套主题 BGM · 切后台自动暂停</span>
        <span>单机离线 · v1.3</span>
      </footer>
    </div>
  );
}
