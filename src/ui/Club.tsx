import { useEffect, useState } from 'react';
import { Award, Check, CalendarDays, History, Brain, ChevronRight, X, Lock, Palette } from 'lucide-react';
import { readRecent } from '../platform/recent';
import { dailyGames, dailyScore, dayString, readDaily, type Challenge } from '../platform/daily';
import { readStudy, studyIds, totals, type Study } from '../games/practice/progress';
import { games, titleOf } from './games';
import type { PlayerStats, GameId } from '../platform/types';
import { frameOptions, type Awards, type Medal } from './honors';
import { BirdIcon } from '../games/birds/BirdIcon';
import { soundEngine } from '../platform/soundEngine';
import './club.css';

const pages = [
  ['daily', '每日挑战', CalendarDays],
  ['practice', '残局练习', Brain],
  ['awards', '勋章墙', Award],
  ['frequent', '常玩', History],
] as const;
export type Page = (typeof pages)[number][0];
export type HubProps = {
  page: Page;
  go: (page: Page) => void;
  close: () => void;
  medals: Medal[];
  awards: Awards;
  change: (award: Awards) => void;
  stats: PlayerStats;
  start: (id: GameId, daily?: Challenge) => void;
  study: (game: Study) => void;
  photo: boolean;
  reset: () => void;
};
const goals = ['单色 · 集齐八组', '双难度 · 放飞全部', '标准 · 210 秒配对', '同序列 · 合成夜鹭'];
export function Club(props: HubProps) {
  const { page, go, close, awards, medals, stats, start, change, study } = props;
  const [day, today] = useState(dayString);
  const [hard, set] = useState(false);
  const [tab, filter] = useState(-1);
  const [style, dress] = useState(false);
  const [chosen, choose] = useState(awards.crest);
  const active = medals.find((m) => m.id === chosen);
  const count = awards.unlocked.length;
  const scores = readDaily()[day];
  const workbook = readStudy();
  useEffect(() => {
    const timer = window.setInterval(() => today(dayString()), 10000);
    return () => clearInterval(timer);
  }, []);
  const popular = games
    .slice()
    .filter((g) => stats.arcadeStats?.[g.id]?.played)
    .sort((a, b) => (stats.arcadeStats?.[b.id]?.played ?? 0) - (stats.arcadeStats?.[a.id]?.played ?? 0));
  const recent = [...new Set([...readRecent(), ...stats.history.map((h) => h.game)])].filter((k) =>
    games.some((g) => g.id === k),
  );
  const cards = (list: GameId[]) =>
    list.slice(0, 6).map((id) => (
      <button className="club-game" key={id} onClick={() => start(id)}>
        <img src={'./art/' + id + '.webp'} alt="" />
        <b>{titleOf(id)}</b>
        <small>已玩 {stats.arcadeStats?.[id]?.played ?? 0} 局</small>
      </button>
    ));
  return (
    <div className="modal-backdrop" role="dialog" aria-modal aria-label="护鸟手册">
      <section className="home-club">
        <header>
          {pages.map(([id, n, Icon]) => (
            <button
              key={id}
              aria-pressed={id === page}
              onClick={() => {
                go(id);
                soundEngine.playSelectTick();
              }}
            >
              <Icon />
              {n}
            </button>
          ))}
          <button data-dismiss onClick={close} aria-label="关闭">
            <X />
          </button>
        </header>
        {page === 'daily' ? (
          <div className="club-scroll">
            <div className="club-line">
              <strong>
                {day}　{dailyGames.filter((id) => scores?.[id]?.won).length}/4
              </strong>
              <small>按本机日期更新 · 今天重试时开局相同</small>
            </div>
            <div className="club-daily">
              {dailyGames.map((id, i) => {
                const result = dailyScore(scores?.[id], hard);
                return (
                  <article key={id}>
                    <img src={'./art/' + id + '.webp'} alt="" />
                    <h3>{titleOf(id)}</h3>
                    <p>{goals[i]}</p>
                    {id === 'trio' ? (
                      <nav>
                        <button aria-pressed={!hard} onClick={() => set(false)}>
                          轻松
                        </button>
                        <button aria-pressed={hard} onClick={() => set(true)}>
                          极限
                        </button>
                      </nav>
                    ) : (
                      <span />
                    )}
                    <small>
                      {result?.won && <Check />}
                      {result ? '今日最高 ' + result.best : '今日未完成'}
                    </small>
                    <button
                      className="club-gold"
                      onClick={() => start(id, { day, hard: id === 'trio' && hard })}
                    >
                      {result?.won ? '再次挑战' : '挑战'}
                      <ChevronRight />
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        ) : page === 'frequent' ? (
          <div className="club-scroll">
            <div className="club-line">
              <strong>最近打开</strong>
              <small>点封面进入游戏，支持续局的游戏保留进度</small>
            </div>
            {recent.length ? (
              <div className="club-games">{cards(recent)}</div>
            ) : (
              <p>打开过的游戏会出现在这里。</p>
            )}
            <div className="club-line">
              <strong>{popular.length ? '玩得最多' : '先来试试'}</strong>
            </div>
            <div className="club-games">
              {cards(
                (popular.length
                  ? popular
                  : games.filter((g) =>
                      ['rookery', 'chess', 'survivor', 'squad', 'arkbirds', 'ranger'].includes(g.id),
                    )
                ).map((g) => g.id),
              )}
            </div>
          </div>
        ) : page === 'practice' ? (
          <div className="club-scroll">
            <div className="club-line">
              <strong>每日练手</strong>
              <small>共 65 题 · 随时重试，不影响连胜</small>
            </div>
            <div className="club-daily club-study">
              {studyIds.map((id, i) => (
                <article key={id}>
                  <img src={'./art/' + id + '.webp'} alt="" />
                  <h3>{titleOf(id)}</h3>
                  <p>{['限手必胜', '适情雅趣 · 古谱杀局', '听牌速练'][i]}</p>
                  <small>
                    已解 {workbook[id].filter(Boolean).length} / {totals[id]}
                  </small>
                  <button className="club-gold" onClick={() => study(id)}>
                    选关
                    <ChevronRight />
                  </button>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <>
            <div className="club-line medal-nav">
              <strong>{count}/36</strong>
              {['全部', '已获', '未获'].map((name, i) => (
                <button
                  key={name}
                  aria-pressed={!style && tab === i - 1}
                  onClick={() => {
                    filter(i - 1);
                    dress(false);
                    choose('');
                  }}
                >
                  {name}
                </button>
              ))}
              <button aria-pressed={style} onClick={() => dress(!style)}>
                <Palette />
                外观
              </button>
            </div>
            {style ? (
              <div className="club-scroll club-dress">
                <h3>大厅木框</h3>
                <div>
                  {frameOptions.map(([n, required], i) => (
                    <button
                      key={n}
                      aria-pressed={awards.frame === i}
                      data-frame={i}
                      disabled={count < required}
                      onClick={() => change({ ...awards, frame: i })}
                    >
                      <i />
                      {n}
                      {count < required && (
                        <small>
                          <Lock />
                          {required} 枚
                        </small>
                      )}
                    </button>
                  ))}
                </div>
                <h3>徽章与写真</h3>
                <div>
                  <button
                    disabled={count < 8}
                    onClick={() => change({ ...awards, gold: !awards.gold })}
                    aria-pressed={awards.gold}
                  >
                    图鉴金边 {count < 8 ? ' · 8 枚解锁' : awards.gold ? '已开' : '已关'}
                  </button>
                  <button disabled={!awards.crest} onClick={() => change({ ...awards, crest: '' })}>
                    摘下大厅徽章
                  </button>
                  <button disabled={!props.photo} onClick={props.reset}>
                    恢复初始背景
                  </button>
                </div>
                <p>
                  在勋章墙点选已获得的勋章即可佩戴。林间快门相册中的三星或 3
                  姿照片可设为大厅背景。外观不会影响对局。
                </p>
              </div>
            ) : (
              <>
                <div className="club-scroll medal-wall">
                  {medals
                    .filter((m) => tab === -1 || awards.unlocked.includes(m.id) === (tab === 0))
                    .map((m) => {
                      const has = awards.unlocked.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          data-earned={has}
                          aria-pressed={m.id === chosen}
                          onClick={() => {
                            choose(m.id);
                            soundEngine.playSelectTick();
                          }}
                        >
                          <BirdIcon id={m.bird} photoBadge={false} />
                          <span>
                            <b>{m.name}</b>
                            <small>
                              {has
                                ? m.id === awards.crest
                                  ? '已佩戴'
                                  : '已获得'
                                : m.count + ' / ' + m.target}
                            </small>
                          </span>
                        </button>
                      );
                    })}
                  {((!count && tab === 0) || (tab === 1 && count === 36)) && (
                    <p>{count ? '全部达成' : '还没有勋章'}</p>
                  )}
                </div>
                <footer>
                  {active ? (
                    <>
                      <strong>{active.name}</strong>
                      <span>{active.goal}</span>
                      <button
                        disabled={!awards.unlocked.includes(active.id)}
                        onClick={() =>
                          change({ ...awards, crest: active.id === awards.crest ? '' : active.id })
                        }
                      >
                        {active.id === awards.crest ? '摘下' : '佩戴'}
                      </button>
                    </>
                  ) : (
                    <span>点勋章查看解锁条件 · 外观可换徽章、木框与图鉴金边</span>
                  )}
                </footer>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
