import { useState } from 'react';
import type { Difficulty } from '../games/doudizhu/engine/types';
import { getLevelSpec } from '../games/xiangqi/engine/ai';
import {
  isAnyCheatActive,
  type AppSettings,
  type GameId,
  type PlayerStats,
  type PowerMode,
} from '../platform/types';

export interface LobbyScreenProps {
  settings: AppSettings;
  stats: PlayerStats;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartGame: (game: GameId, opts?: { mjTutorial?: boolean }) => void;
  onOpenRules: (game: 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi') => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onOpenAppleInstall: () => void;
}

type CategoryId = 'all' | 'boardcard' | 'puzzle' | 'party';

const DIFF_OPTIONS: Array<{ value: Difficulty; label: string }> = [
  { value: 'easy', label: '新手' },
  { value: 'medium', label: '进阶' },
  { value: 'hard', label: '大师' },
];

const POWER_OPTIONS: Array<{ value: PowerMode; label: string }> = [
  { value: 'standard', label: '标准' },
  { value: 'eco', label: '省电' },
  { value: 'oled-eco', label: 'OLED' },
];

interface ArcadeMeta {
  id: GameId;
  cat: Exclude<CategoryId, 'all'>;
  name: string;
  desc: string;
  icon: string;
  accent: string;
  rulesKey?: 'doudizhu' | 'mahjong' | 'uno' | 'xiangqi';
}

const ARCADE_GAMES: ReadonlyArray<ArcadeMeta> = [
  { id: 'doudizhu', cat: 'boardcard', name: '欢乐斗地主', desc: '飞机/炸弹/王炸强震动', icon: '🃏💣', accent: '#f59e0b', rulesKey: 'doudizhu' },
  { id: 'mahjong', cat: 'boardcard', name: '经典麻将', desc: '吃碰杠胡特效 · 5关教学', icon: '🀄✨', accent: '#10b981', rulesKey: 'mahjong' },
  { id: 'uno', cat: 'boardcard', name: '经典 UNO', desc: '108张 · +2/+4叠加', icon: '🌈🎴', accent: '#ef4444', rulesKey: 'uno' },
  { id: 'xiangqi', cat: 'boardcard', name: '中国象棋', desc: '六档大师AI · 开局库', icon: '帅将', accent: '#d97706', rulesKey: 'xiangqi' },
  { id: 'spider', cat: 'puzzle', name: '蜘蛛纸牌', desc: '1/2/4花色 · 智能提示', icon: '🕷️♠', accent: '#22c55e' },
  { id: 'match3', cat: 'puzzle', name: '宝石对对碰', desc: '连消爆破 · 激光彩虹球', icon: '💎💥', accent: '#8b5cf6' },
  { id: 'lianliankan', cat: 'puzzle', name: '闪电连连看', desc: '2拐角路径 · 重力模式', icon: '⚡🍓', accent: '#06b6d4' },
  { id: 'ludo', cat: 'party', name: '经典飞行棋', desc: '超级飞越 · 击落敌机', icon: '✈️🎲', accent: '#3b82f6' },
  { id: 'monopoly', cat: 'party', name: '中国大富翁', desc: '32格地标 · 6大道具卡', icon: '🏙️🎰', accent: '#eab308' },
  { id: 'dressup', cat: 'party', name: '美女换装坊', desc: '本地库容颜服饰 · 评分', icon: '👗👑', accent: '#ec4899' },
];

export function LobbyScreen({
  settings,
  stats,
  onUpdateSettings,
  onStartGame,
  onOpenRules,
  onOpenSettings,
  onOpenTrainer,
  onOpenAppleInstall,
}: LobbyScreenProps) {
  const [cat, setCat] = useState<CategoryId>('all');
  const winRate =
    stats.gamesPlayed > 0
      ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
      : 0;
  const cheatActive = isAnyCheatActive(settings.cheats);
  const xqLv = getLevelSpec(settings.xiangqiLevel);

  const visibleGames = cat === 'all' ? ARCADE_GAMES : ARCADE_GAMES.filter((g) => g.cat === cat);

  return (
    <div className="lobby safe-area" style={{ gap: 6 }}>
      <header className="lobby-header">
        <div className="brand-group">
          <img
            src="./icons/icon.svg"
            alt="轻弈游乐厅"
            className="brand-logo"
            style={{ width: 32, height: 32 }}
          />
          <div>
            <div className="brand-title" style={{ fontSize: 16 }}>
              轻弈游乐厅 · 十合一离线集锦
            </div>
            <div className="brand-sub">棋牌 · 益智消除 · 桌游 · 换装 · 强效震动特效</div>
          </div>
        </div>

        <div className="lobby-stats-bar">
          <span className="stat-pill">积分 <strong>{stats.balance}</strong></span>
          <span className="stat-pill">胜率 <strong>{winRate}%</strong></span>
          <button type="button" className="btn-chip" onClick={onOpenAppleInstall}>🍎 iOS/Mac</button>
          <button type="button" className={`btn-chip ${cheatActive ? 'cheat-on' : ''}`} onClick={onOpenTrainer}>⚡修改器</button>
          <button type="button" className="btn-chip" onClick={onOpenSettings}>设置</button>
        </div>
      </header>

      <div className="lobby-toolbar" style={{ padding: '4px 9px', flexWrap: 'wrap', gap: 6 }}>
        <div className="chip-group">
          {[
            { id: 'all', label: '全部(10)' },
            { id: 'boardcard', label: '棋牌(4)' },
            { id: 'puzzle', label: '益智(3)' },
            { id: 'party', label: '桌游换装(3)' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              className={`btn-chip ${cat === c.id ? 'active' : ''}`}
              onClick={() => setCat(c.id as CategoryId)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="chip-group" style={{ marginLeft: 'auto' }}>
          <span className="toolbar-label">AI</span>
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

      <main className={`lobby-grid-10 ${cat !== 'all' ? 'few-items' : ''}`}>
        {visibleGames.map((g) => (
          <section
            key={g.id}
            className="arcade-card"
            style={{ borderTop: `3px solid ${g.accent}` }}
          >
            <div className="arcade-card-head">
              <span className="arcade-card-title">{g.name}</span>
              {g.rulesKey && (
                <button
                  type="button"
                  className="btn-chip"
                  style={{ padding: '1px 5px', fontSize: 9 }}
                  onClick={() => onOpenRules(g.rulesKey!)}
                >
                  规则
                </button>
              )}
              {g.id === 'xiangqi' && (
                <span className="mult-tag" style={{ fontSize: 9 }}>Lv.{xqLv.level}</span>
              )}
            </div>

            <div className="arcade-card-icon" aria-hidden="true">
              {g.id === 'xiangqi' ? (
                <span className="xq-mini-icons">
                  <span className="xq-mini-disc red">帅</span>
                  <span className="xq-mini-disc black">将</span>
                </span>
              ) : (
                <span>{g.icon}</span>
              )}
            </div>

            <div className="arcade-card-desc">{g.desc}</div>

            <div className="arcade-card-btns">
              {g.id === 'mahjong' && (
                <button
                  type="button"
                  className="btn btn-green"
                  onClick={() => onStartGame('mahjong', { mjTutorial: true })}
                >
                  教学
                </button>
              )}
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => onStartGame(g.id, { mjTutorial: false })}
              >
                开始
              </button>
            </div>
          </section>
        ))}
      </main>

      <footer className="lobby-footer">
        <span>静止零帧率省电 · 七套主题BGM · 强效多段震动反馈 · 支持 iPhone/Mac 离线安装</span>
        <span>单机离线 · v2.0</span>
      </footer>
    </div>
  );
}
