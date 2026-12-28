import { primeNote } from '../games/birds/Conservation';
import { useEffect, useState, type CSSProperties } from 'react';
import {
  BookOpen,
  ChevronRight,
  Feather,
  Flame,
  History,
  Dices,
  Joystick,
  Gamepad2,
  Layers,
  Play,
  Puzzle,
  Settings,
  Signal,
  Shield,
  Trophy,
  Zap,
} from 'lucide-react';
import { getLevelSpec } from '../games/xiangqi/engine/ai';
import { isNativeMobile, triggerHapticPattern } from '../platform/nativeBridge';
import { soundEngine } from '../platform/soundEngine';
import { isAnyCheatActive, type AppSettings, type GameId, type PlayerStats } from '../platform/types';
import { Coins, Tool } from './Tools';
import { actionIds, actions } from '../games/arcade/catalog';
import './lobby.css';

import { guide, type RuleId } from './gameGuide';
import { readJournal } from '../games/birds/journal';
import { FieldGuide } from '../games/birds/FieldGuide';
export interface LobbyScreenProps {
  settings: AppSettings;
  stats: PlayerStats;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartGame: (game: GameId, opts?: { mjTutorial?: boolean; focusBird?: number }) => void;
  onOpenRules: (game: RuleId) => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onOpenAppleInstall: () => void;
  category: Category;
  setCategory: (id: Category) => void;
}

