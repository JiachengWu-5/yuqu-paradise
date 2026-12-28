import { useState } from 'react';
import {
  Swords,
  Tent,
  Trees,
  Castle,
  Bird,
  Store,
  ShieldAlert,
  Sparkles,
  Check,
  Leaf,
  ArrowRight,
  BookOpen,
  LockKeyhole,
} from 'lucide-react';
import { region, chapter, rivalHealth, type Run, type Action } from './engine';
import { rivals, cardInfo, speciesOf } from './cards';
import { speciesNames } from '../birds/species';
import { BirdIcon } from '../birds/BirdIcon';
import { Market } from './Market';
import {
  legends,
  clues,
  readBook,
  network,
  edges,
  nodeNames,
  stories,
  eventOptions,
  reachable,
  exam,
} from './trail';

type Props = { run: Run; move: (a: Action) => void };
const symbols = {
  patrol: Swords,
  elite: ShieldAlert,
  boss: Castle,
  camp: Tent,
  grove: Bird,
  market: Store,
  event: Trees,
};
const rewards = {
  patrol: '鸟牌整备 · 30 金',
  elite: '强化鸟牌 · 伙伴遗物 · 55 金',
  boss: '全队遗物 · 恢复 9 体力 · 65 金',
  camp: '休息、强化、放归或打探头目',
  market: '购买鸟牌与遗物，治疗或精简牌组',
  grove: '解锁鸟类专长或升至更高等级',
  event: '踏入迷雾，在林间做出一次选择',
};
export function Curios() {
  const found = readBook(),
    shiny = [...new Set(found.filter((n) => n >= 100))];
  return (
    <div className="rv-book">
      <h3>远征奇闻录　{legends.filter((_, i) => found.includes(i)).length} / 22</h3>
      <p>闪光印章　{shiny.map((i) => speciesNames[i - 100]).join(' · ') || '探索战后招募，寻找闪光伙伴'}</p>
      <div>
        {legends.map((s, i) => (
          <section key={i} data-found={found.includes(i)}>
            <b>
              {found.includes(i) ? <Sparkles /> : <LockKeyhole />}{' '}
              {found.includes(i) ? s : '奇闻 ' + String(i + 1).padStart(2, '0')}
            </b>
            <small>{clues[i]}</small>
          </section>
        ))}
      </div>
    </div>
  );
}
export function Story({ run, move }: Props) {
  const id = run.route!.event,
    [name, text, ...options] = stories[id];
  const [selected, set] = useState(-1),
    [targets, mark] = useState<number[]>([]);
  const chosen = selected >= 0 ? eventOptions(run, selected) : null;
  const count = chosen?.k === 120 ? 2 : 1;
  const choose = (i: number) => {
    set(i);
    mark([]);
  };
  const safe = chosen?.k !== 120 || run.pack.some((p, j) => !targets.includes(j) && cardInfo(p).effect.hit);
  const submit = () => move({ type: 'story', i: selected, targets });
  return (
    <section className="rv-story">
      <aside>
        <BirdIcon
          id={[6, 4, 14, 57, 2, 5, 4, 19, 8, 31, 54, 14, 9, 12, 63, 7, 57, 0, 35, 5, 62, 2, 16, 63, 6][id]}
        />
        <small>
          {id === 24 ? '出发礼' : id === 23 ? '精英挑战' : '未知林径'}　/　{region(run).name}
        </small>
        <h2>{name}</h2>
        <p>{text}</p>
        {chosen && <b>{options[selected]}</b>}
      </aside>
      <div>
        {chosen?.list.length ? (
          <>
            <h3>
              选择 {count} 张牌{' '}
              <button className="btn-chip" onClick={() => choose(-1)}>
                重选
              </button>
            </h3>
            <section>
              {chosen.list.map(({ card, j }) => (
                <button
                  key={j}
                  aria-pressed={targets.includes(j)}
                  onClick={() =>
                    mark(targets.includes(j) ? targets.filter((n) => n !== j) : [...targets, j].slice(-count))
                  }
                >
                  <BirdIcon id={speciesOf(card.bird)} />
                  <span>
                    {cardInfo(card).name} · {cardInfo(card).cost} 费<small>{cardInfo(card).desc}</small>
                  </span>
                </button>
              ))}
            </section>
          </>
        ) : (
          <section>
            {options.map((s, i) => (
              <button
                disabled={eventOptions(run, i).disabled}
                aria-pressed={selected === i}
                key={i}
                onClick={() => choose(i)}
              >
                <span>{s}</span>
                {selected === i && <Check />}
              </button>
            ))}
          </section>
        )}
        <button
          className="btn btn-gold"
          disabled={!safe || !chosen || (!!chosen.list.length && targets.length !== count)}
          onClick={submit}
        >
          {safe ? '确认选择' : '需保留一张攻击牌'} <ArrowRight />
        </button>
      </div>
    </section>
  );
}
const COL_Y: readonly (readonly number[])[] = [
  [24, 52, 78],
  [22, 50, 78],
  [16, 39, 62, 85],
  [33, 67],
  [50],
];
const point = (row: number, i: number) => [11 + row * 19.5, COL_Y[row][i] ?? 50];
function canReachNode(fromRow: number, fromIdx: number, targetRow: number, targetIdx: number): boolean {
  if (fromRow === targetRow) return fromIdx === targetIdx;
  if (fromRow > targetRow) return false;
  return edges[fromRow][fromIdx].some((next) => canReachNode(fromRow + 1, next, targetRow, targetIdx));
}
export function RouteView({ run, move, shop }: Props & { shop: () => void }) {
  const t = run.route!,
    row = t.step % 5;
  const [index, set] = useState(() => network[row].findIndex((_, i) => reachable(t, i)));
  if (t.market)
    return (
      <div className="rv-market">
        <header>
          <b>林间集市 · {run.gold} 金</b>
          <button className="btn btn-gold" onClick={() => move({ type: 'leave' })}>
            离开集市 <ArrowRight />
          </button>
        </header>
        <Market run={run} move={move} />
      </div>
    );
  const area = region(run),
    boss = area.boss,
    kind = network[row][index],
    choice = run.choices[index];
  const battle = ['patrol', 'elite', 'boss'].includes(kind),
    revenge = battle && run.wins === 6 && run.difficulty === 'hard';
  const Icon = symbols[kind];
  const chap = chapter(run);
  return (
    <section className="rv-journey">
      <div className="rv-map">
        <header>
          <span>
            第 {chap + 1} 章　/　{area.name}
          </span>
          <div className="rv-steps" aria-label="章节进度">
            {[0, 1, 2, 3, 4].map((stepIdx) => (
              <i
                key={stepIdx}
                data-state={stepIdx < row ? 'done' : stepIdx === row ? 'now' : 'next'}
              >
                {stepIdx === 4 ? '王' : stepIdx + 1}
              </i>
            ))}
          </div>
          <b>第 {row + 1}/5 站</b>
          {run.difficulty === 'easy' && (
            <button className="btn-chip" onClick={shop}>
              <Store /> 随身集市
            </button>
          )}
        </header>
        <div className="rv-net">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {edges.map((links, a) =>
              links.map((line, i) =>
                line.map((j) => {
                  const [x, y] = point(a, i),
                    [u, v] = point(a + 1, j);
                  const mx = (x + u) / 2;
                  const visited = t.track[a + chap * 5] === i && t.track[a + chap * 5 + 1] === j;
                  const selectedIn = a === row - 1 && t.track[t.step - 1] === i && index === j;
                  const futureOut = a >= row && canReachNode(row, index, a, i);
                  const cls =
                    visited || selectedIn
                      ? 'passed'
                      : futureOut
                        ? 'future'
                        : a < row || !canReachNode(row, index, a, i)
                          ? 'dim'
                          : '';
                  return (
                    <path
                      key={[a, i, j].join()}
                      className={cls}
                      d={['M', x, y, 'C', mx, y, mx, v, u, v].join(' ')}
                    />
                  );
                }),
              ),
            )}
          </svg>
          {network.map((nodes, a) =>
            nodes.map((type, i) => {
              const [x, y] = point(a, i),
                visited = t.track[a + chap * 5] === i,
                live = a === row && reachable(t, i),
                downstream = a > row && canReachNode(row, index, a, i),
                Mark = visited ? Check : symbols[type];
              return (
                <button
                  key={a + '-' + i}
                  style={{ left: x + '%', top: y + '%' }}
                  data-kind={type}
                  data-visited={visited}
                  data-past={a < row}
                  data-live={live}
                  data-dim={a !== row && !visited && !downstream}
                  aria-pressed={live && index === i}
                  disabled={!live}
                  onClick={() => set(i)}
                >
                  <span className="rv-disc">
                    <Mark />
                  </span>
                  <span className="rv-lbl">
                    {type === 'boss' ? rivals[boss].name : nodeNames[type].slice(-2)}
                  </span>
                </button>
              );
            }),
          )}
          {t.bush >= 0 && (
            <button className="rv-leaf" aria-label="摇晃的灌木" onClick={() => move({ type: 'bush' })}>
              <Leaf />
            </button>
          )}
        </div>
        <footer>
          <b>本章头目 · {rivals[boss].name}</b>
          <span>{exam(run, boss)}</span>
        </footer>
      </div>
      <aside className="rv-detail">
        <div>
          <small>
            <Icon /> {revenge ? '复仇伏击' : nodeNames[kind]}
          </small>
          {battle && (
            <div className="rv-preview-foe">
              <i
                aria-hidden
                style={{
                  backgroundImage:
                    'url("./art/' + (rivals[choice.id].art < 6 ? 'wardens' : 'rivals') + '.webp")',
                  backgroundPosition:
                    (rivals[choice.id].art % 3) * 50 +
                    '% ' +
                    (Math.floor(rivals[choice.id].art / 3) % 2) * 100 +
                    '%',
                }}
              />
              <div>
                <h2>{rivals[choice.id].name}</h2>
                <em>♥ {rivalHealth(revenge ? { ...run, route: { ...t, revenge: true } } : run, choice)}</em>
              </div>
            </div>
          )}
          {!battle && <h2>{nodeNames[kind]}</h2>}
          <p>{battle ? exam(run, choice.id) : rewards[kind]}</p>
          <b>
            {revenge
              ? '双份整备与伙伴遗物'
              : row === 4 && chap === 2
                ? '最后一战 · 守住栖息地'
                : battle
                  ? rewards[kind]
                  : kind === 'grove'
                    ? '三选一 · 最高 3 级'
                    : kind === 'market'
                      ? '可花 15 金换货一次'
                      : '本层选择后无法折返'}
          </b>
        </div>
        <footer>
          <small>{run.note}</small>
          <button className="btn btn-gold" onClick={() => move({ type: 'enter', i: index })}>
            {battle ? '开始拦截' : '前往' + nodeNames[kind]} <ArrowRight />
          </button>
        </footer>
      </aside>
    </section>
  );
}
export function AtlasButton({ show }: { show: () => void }) {
  return (
    <button className="btn-chip rg-book" onClick={show}>
      <BookOpen />
      奇闻录
    </button>
  );
}
