import { primeNote } from '../games/birds/Conservation';
import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react';
import {
  BookOpen,
  ChevronRight,
  Feather,
  Flame,
  History,
  Play,
  Settings,
  Signal,
  Trophy,
  Zap,
} from 'lucide-react';
import { getLevelSpec } from '../games/xiangqi/engine/levels';
import { isNativeMobile, triggerHapticPattern } from '../platform/nativeBridge';
import { soundEngine } from '../platform/soundEngine';
import { isAnyCheatActive, type AppSettings, type GameId, type PlayerStats } from '../platform/types';
import { Coins, Tool } from './Tools';
import { Award, CalendarDays, Brain, Eye, ArrowLeft } from 'lucide-react';
import type { Page } from './Club';
import { awardProgress, earn, storeAwards, type Awards } from './honors';
import { PhotoBackdrop, readWallpaper, setWallpaper } from '../games/watch/wallpaper';
import { BirdIcon } from '../games/birds/BirdIcon';
import { categories, games, type Category } from './games';
import type { Study } from '../games/practice/progress';
import type { Challenge } from '../platform/daily';

export type { Category } from './games';
import './lobby.css';
import './shelves.css';

import { guide, type RuleId } from './gameGuide';
import { readJournal } from '../games/birds/journal';

const Club = lazy(() => import('./Club').then(({ Club }) => ({ default: Club })));
const FieldGuide = lazy(() => import('../games/birds/FieldGuide').then(({ FieldGuide }) => ({ default: FieldGuide })));

export interface LobbyScreenProps {
  onPractice: (game: Study) => void;
  settings: AppSettings;
  stats: PlayerStats;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onStartGame: (
    game: GameId,
    opts?: { daily?: import('../platform/daily').Challenge; mjTutorial?: boolean; focusBird?: number },
  ) => void;
  onOpenRules: (game: RuleId) => void;
  onOpenSettings: () => void;
  onOpenTrainer: () => void;
  onOpenAppleInstall: () => void;
  category: Category;
  setCategory: (id: Category) => void;
}

export function LobbyScreen({
  settings,
  onPractice,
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
  const [club, visit] = useState<Page | null>(null);
  const [photo, backdrop] = useState(readWallpaper);
  const [medals] = useState(() => earn(stats));
  const [awards, update] = useState(() => awardProgress(medals));
  const crest = medals.find((m) => m.id === awards.crest);
  const [full, look] = useState(false);
  function change(next: Awards) {
    update(next);
    soundEngine.playCoin();
  }
  useEffect(() => {
    storeAwards(awards);
  }, [awards]);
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
  const start = (id: GameId, tutorial = false, daily?: Challenge) => {
    soundEngine.resumeIfNeeded();
    soundEngine.playCardSnap();
    triggerHapticPattern('tap', settings.hapticsEnabled, settings.powerMode);
    onStartGame(id, { mjTutorial: tutorial, daily });
  };

  const card = (g: (typeof games)[number], i: number) => (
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
        <button className="cover-help" aria-label={g.name + '规则'} onClick={() => onOpenRules(g.rules!)}>
          规则
        </button>
      )}
      {cat !== 'all' && g.id === 'mahjong' && (
        <button className="cover-help tutorial" onClick={() => start('mahjong', true)}>
          教学
        </button>
      )}
    </div>
  );
  const avatar = crest ? (
    <span className="crest" title={crest.name}>
      <BirdIcon id={crest.bird} photoBadge={false} />
    </span>
  ) : (
    <img src="./art/mascot.webp" alt="" />
  );
  return (
    <div
      className="home safe-area"
      data-frame={awards.frame}
      data-gold={awards.gold}
      data-photo={!!photo}
      data-category={cat}
    >
      {photo && (
        <div className="home-wallpaper">
          <PhotoBackdrop photo={photo} />
        </div>
      )}
      {photo && full && (
        <div className="modal-backdrop" role="dialog" aria-modal>
          <button className="home-view" data-dismiss onClick={() => look(false)}>
            <PhotoBackdrop photo={photo} />
            <span>
              <ArrowLeft /> 返回大厅
            </span>
          </button>
        </div>
      )}
      <header className="home-header" data-wide-balance={stats.balance >= 100000 || stats.balance <= -10000}>
        <h1>
          {photo ? (
            <button className="home-show-photo" aria-label="查看大厅写真" onClick={() => look(true)}>
              {avatar}
              <Eye />
            </button>
          ) : (
            avatar
          )}
          <span>
            羽趣<em>乐园</em>
          </span>
        </h1>
        <div className="home-quick">
          <button onClick={() => visit('frequent')}>
            <History />
            常玩
          </button>
          <button onClick={() => visit('daily')}>
            <CalendarDays />
            每日
          </button>
          <button onClick={() => visit('practice')}>
            <Brain />
            残局
          </button>
          <button onClick={() => visit('awards')}>
            <Award />
            勋章<b>{awards.unlocked.length}</b>
          </button>
        </div>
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
      {cat !== 'all' && (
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
      )}
      <main
        className={cat === 'all' ? 'home-groups' : 'shelf curated'}
        key={cat}
        data-group={cat}
        aria-label={categories.find((c) => c[0] === cat)?.[1]}
        style={{ '--columns': cat === 'all' ? 7 : visible.length === 4 ? 2 : 3 } as CSSProperties}
      >
        {cat === 'all'
          ? categories.slice(1).map(([id, label, Icon], i) => (
              <section key={id} className="home-group" aria-label={label} data-cluster={id}>
                <button
                  className="home-section"
                  aria-label={'查看' + label}
                  onClick={() => {
                    setCat(id);
                    soundEngine.playSelectTick();
                  }}
                >
                  <Icon />
                  {label}
                  <span />
                  <ChevronRight />
                </button>
                <div>{games.filter((g) => g.group === id).map((g, k) => card(g, i * 4 + k))}</div>
              </section>
            ))
          : visible.map(card)}
      </main>
      {club && (
        <Suspense fallback={<div className="modal-backdrop" role="status">正在打开…</div>}>
          <Club
          page={club}
          go={visit}
          close={() => visit(null)}
          awards={awards}
          change={change}
          medals={medals}
          stats={stats}
          photo={!!photo}
          reset={() => {
            if (setWallpaper(null)) backdrop(null);
          }}
          study={onPractice}
          start={(id, daily) => start(id, false, daily)}
          />
        </Suspense>
      )}
      {panel === 'birds' && (
        <Suspense fallback={<div className="modal-backdrop" role="status">正在打开图鉴…</div>}>
        <FieldGuide
          log={journal}
          close={() => setPanel(null)}
          watch={(id) => {
            soundEngine.playSelectTick();
            onStartGame('watch', { focusBird: id });
          }}
        />
        </Suspense>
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