const categories = [
  ['all', '全部游戏', Gamepad2],
  ['strategy', '策略', Shield],
  ['cards', '棋牌', Layers],
  ['puzzle', '益智', Puzzle],
  ['party', '休闲', Dices],
  ['action', '街机', Joystick],
] as const;
export type Category = (typeof categories)[number][0];
const games: { id: GameId; name: string; group: Category; hint: string; rules?: RuleId }[] = [
  { id: 'doudizhu', name: '智斗鸟贼', group: 'cards', hint: '斗地主玩法 · 分头救援', rules: 'doudizhu' },
  { id: 'redfive', name: '四人红五', group: 'cards', hint: '对家组队 · 捡分升级' },
  { id: 'mahjong', name: '经典麻将', group: 'cards', hint: '四人麻将 · 五关教学', rules: 'mahjong' },
  { id: 'uno', name: '经典 UNO', group: 'cards', hint: '反转方向 · 叠加罚牌', rules: 'uno' },
  { id: 'xiangqi', name: '中国象棋', group: 'cards', hint: '楚河汉界 · 六档棋力', rules: 'xiangqi' },
  { id: 'spider', name: '蜘蛛纸牌', group: 'puzzle', hint: '同花降序 · 收齐八组' },
  { id: 'ludo', name: '候鸟飞行棋', group: 'party', hint: '掷骰起飞 · 结伴迁徙' },
  { id: 'ranger', name: '羽林远征', group: 'strategy', hint: '飞羽队长 · 肉鸽卡牌' },
  { id: 'squad', name: actions.squad.title, group: 'strategy', hint: actions.squad.hint },
  { id: 'meadow', name: '鸟战盗猎', group: 'strategy', hint: '草坪布阵 · 破笼救鸟' },
  { id: 'arkbirds', name: '羽翼防线', group: 'strategy', hint: '高台阻挡 · 地形击退' },
  { id: 'watch', name: '林间快门', group: 'party', hint: '取景抓拍 · 寻访百鸟' },
  { id: 'monopoly', name: '湿地大亨', group: 'party', hint: '湿地修复 · 保护经营' },
  { id: 'blaster', name: actions.blaster.title, group: 'action', hint: actions.blaster.hint },
  { id: 'plump', name: '合成大肥鸟', group: 'puzzle', hint: '团子合成 · 企鹅成王' },
  { id: 'trio', name: '鸟了个鸟', group: 'puzzle', hint: '七格三消 · 每步有解' },
  { id: 'lianliankan', name: '百鸟连连看', group: 'puzzle', hint: '飞鸟配对 · 三种重力' },
  { id: 'match3', name: '翠鸟寻宝', group: 'puzzle', hint: '滑动三消 · 集宝放飞' },
  ...actionIds
    .filter((id) => id !== 'squad' && id !== 'blaster')
    .map((id) => ({
      id,
      name: actions[id].title,
      group: 'action' as const,
      hint: actions[id].hint,
    })),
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
  category: cat,
  setCategory: setCat,
}: LobbyScreenProps) {
  const [panel, setPanel] = useState<'help' | 'stats' | 'birds' | null>(null);
  const [detail, setDetail] = useState<Exclude<GameId, RuleId> | null>(null);
  const [recent, setRecent] = useState(false);
  const [journal] = useState(readJournal);
  useEffect(() => {
    if (!panel) primeNote();
  }, [panel]);
  const openHelp = (id: GameId) => {
    if (id in guide) {
      setDetail(id as Exclude<GameId, RuleId>);
      setPanel('help');
      return;
    }
    setPanel(null);
    onOpenRules(id as RuleId);
  };
  const visible = games.filter((g) => cat === 'all' || cat === g.group);
  const cheatActive = isAnyCheatActive(settings.cheats);
  const winRate = stats.gamesPlayed ? Math.round((stats.gamesWon * 100) / stats.gamesPlayed) + '%' : '—';
  const start = (id: GameId, tutorial = false) => {
    soundEngine.resumeIfNeeded();
    soundEngine.playCardSnap();
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    onStartGame(id, { mjTutorial: tutorial });
  };

  return (
    <div className="home safe-area">
      <header className="home-header">
        <h1>
          <img src="./art/mascot.webp" alt="" />
          <span>
            羽趣<em>乐园</em>
          </span>
        </h1>
        <button
          type="button"
          aria-label="鸟友图鉴"
          className="home-guide"
          onClick={() => {
            soundEngine.playSelectTick();
            setPanel('birds');
          }}
        >
          <Feather />
          <span>鸟友图鉴</span>
          <b>
            {journal.filter(Boolean).length}/{journal.length}
          </b>
        </button>
        <div className="home-balance">
          <Coins value={stats.balance} />
        </div>
        <Tool
          icon={Trophy}
          label="战绩"
          onClick={() => {
            setRecent(false);
            setPanel('stats');
          }}
        />
        <Tool icon={BookOpen} label="玩法" onClick={() => setPanel('help')} />
        <Tool icon={Zap} label="修改器" active={cheatActive} onClick={onOpenTrainer} />
        <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
      </header>
      <nav className="home-tabs" aria-label="游戏分类">
        {categories.map(([id, label, Icon]) => (
          <button
            key={id}
            aria-pressed={cat === id}
            onClick={() => {
              setCat(id);
              soundEngine.playSelectTick();
            }}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
        <div className="home-diff">
          <Signal size={15} />
          难度
          {(['easy', 'medium', 'hard'] as const).map((id, i) => (
            <button
              key={id}
              aria-pressed={settings.difficulty === id}
              onClick={() => {
                soundEngine.playSelectTick();
                onUpdateSettings({ difficulty: id });
              }}
            >
              {['新手', '进阶', '大师'][i]}
            </button>
          ))}
        </div>
      </nav>
      <main
        className={cat === 'all' ? 'shelf' : 'shelf curated'}
        key={cat}
        data-group={cat}
        aria-label={categories.find((c) => c[0] === cat)?.[1]}
        style={{ '--columns': cat === 'all' ? 7 : visible.length === 4 ? 2 : 3 } as CSSProperties}
      >
        {visible.map((g, i) => (
          <div
            key={g.id}
            className="game-cover"
            data-rules={g.rules ? 'yes' : undefined}
            data-count={g.id === 'mahjong' ? 2 : 1}
            style={{ '--i': i } as CSSProperties}
          >
            <button
              className="cover-play"
              aria-label={'开始' + g.name}
              aria-description={
                stats.arcadeStats?.[g.id]?.currentStreak
                  ? stats.arcadeStats[g.id]!.currentStreak + ' 连胜'
                  : undefined
              }
              data-game={g.id}
              onClick={() => start(g.id)}
            >
              <img src={'./art/' + g.id + '.webp'} alt="" draggable={false} />
              {!!stats.arcadeStats?.[g.id]?.currentStreak && (
                <span className="cover-streak" aria-hidden>
                  <Flame /> {stats.arcadeStats[g.id]?.currentStreak} 连胜
                </span>
              )}
              {cat === 'action' && !!stats.arcadeStats?.[g.id]?.played && (
                <em className="cover-best">
                  <Trophy /> {stats.arcadeStats?.[g.id]?.bestScore.toLocaleString()}
                </em>
              )}
              <span className="cover-caption">
                <strong>{g.name}</strong>
                {cat !== 'all' && (
                  <i aria-hidden>
                    <ChevronRight />
                  </i>
                )}
                {cat !== 'all' && (
                  <small>
                    {(g.id === 'xiangqi' ? '当前棋力 · ' + getLevelSpec(settings.xiangqiLevel).name : g.hint)
                      .split(' · ')
                      .map((part) => (
                        <span key={part}>{part}</span>
                      ))}
                  </small>
                )}
              </span>
            </button>
            {cat !== 'all' && g.rules && (
              <button
                className="cover-help"
                aria-label={g.name + '规则'}
                onClick={() => onOpenRules(g.rules!)}
              >
                规则
              </button>
            )}
            {cat !== 'all' && g.id === 'mahjong' && (
              <button className="cover-help tutorial" onClick={() => start('mahjong', true)}>
                教学
              </button>
            )}
          </div>
        ))}
      </main>
      {panel === 'birds' && (
        <FieldGuide
          log={journal}
          close={() => setPanel(null)}
          watch={(id) => {
            soundEngine.playSelectTick();
            onStartGame('watch', { focusBird: id });
          }}
        />
      )}
      {panel && panel !== 'birds' && (
        <div role="dialog" className="modal-backdrop" aria-modal="true">
          <div className="modal-card home-panel">
            <div className="modal-header">
              <h2 className="modal-title">
                {detail
                  ? games.find((g) => g.id === detail)?.name
                  : panel === 'help'
                    ? '玩法指南'
                    : '我的战绩'}
              </h2>
              <button
                className="btn-chip"
                data-dismiss
                onClick={() => (detail ? setDetail(null) : setPanel(null))}
              >
                {detail ? '返回指南' : '完成'}
              </button>
            </div>
            <div className="modal-body" key={detail ?? panel}>
              {detail ? (
                <div className="game-rules">
                  <aside>
                    <img src={'./art/' + detail + '.webp'} alt="" />
                    <button className="btn btn-gold" onClick={() => start(detail)}>
                      <Play />
                      开始游戏
                    </button>
                  </aside>
                  <section>
                    <h3>{guide[detail].goal}</h3>
                    <ol>
                      {guide[detail].rules.map((rule) => (
                        <li key={rule}>{rule}</li>
                      ))}
                    </ol>
                  </section>
                </div>
              ) : panel === 'help' ? (
                <>
                  <div className="guide-list">
                    {games.map((g) => (
                      <button key={g.id} onClick={() => openHelp(g.id)}>
                        <img src={'./art/' + g.id + '.webp'} alt="" />
                        <span>
                          <b>{g.name}</b>
                          <small>{g.hint}</small>
                        </span>
                        {g.rules ? <BookOpen size={16} /> : <ChevronRight size={16} />}
                      </button>
                    ))}
                  </div>
                  <div className="config-row">
                    <button className="btn btn-gold" onClick={() => start('mahjong', true)}>
                      麻将入门教学
                    </button>
                    {!isNativeMobile() && (
                      <button
                        className="btn-chip"
                        onClick={() => {
                          setPanel(null);
                          onOpenAppleInstall();
                        }}
                      >
                        在 iPhone 或 Mac 安装
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="home-records">
                    <img src="./art/trophy.webp" alt="" />
                    <div>
                      总局数<strong>{stats.gamesPlayed}</strong>
                    </div>
                    <div>
                      胜局<strong>{stats.gamesWon}</strong>
                    </div>
                    <div>
                      胜率<strong>{winRate}</strong>
                    </div>
                    <div>
                      综合连胜<strong>{stats.currentStreak}</strong>
                    </div>
                    <div>
                      综合最高<strong>{stats.maxStreak}</strong>
                    </div>
                  </div>
                  <div className="record-tabs" role="group" aria-label="战绩分类">
                    <button aria-pressed={!recent} onClick={() => setRecent(false)}>
                      <Flame />
                      单项连胜
                    </button>
                    <button aria-pressed={recent} onClick={() => setRecent(true)}>
                      <History />
                      最近对局
                    </button>
                  </div>
                  {!recent ? (
                    <section className="streak-book" aria-label="每款游戏的连胜纪录">
                      <p>每款游戏单独计数。和棋、流局和中途退出都保留连胜。</p>
                      <div className="streak-grid">
                        {games.map(({ id, name }) => {
                          const record = stats.arcadeStats?.[id];
                          const current = record?.currentStreak ?? 0;
                          return (
                            <div className="streak-row" data-game={id} data-active={current > 0} key={id}>
                              <img src={'./art/' + id + '.webp'} alt="" />
                              <b>{name}</b>
                              <span>
                                <Flame aria-hidden />
                                {current} 连胜
                              </span>
                              <small>最高 {record?.maxStreak ?? 0}</small>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  ) : stats.history.length > 0 ? (
                    <div className="recent-list">
                      {stats.history.map((h, i) => (
                        <div key={i}>
                          <img
                            src={
                              './art/' + (games.some((g) => g.id === h.game) ? h.game : 'mascot') + '.webp'
                            }
                            alt=""
                          />
                          <b>{games.find((g) => g.id === h.game)?.name ?? '往期游戏'}</b>
                          <small className="match-outcome" data-win={h.won}>
                            {h.draw ? (h.game === 'mahjong' ? '流局' : '和棋') : h.won ? '胜' : '负'}
                          </small>
                          {h.game === 'redfive'
                            ? h.awayPoints != null && (
                                <small className="history-score">闲家 {h.awayPoints} 分</small>
                              )
                            : h.score != null && (
                                <small className="history-score">{h.score.toLocaleString()} 分</small>
                              )}
                          <span>{new Date(h.timestamp).toLocaleDateString('zh-CN')}</span>
                          <strong className={h.netDelta < 0 ? 'delta-neg' : 'delta-pos'}>
                            {h.netDelta > 0 ? '+' : ''}
                            {h.netDelta} 积分
                          </strong>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p>完成一局游戏后，就能在这里查看积分变化。</p>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
