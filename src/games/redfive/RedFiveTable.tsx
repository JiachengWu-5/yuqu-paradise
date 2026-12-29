import { SuitMark, SuitText } from '../../ui/SuitMark';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  FastForward,
  History,
  Lightbulb,
  Play,
  RotateCcw,
  Settings,
  Undo2,
} from 'lucide-react';
import { useBackground } from '../../ui/useBackground';
import { Back, Tool } from '../../ui/Tools';
import type { MiniGameProps } from '../../ui/MiniGame';
import { soundEngine } from '../../platform/soundEngine';
import { triggerHapticPattern } from '../../platform/nativeBridge';
import { observe } from '../birds/journal';
import { bidName, bidOptions, check, dealt, scores, type Table } from './game';
import { colors, levelName, nameOf, obligations, seats, shape, suits, sum, takeoverScore, terms, trump } from './rules';
import { advice } from './advice';
import { advance, read, save, start, type Session } from './session';
import { Hand } from './Hand';
import { Desk, Final, Notice, Overlay, type Panel } from './Panels';
import './redfive.css';

type Props = Pick<MiniGameProps, 'settings' | 'onExitToLobby' | 'onOpenSettings'> & {
  onGameReward: (won: boolean, progress: number, deltaCoins: number, awayPoints: number) => void;
  paused: boolean;
};
function guidance(t: Table, choice: number[], auto: boolean) {
  const first = t.trick[0],
    mine = t.hands[0];
  if (t.phase === 'end') return t.notice;
  if (t.phase === 'review') {
    const entry = t.history.at(-1)!;
    return '第 ' + t.history.length + ' 墩 · ' + seats[entry.winner] + (mine.length ? '下墩先出' : '赢尾墩');
  }
  if (t.phase === 'redeal') return '没有人亮 A · 双方仍从 A 开始';
  if (auto) return '自动出牌中 · 随时可以接手';
  if (t.phase === 'deal')
    return t.bids.at(-1)?.cards.length === 2
      ? '主色已锁定 · 发完由庄家拿底'
      : t.main < 0
        ? '发到 ' + levelName(t.level) + ' 可亮主，轮到你时会暂停'
        : '另一花色的一对 ' + levelName(t.level) + ' 可以反主';
  if (t.turn !== 0) {
    if (t.phase === 'bid') return seats[t.turn] + '考虑是否' + bidName(t);
    if (t.phase === 'bury') return seats[t.dealer] + '正在扣下 8 张底牌';
    return (
      '第 ' +
      (t.history.length + 1) +
      ' 墩 · ' +
      (first ? seats[first.seat] + '领出' + terms[shape(first.cards, t).form] : '等待领出')
    );
  }
  switch (t.phase) {
    case 'bid':
      return bidName(t) === '反主'
        ? '同花级牌一对 · 可反主'
        : bidName(t) === '加固'
          ? '补亮同一张级牌，锁定主色'
          : '点亮起的级牌选主花色';
    case 'bury':
      return '扣底 ' + choice.length + ' / 8 · ' + sum(choice) + ' 分 · 橙边是新牌';
    case 'play': {
      const info = choice.length ? check(t, choice) : '';
      if (!first)
        return (
          info ||
          (choice.length
            ? terms[shape(choice, t).form] + ' · 已选 ' + choice.length + ' 张'
            : '你先出 · 单张、对子、拖拉机或甩牌')
        );
      const req = obligations(mine, first.cards, t);
      const pattern = req.train > 1 ? req.train + ' 连对' : req.pairs ? '至少 ' + req.pairs + ' 对' : '';
      if (choice.length === req.total && info) return info;
      if (!req.count)
        return (
          '缺' +
          colors[req.k] +
          ' · ' +
          (req.k === trump ? '可以垫牌' : req.total === 2 && shape(first.cards,t).form === 'pair' ? '全主可毙 · 主对优先' : '全主可毙') +
          ' ' +
          choice.length +
          '/' +
          req.total
        );
      return (
        '跟' +
        colors[req.k] +
        ' ' +
        choice.length +
        '/' +
        req.total +
        ' 张' +
        (req.count < req.total ? ' · 跟尽再垫' : pattern ? ' · ' + pattern : '')
      );
    }
    default:
      return '';
  }
}
function savedStep(t: Table, selected: number[]) {
  const phase = {
    deal: '已发 ' + dealt(t) + ' 张',
    bid: '等待' + bidName(t),
    bury: '扣底',
    play: '第 ' + (t.history.length + 1) + ' 墩',
    review: '第 ' + t.history.length + ' 墩结束',
    redeal: '重新发牌',
    end: '结算',
  }[t.phase];
  return '第 ' + t.round + ' 局 · ' + phase + (selected.length ? ' · 已选 ' + selected.length + ' 张' : '');
}
export default function RedFiveTable({
  settings,
  paused,
  onGameReward,
  onExitToLobby,
  onOpenSettings,
}: Props) {
  const [session, setSession] = useState(read);
  const live = useRef(session);
  const t = session.table;
  const bg = useBackground();
  const [panel, setPanel] = useState<Panel | null>(null);
  const [selection, setSelection] = useState<number[]>(() => session.book.draft ?? []);
  const [auto, setAuto] = useState(false);
  const [quick, setQuick] = useState(false);
  const [noSave, setNoSave] = useState(false);
  const [resuming, setResuming] = useState(
    () => session.book.log.length > 0 && !['redeal', 'end'].includes(t.phase),
  );
  const cycle = useRef(0);
  const blocked = bg || paused || !!panel || resuming;
  const review = t.phase === 'review',
    end = t.phase === 'end',
    bid = t.phase === 'bid',
    deal = t.phase === 'deal',
    redeal = t.phase === 'redeal';
  const human = t.turn === 0 && !auto && !review && !end && !deal && !redeal;
  const options = bid && human ? bidOptions(t) : [];
  const selected = bid && human && !selection.length ? (options.at(-1) ?? []) : selection;
  const reason = check(t, selected);
  const guidanceText = guidance(t, selected, auto);
  const mark = bid ? bidName(t) : '';
  const { homeTaken, away } = scores(t);
  // Persist both committed actions and raised cards before the next paint.
  // Always restore in manual mode so that a resumed game waits for its player.
  useLayoutEffect(() => {
    const book = { ...session.book, draft: selection.length ? selection : undefined };
    setNoSave(!save(book));
  }, [session.book, selection]);
  function update(next: Session) {
    live.current = next;
    setSession(next);
    setSelection([]);
    cycle.current = 0;
    setResuming(false);
    setPanel(null);
  }
  function send(cards: number[]) {
    if (live.current !== session || check(t, cards)) return;
    const next = advance(session, cards);
    update(next);
    const { event, phase } = next.table;
    const { powerMode, hapticsEnabled } = settings;
    if (event === 'end') {
      setAuto(false);
      const result = next.table.result!;
      // Save the settled state before invoking the separate platform reward.
      save(next.book);
      const won = result.winnerSide === 0;
      onGameReward(won, result.progress, result.coins * settings.cheats.multiplierBoost, result.score);
      if (won) {
        soundEngine.playWin();
        triggerHapticPattern('hu_win', hapticsEnabled, powerMode);
      } else soundEngine.playLose();
      return;
    }
    if (phase === 'bury' && t.phase !== 'bury') {
      observe('redfive', ...t.crew);
      soundEngine.discover('answer', t.crew[next.table.dealer]);
    }
    if (deal) {
      if (phase === 'bid' && next.table.turn === 0 && !auto) soundEngine.playBid();
      else if (phase === 'bury') soundEngine.playCardSnap(8);
      else if (!quick && !auto && t.turn === 0 && dealt(t) % 8 < 4) soundEngine.playSelectTick();
      return;
    }
    if (phase === 'review' && event === 'red') soundEngine.playCombo();
    else if (phase === 'review' && next.table.history.at(-1)!.value > 0) soundEngine.playCoin();
    else if (event === 'counter' || event === 'red' || event === 'cut' || event === 'train')
      soundEngine.playChiPong();
    else if (event === 'fail') soundEngine.playPass();
    else if (t.phase === 'play') soundEngine.playCardSnap(cards.length);
    else if (bid && !cards.length) soundEngine.playPass();
    else if (!review) soundEngine.playBid();
    if (!auto && human)
      triggerHapticPattern(
        event === 'counter' || event === 'red' ? 'combo' : 'card_play',
        hapticsEnabled,
        powerMode,
      );
  }
  const commit = useRef(send);
  useLayoutEffect(() => {
    commit.current = send;
  });
  useEffect(() => {
    if (blocked || end || human || (redeal && !auto)) return;
    const ms = deal
      ? auto || quick
        ? 14
        : 58
      : auto
        ? review
          ? 720
          : 255
        : review
          ? 1850
          : t.event === 'fail'
            ? 1400
            : t.phase === 'play'
              ? 620
              : 860;
    const delay = settings.powerMode === 'standard' || deal ? ms : Math.round(ms * 0.8);
    const timer = window.setTimeout(() => {
      if (session !== live.current) return;
      if (redeal) return update(start(t));
      commit.current(review || deal ? [] : advice(t, settings.difficulty));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [
    session,
    t,
    blocked,
    human,
    auto,
    quick,
    end,
    deal,
    redeal,
    review,
    settings.powerMode,
    settings.difficulty,
  ]);
  function pick(cards: number[]) {
    soundEngine.playSelectTick();
    setSelection(cards);
  }
  function submit() {
    if (review) return send([]);
    if (!human || reason) return;
    if (t.phase === 'play' && !t.trick.length && shape(selected, t).form === 'throw')
      return setPanel('throw');
    send(selected);
  }
  function restart() {
    setAuto(false);
    update(start(end || redeal ? t : undefined));
    soundEngine.playCardSnap(4);
  }

  return (
    <main className="rf-table" data-stage={t.phase} data-turn={t.turn} data-dealer={t.dealer}>
      <header className="rf-bar">
        <Back onClick={onExitToLobby} />
        <b>
          四人红五<small>第 {t.round} 局</small>
        </b>
        <div className="rf-contract">
          <strong>
            {t.main >= 0 && (
              <>
                <em className={t.main < 2 ? 'scarlet' : ''}>
                  <SuitMark symbol={suits[t.main]} />
                </em>{' '}
                主 ·{' '}
              </>
            )}
            打 {levelName(t.level)}
          </strong>
          <span>{t.dealer < 0 ? '首亮坐庄' : seats[t.dealer] + '坐庄'}</span>
        </div>
        <button className="rf-ledger" aria-label="计分与回看" onClick={() => setPanel('ledger')}>
          <History />
          {t.dealer < 0 ? (
            '捡分记录'
          ) : (
            <>
              <span className="rf-bank-score">
                庄 <b>{homeTaken}</b>
              </span>
              <span className="rf-away-score">
                闲 <b>{t.result?.score ?? away}</b> / {takeoverScore}
              </span>
            </>
          )}
        </button>
        <div className="rf-tools">
          <Tool
            icon={Bot}
            text
            label={auto ? '接手' : '托管'}
            active={auto}
            disabled={resuming}
            onClick={() => {
              setAuto(!auto);
              setSelection([]);
            }}
          />
          <Tool text icon={RotateCcw} label="重开" onClick={() => setPanel('restart')} />
          <Tool icon={BookOpen} label="规则" onClick={() => setPanel('guide')} />
          <Tool icon={Settings} label="设置" onClick={onOpenSettings} />
        </div>
      </header>
      <div className="rf-board">
        <Desk t={t} />
        <Notice t={t} />
        {noSave && <small className="rf-offline">本机存档不可用</small>}
      </div>
      <Hand t={t} live={human && !blocked} selected={selected} change={pick} />
      <div className="rf-controls">
        {resuming ? (
          <>
            <strong>已恢复 · {savedStep(t, selection)}</strong>
            <button className="rf-main" onClick={() => setResuming(false)}>
              <Play />
              继续牌局
            </button>
          </>
        ) : (
          <>
            <strong aria-live="polite">{guidanceText}</strong>
            {redeal ? (
              <button className="rf-main" onClick={restart}>
                重新发牌
              </button>
            ) : review ? (
              <button className="rf-main" onClick={submit}>
                {t.hands[0].length ? '下一墩' : '看结算'}
                <Check />
              </button>
            ) : deal && !auto ? (
              <button aria-pressed={quick} onClick={() => setQuick(!quick)}>
                <FastForward />
                {quick ? '恢复常速' : '快速发牌'}
              </button>
            ) : human && bid ? (
              <>
                <button onClick={() => send([])}>
                  不{mark === '亮主' ? '亮' : mark === '反主' ? '反' : '加固'}
                </button>
                <button className="rf-main" onClick={submit} disabled={!!reason || !selected.length}>
                  {mark}{' '}
                  {selected.length ? (
                    <span>
                      <SuitText text={nameOf(selected[0])} />
                    </span>
                  ) : (
                    ''
                  )}
                  {selected.length === 2 ? ' ×2' : ''}
                </button>
              </>
            ) : human ? (
              <>
                <button onClick={() => pick(advice(t, 'hard', cycle.current++))}>
                  <Lightbulb />
                  提示
                </button>
                <button aria-label="清除选择" onClick={() => pick([])} disabled={!selection.length}>
                  <Undo2 />
                </button>
                <button className="rf-main" disabled={!!reason} onClick={submit}>
                  {t.phase === 'bury' ? '扣底' : '出牌'}
                </button>
              </>
            ) : (
              <span>
                {auto ? <button onClick={() => setAuto(false)}>取消托管</button> : seats[t.turn] + '行动中'}
              </span>
            )}
          </>
        )}
      </div>
      {end && (
        <Final
          t={t}
          next={restart}
          back={onExitToLobby}
          open={() => setPanel('ledger')}
          multiplier={settings.cheats.multiplierBoost}
        />
      )}
      {panel && (
        <Overlay
          panel={panel}
          t={t}
          selection={selection}
          accept={panel === 'restart' ? restart : () => send(selected)}
          dismiss={() => setPanel(null)}
        />
      )}
    </main>
  );
}
