import { SuitMark, SuitText } from '../../ui/SuitMark';
import { GameStreak } from '../../ui/GameStreak';
import { BookOpen, ChevronRight, History, Leaf, RotateCcw, Trophy, X } from 'lucide-react';
import { speciesNames } from '../birds/species';
import { BirdIcon } from '../birds/BirdIcon';
import { guide } from '../../ui/gameGuide';
import {
  attackingBand, defendingBand, face, highPlay, levelName, nameOf, order, promote, seats, shape,
  suit, sum, takeoverScore, terms,
} from './rules';
import { bidName, dealt, holder, capturedSide, catches, catchLevel, catchSummary, scores, side, sideName, team, values, type Table } from './game';
import { Spread } from './Hand';

export function Desk({ t }: { t: Table }) {
  const bid = t.phase === 'deal' || t.phase === 'bid' || t.phase === 'redeal';
  const play = t.phase === 'play' || t.phase === 'review';
  const winning = bid ? t.bids.at(-1) : t.phase === 'review' ? { seat: t.turn } : highPlay(t.trick, t);
  const own = scores(t).own;
  const losses=catches(t);
  return (
    <div className="rf-desk">
      {values.map((i) => {
        const p = bid ? [...t.bids].reverse().find((x) => x.seat === i) : t.trick.find((x) => x.seat === i);
        const now = i === t.turn && t.phase !== 'review' && !['redeal', 'end'].includes(t.phase);
        const success = winning?.seat === i;
        const id = t.crew[i];
        return (
          <div key={i} className={'rf-seat rf-p' + i + (now ? ' now' : '') + (success ? ' winning' : '')}>
            <div className="rf-person" data-side={side(i)} data-dealer={i === t.dealer}>
              <span className="rf-portrait">
                <BirdIcon id={id} />
              </span>
              <div>
                <strong>
                  {i === 0 ? '我' : i === 2 ? '对家' : speciesNames[id]}
                  <small className={losses[side(i)]?'rf-down':''}>{losses[side(i)]?catchLevel(t,side(i),losses[side(i)]):levelName(t.levels[side(i)])+' 级'}</small>
                </strong>
                <span>
                  <em className={holder(t, i) ? 'rf-home' : ''}>{team(t, i)}</em>
                  {t.hands[i].length}张{play && <span> · {own[i]}分</span>}
                </span>
              </div>
            </div>
            <div className="rf-place">
              {p?.cards.length ? (
                <>
                  <Spread lead={success} cards={order(p.cards, t)} />
                  {success && (
                    <small>
                      {bid ? (p.cards.length === 2 ? '定主' : '亮主') : t.phase === 'review' ? '收墩' : '大'}
                    </small>
                  )}
                </>
              ) : now && t.phase === 'bid' ? (
                <i className="rf-moving">{i === 0 ? '可' + bidName(t) : '考虑中'}</i>
              ) : bid ? (
                <i className="rf-backcard" aria-hidden="true">
                  <SuitMark symbol="♠" />
                </i>
              ) : now ? (
                <i className="rf-moving">{i === 0 ? '轮到你' : '思考中'}</i>
              ) : !play && i === t.dealer ? (
                <i>庄家</i>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export function Notice({ t }: { t: Table }) {
  const dealing = t.phase === 'deal' || t.phase === 'bid';
  const entry = t.phase === 'review' ? t.history.at(-1) : undefined;
  const caught = entry ? capturedSide(t,entry) : null;
  const active = t.phase === 'bid' && t.turn === 0;
  const total = t.trick.reduce((s, p) => s + sum(p.cards), 0);
  const text = active
    ? bidName(t) === '反主'
      ? t.round === 1
        ? '反主可改由你坐庄'
        : '只换主色，庄家不变'
      : bidName(t) === '加固'
        ? '亮出同花一对，锁定主色'
        : t.round === 1
          ? '首局 · 先亮主的人坐庄'
          : '亮主只定花色，庄家不变'
    : t.notice;
  return (
    <div className={'rf-msg ' + (dealing ? 'dealing' : t.event)} aria-live={dealing ? 'off' : 'polite'}>
      {dealing && <span className="rf-dealt">发牌 {dealt(t)} / 100</span>}
      {entry ? (
        <span key={t.history.length} className={'rf-collected' + (entry.value ? ' scored' : '')}>
          {seats[entry.winner]}
          {entry.value ? '捡分' : '赢墩'}
          {entry.value > 0 && <b>+{entry.value}</b>}
          <i>{caught!==null ? '抓♥5 · '+sideName[caught]+' '+catchLevel(t,caught,catches(t)[caught]) : holder(t, entry.winner) ? '庄方' : '闲家'}</i>
        </span>
      ) : (
        <span>
          <SuitText text={text} />
        </span>
      )}
      {t.phase === 'play' && total > 0 && <b className="rf-pot">本墩 {total} 分</b>}
    </div>
  );
}
function WrittenCard({ id }: { id: number }) {
  return (
    <b className={suit(id) < 2 || face(id) === 53 ? 'scarlet' : ''}>
      <SuitText text={nameOf(id)} />
    </b>
  );
}
function bandHint(t: Table, isHome: boolean, homeTaken: number, away: number) {
  const rank = t.levels[isHome ? side(t.dealer) : 1 - side(t.dealer)];
  if (isHome && away >= takeoverScore) return '按目前分数换庄，原庄不升';
  if (!isHome && away < takeoverScore) return '还差 ' + (takeoverScore - away) + ' 分接庄';
  if (rank === 14) return isHome ? '打 A 守住只升到 2' : '接庄后须先打 A';
  if (rank === 13) return isHome ? '守住 K 即通关' : '接庄后须先打 K';
  const band = isHome ? defendingBand(homeTaken, away) : attackingBand(away);
  const step = promote(rank, band.award, isHome);
  const action = isHome ? '守庄' : '接庄';
  if (step.level === 13) return action + '可升至 K，须打过 K';
  const distance = band.next - (isHome ? homeTaken : away);
  const rate = step.gained ? '可升 ' + step.gained + ' 级' : '不升级';
  return action + rate + ' · 差 ' + distance + ' 分升 ' + (band.award + 1) + ' 级';
}
function Ledger({ t }: { t: Table }) {
  const { piles, homeTaken, away, adjustment } = scores(t);
  const r = t.result;
  const penalty = catchSummary(t);
  return (
    <>
      <div className="rf-piles">
        {piles.map((cards, i) => (
          <section key={i} data-away={t.dealer >= 0 && i !== side(t.dealer)}>
            <h4>
              <span>
                {sideName[i]} {t.dealer >= 0 && (side(t.dealer) === i ? '· 庄方' : '· 闲家')}
              </span>
              <b>{sum(cards)} 分</b>
            </h4>
            {!r && t.dealer >= 0 && !penalty && (
              <small className="rf-pace">{bandHint(t, i === side(t.dealer), homeTaken, away)}</small>
            )}
            <div>
              {cards.length ? (
                order(cards, t).map((id) => <WrittenCard key={id} id={id} />)
              ) : (
                <small>还没捡到分牌</small>
              )}
            </div>
          </section>
        ))}
      </div>
      {r ? (
        <p>
          闲家共 {r.score} 分。牌面 {r.taken} 分{adjustment !== 0 && '，甩牌调整 ' + adjustment + ' 分'}
          {r.factor ? '，底牌 ' + r.base + ' 分 × ' + r.factor + '。' : '，庄方守底。'}
        </p>
      ) : (
        <p>
          {t.dealer < 0
            ? '首局先亮主的人坐庄。'
            : penalty
              ? '抓红五 · ' + penalty + '。'
              : away < takeoverScore
                ? '闲家暂计 ' + away + ' 分，守庄按庄方捡分升级。'
                : '闲家暂计 ' + away + ' 分，正常换庄时庄方不升级。'}{' '}
          {adjustment !== 0 && '甩牌调整 ' + (adjustment > 0 ? '+' : '') + adjustment + ' 分。'}5 算 5 分，10
          和 K 各 10 分。
        </p>
      )}
      <div className="rf-bid-history">
        <h4>亮主记录</h4>
        {t.bids.map((b, i) => (
          <span key={i}>
            第 {b.at} 张 · {seats[b.seat]}
            {b.action}{' '}
            {b.cards.map((c) => (
              <WrittenCard key={c} id={c} />
            ))}
          </span>
        ))}
        {t.flipped !== null ? (
          <span>
            无人亮主，翻底 <WrittenCard id={t.flipped} />
          </span>
        ) : (
          !t.bids.length && <span>未亮主</span>
        )}
      </div>
      {!t.history.length && <p>每墩打完后，可在这里查看四家的出牌和捡分。</p>}
      {t.history
        .slice()
        .reverse()
        .map((entry, index) => (
          <article className="rf-entry" key={index}>
            <h4>
              第 {t.history.length - index} 墩　{terms[shape(entry.plays[0].cards, t).form]}
              <strong>
                {seats[entry.winner]}捡 {entry.value} 分
                {capturedSide(t, entry) !== null ? ' · 抓住' + sideName[1 - side(entry.winner)] + '♥5' : ''}
              </strong>
            </h4>
            <div>
              {entry.plays.map((p, j) => (
                <span key={p.seat} className={p.seat === entry.winner ? 'best' : ''}>
                  <em>
                    {seats[p.seat]}
                    {j === 0 ? ' · 先出' : ''}
                  </em>
                  {order(p.cards, t).map((id) => (
                    <WrittenCard key={id} id={id} />
                  ))}
                </span>
              ))}
            </div>
          </article>
        ))}
    </>
  );
}
export type Panel = 'ledger' | 'guide' | 'throw' | 'restart';
export function Overlay({
  panel,
  t,
  selection,
  dismiss,
  accept,
}: {
  panel: Panel;
  t: Table;
  selection: number[];
  dismiss: () => void;
  accept: () => void;
}) {
  const text = { ledger: '计分与回看', guide: '四人红五玩法', throw: '确认甩牌', restart: '重开整场？' }[
    panel
  ];
  const long = panel === 'ledger' || panel === 'guide';
  return (
    <div className="rf-cover" onClick={dismiss}>
      <section
        className={'rf-sheet' + (long ? ' wide' : '')}
        role="dialog"
        aria-modal="true"
        aria-label={text}
        onClick={(e) => e.stopPropagation()}
      >
        <header>
          {panel === 'guide' ? <BookOpen /> : panel === 'ledger' ? <History /> : <Leaf />}
          <h3>{text}</h3>
          <button data-dismiss onClick={dismiss} aria-label="关闭">
            <X />
          </button>
        </header>
        <div className="rf-scroll">
          {panel === 'guide' && (
            <>
              <h4>{guide.redfive.goal}</h4>
              {guide.redfive.rules.map((s, i) => (
                <p key={s}>
                  <b>
                    {
                      [
                        '分队',
                        '亮主',
                        '扣底',
                        '大小',
                        '跟牌',
                        '毙牌',
                        '捡分',
                        '抠底',
                        '抓红五',
                        '换庄',
                        '守庄',
                        '升级',
                      ][i]
                    }
                    　
                  </b>
                  {s}
                </p>
              ))}
            </>
          )}
          {panel === 'ledger' && <Ledger t={t} />}
          {panel === 'throw' && (
            <p>
              一次甩 {selection.length} 张。若有人能压住其中的单张、对子或连对，需重新出牌。庄方甩错给闲家加
              10 分，闲家甩错减 10 分。
            </p>
          )}
          {panel === 'restart' && <p>这会重新洗牌，两队都从 A 开始。若想保留当前进度，直接返回大厅即可。</p>}
        </div>
        {!long && (
          <footer>
            <button onClick={dismiss}>取消</button>
            <button className="rf-main" onClick={accept}>
              {panel === 'restart' ? '重新开始' : '确认甩牌'}
            </button>
          </footer>
        )}
      </section>
    </div>
  );
}
function ResultExplanation({ t }: { t: Table }) {
  const r = t.result!;
  const s = r.winnerSide;
  const current = t.levels[s];
  const keep = r.nextDealer === t.dealer;
  if (r.scoring === 'previous') {
    return (
      <span>
        保留旧版结算 ·{' '}
        {r.complete
          ? sideName[s] + '打过 K'
          : r.gained
            ? sideName[s] + '升 ' + r.gained + ' 级'
            : '无队伍升级'}
      </span>
    );
  }
  if (r.complete) return <span>{sideName[s]}坐庄打过 K，赢得整场</span>;
  if (r.captures.some(Boolean)) {
    return (
      <span>
        {catchSummary(t, r.captures)}
        {r.gained > 0 && ' · ' + sideName[s] + '升 ' + r.gained + ' 级'}
      </span>
    );
  }
  if (current === 14 || current === 13) {
    return <span>{keep ? '守住 A，只升到 2' : '闲家接庄，须坐庄打过 ' + levelName(current)}</span>;
  }
  if (!keep && !r.award) return <span>闲家接庄，满 120 分才升级</span>;
  if (keep && r.homeTaken < takeoverScore) return <span>双方均不足 80 分，庄方保底升 1 级</span>;
  const reason = keep ? '庄方捡 ' + r.homeTaken : '闲家共 ' + r.score;
  return (
    <span>
      {reason} 分，{r.gained < r.award ? '升到 K 后须坐庄打过 K' : '升 ' + r.gained + ' 级'}
    </span>
  );
}
export function Final({
  t,
  next,
  back,
  open,
  multiplier,
}: {
  t: Table;
  next: () => void;
  back: () => void;
  open: () => void;
  multiplier: number;
}) {
  const r = t.result!;
  const last = t.history.at(-1)!;
  const { piles } = scores(t);
  const { complete, nextDealer, winnerSide } = r;
  const f = terms[shape(last.plays[0].cards, t).form];
  return (
    <div className="rf-cover done">
      <section className="rf-sheet rf-result" role="dialog" aria-modal="true" aria-label="本局结算">
        <header>
          <Trophy />
          <h3>
            {complete
              ? sideName[winnerSide] + '打过 K'
              : r.captures.every(Boolean)
                ? '互抓红五 · 顺时针换两席'
                : r.forcedSwitch
                  ? '抓住庄方红五 · 换庄'
                  : r.captures.some(Boolean)
                    ? '抓住闲家红五 · 原庄继续'
                    : r.score >= takeoverScore
                      ? '闲家上台 · 顺时针换庄'
                      : '庄方守住 · 原庄继续'}
          </h3>
          <strong>
            {t.notice} · +{r.coins * multiplier} 积分
          </strong>
        </header>
        <div className="rf-scroll">
          <div className="rf-total">
            <div className="rf-bank-score">
              庄方捡 <strong>{r.homeTaken}</strong> 分
            </div>
            <div className="rf-away-score">
              闲家 <strong>{r.score}</strong> 分<span> / {takeoverScore}</span>
            </div>
            <GameStreak />
          </div>
          {(r.adjustment !== 0 || r.bonus !== 0) && (
            <div className="rf-formula">
              闲家牌分 {r.taken}
              {r.adjustment !== 0 &&
                (r.adjustment > 0 ? ' ＋ ' : ' − ') + Math.abs(r.adjustment) + ' 甩牌调整'}
              {r.bonus > 0 && ' ＋ ' + r.base + ' 底分 × ' + r.factor}
              {' ＝ ' + r.score + ' 分'}
            </div>
          )}
          <div className="rf-results">
            {piles.map((pile, i) => (
              <div key={i} className={winnerSide === i ? 'up' : ''}>
                <span className="rf-twins">
                  <BirdIcon id={t.crew[i]} />
                  <BirdIcon id={t.crew[i + 2]} />
                </span>
                <span>
                  {sideName[i]} · {holder(t, i) ? '庄方' : '闲家'}
                </span>
                <span>捡 {sum(pile)} 分</span>
                <b className={r.captures[i] ? 'rf-down' : ''}>
                  {r.captures[i] > 0 && '丢' + r.captures[i] + '张♥5 · '}
                  {levelName(t.levels[i])} →{' '}
                  {complete && winnerSide === i ? '过 K' : levelName(r.promoted[i])}
                </b>
              </div>
            ))}
          </div>
          <div className="rf-next">
            <ResultExplanation t={t} />
            {!complete && (
              <b>
                下局{seats[nextDealer]}坐庄 · 打 {levelName(r.promoted[winnerSide])}
              </b>
            )}
          </div>
          <p className="rf-bottom">
            {seats[last.winner]}
            {r.factor ? ' · ' + f + '抠底 ×' + r.factor : '守底 · 底牌 ' + r.base + ' 分'}
            {order(t.buried, t).map((c) => (
              <WrittenCard key={c} id={c} />
            ))}
          </p>
        </div>
        <footer>
          <button onClick={back}>返回大厅</button>
          <button onClick={open}>
            <History /> 回看
          </button>
          <button className="rf-main" onClick={next}>
            {complete ? (
              <>
                <RotateCcw />
                新一场
              </>
            ) : (
              <>
                下一局 <ChevronRight />
              </>
            )}
          </button>
        </footer>
      </section>
    </div>
  );
}
