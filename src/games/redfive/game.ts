import {
  bottomFactor,
  checkPlay,
  colors,
  face,
  highPlay,
  kind,
  levelGains,
  previousGains,
  takeoverScore,
  type Scoring,
  levelName,
  levels,
  minus,
  nameOf,
  owns,
  pack,
  points,
  promote,
  rank,
  red,
  seats,
  shape,
  suit,
  sum,
  terms,
  throwFailure,
  trump,
  type Play,
  type Treaty,
} from './rules';
import { portraitDeck } from '../birds/seatPortraits';

export type Stage = 'deal' | 'bid' | 'redeal' | 'bury' | 'play' | 'review' | 'end';
export const values = [0, 1, 2, 3];
export const side = (seat: number) => seat % 2;
export const clockwise = (seat: number) => (seat + 1) % 4;
export const sideName = ['我方', '对方'];
export type Rounds = [number, number];
export interface Trick {
  plays: Play[];
  winner: number;
  value: number;
  oldPairRules?: boolean;
}
export type Bid = Play & { at: number; action: '亮主' | '反主' | '加固' };
export type Outcome = {
  scoring: Scoring;
  homeTaken: number;
  score: number;
  taken: number;
  adjustment: number;
  forcedSwitch: boolean;
  captures: Rounds;
  base: number;
  factor: number;
  bonus: number;
  nextDealer: number;
  winnerSide: number;
  award: number;
  promoted: Rounds;
  gained: number;
  complete: boolean;
  coins: number;
  progress: number;
};
export type Table = Treaty & {
  phase: Stage;
  starter: number;
  dealer: number;
  turn: number;
  crew: number[];
  levels: Rounds;
  round: number;
  hands: number[][];
  stock: number[];
  kitty: number[];
  buried: number[];
  bids: Bid[];
  flipped: number | null;
  trick: Play[];
  history: Trick[];
  penalties: number[];
  notice: string;
  event:
    | 'start'
    | 'deal'
    | 'offer'
    | 'bid'
    | 'counter'
    | 'main'
    | 'turn'
    | 'fail'
    | 'train'
    | 'cut'
    | 'red'
    | 'take'
    | 'ready'
    | 'end';
  result: Outcome | null;
};
export type Deal = Pick<Table, 'crew' | 'levels' | 'round' | 'starter'> & { deck: number[] };
export const dealt = (t: Table) => 100 - t.stock.length;
export const holder = (t: Table, seat: number) => t.dealer >= 0 && side(t.dealer) === side(seat);
export function team(t: Table, seat: number) {
  if (t.dealer < 0) return sideName[side(seat)];
  return t.dealer === seat ? '庄家' : holder(t, seat) ? '庄方' : '闲家';
}
export const hintForDeal = (t: Table) =>
  t.round === 1
    ? '首局打 A · 先亮坐庄，反主换庄'
    : seats[t.dealer] + '坐庄 · 打 ' + levelName(t.level) + '，反主不换庄';
export function openDeal({ crew, levels, round, starter, deck }: Deal): Table {
  const dealer = round === 1 ? -1 : starter;
  const t: Table = {
    crew,
    levels,
    round,
    starter,
    dealer,
    turn: starter,
    level: levels[side(starter)],
    main: -1,
    phase: 'deal',
    hands: [[], [], [], []],
    stock: deck.slice(0, 100),
    kitty: deck.slice(100),
    buried: [],
    bids: [],
    flipped: null,
    trick: [],
    history: [],
    penalties: [0, 0, 0, 0],
    notice: '',
    event: 'start',
    result: null,
  };
  t.notice = hintForDeal(t);
  return t;
}
export function newRound(prev?: Table, random = Math.random) {
  const deck = pack();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const replay = prev?.phase === 'redeal' ? prev : undefined;
  const prior = prev?.result && !prev.result.complete ? prev : undefined;
  return openDeal({
    deck,
    crew: replay?.crew ?? prior?.crew ?? portraitDeck(random).slice(0, 4),
    levels: replay?.levels ?? prior?.result?.promoted ?? [14, 14],
    round: replay?.round ?? (prior?.round ?? 0) + 1,
    starter: prior?.result?.nextDealer ?? (replay ? clockwise(replay.starter) : Math.floor(random() * 4)),
  });
}

// First reveal, a matching pair to secure it, or an identical pair of
// another suit to overturn a single. Jokers never nominate a suit.
export function bidOptions(t: Table, seat = t.turn) {
  const last = t.bids.at(-1);
  const out: number[][] = [];
  if (last?.cards.length === 2) return out;
  const held = t.hands[seat].filter((c) => rank(c) === t.level);
  for (const s of values) {
    const cards = held.filter((c) => suit(c) === s);
    if (!cards.length) continue;
    if (!last) out.push([cards[0]]);
    if (cards.length === 2 && (!last || (seat === last.seat) === (t.main === s))) out.push(cards);
  }
  return out;
}
export function check(t: Table, move: number[]) {
  const hand = t.hands[t.turn];
  switch (t.phase) {
    case 'deal':
      return !move.length && t.stock.length ? '' : '请按座次发牌';
    case 'bid': {
      if (!move.length) return '';
      if (!owns(hand, move) || !move.every((c) => rank(c) === t.level))
        return '只能亮已发到手的 ' + levelName(t.level);
      if (
        bidOptions(t).some(
          (option) => option.length === move.length && move.every((c) => face(c) === face(option[0])),
        )
      )
        return '';
      return '反主要用另一花色的同花级牌一对';
    }
    case 'bury':
      return move.length === 8 && owns(hand, move) ? '' : '请选满 8 张扣底';
    case 'play':
      return checkPlay(hand, t.trick, move, t);
    case 'review':
      return !move.length ? '' : '本墩已结束';
    case 'redeal':
      return '首局无人亮主，请重新发牌';
    default:
      return '本局结束';
  }
}
function finishDeal(t: Table) {
  if (t.dealer < 0) {
    t.phase = 'redeal';
    t.notice = '首局无人亮主 · 重新发牌';
    return;
  }
  if (t.main < 0) {
    // Eight bottom cards cannot all be jokers. Reveal only the first suit.
    t.flipped = t.kitty.find((c) => suit(c) < 4)!;
    t.main = suit(t.flipped);
  }
  t.phase = 'bury';
  t.turn = t.dealer;
  t.hands[t.turn] = t.hands[t.turn].concat(t.kitty);
  t.event = 'main';
  t.notice =
    (t.flipped !== null ? '翻底 ' + nameOf(t.flipped) + ' · ' : '') +
    seats[t.dealer] +
    '坐庄 · ' +
    colors[t.main] +
    '主 · 打 ' +
    levelName(t.level);
}
function nextDraw(t: Table) {
  if (!t.stock.length) return finishDeal(t);
  t.phase = 'deal';
  t.turn = clockwise(t.turn);
}
function draw(t: Table) {
  const id = t.stock[0];
  t.stock = t.stock.slice(1);
  t.hands[t.turn] = [...t.hands[t.turn], id];
  t.event = 'deal';
  // Only stop on the draw which unlocked a new option. Previously
  // declined offers don't keep interrupting the same deal.
  if (rank(id) === t.level && bidOptions(t).some((cards) => cards.includes(id))) {
    t.phase = 'bid';
    t.event = 'offer';
  } else nextDraw(t);
}
export function bidName(t: Table, seat = t.turn): Bid['action'] {
  const prior = t.bids.at(-1);
  return !prior ? '亮主' : prior.seat === seat ? '加固' : '反主';
}
function declare(t: Table, cards: number[]) {
  if (cards.length) {
    const action = bidName(t);
    const seat = t.turn;
    t.bids = t.bids.concat({ seat, cards, at: dealt(t), action });
    t.main = suit(cards[0]);
    if (t.round === 1) t.dealer = seat;
    t.event = action === '反主' ? 'counter' : 'bid';
    t.notice =
      seats[seat] +
      action +
      ' ' +
      nameOf(cards[0]) +
      (cards.length === 2 ? ' 一对' : '') +
      ' · ' +
      seats[t.dealer] +
      '坐庄';
  } else t.event = 'deal';
  nextDraw(t);
}

export function scores(t: Table) {
  const own = [0, 0, 0, 0],
    piles: number[][] = [[], []];
  for (const entry of t.history) {
    own[entry.winner] += entry.value;
    for (const p of entry.plays) for (const c of p.cards) if (points(c)) piles[side(entry.winner)].push(c);
  }
  const adjustment = t.penalties.reduce((a, n, i) => a + (holder(t, i) ? n : -n), 0);
  const taken = t.dealer < 0 ? 0 : sum(piles[1 - side(t.dealer)]);
  const homeTaken = t.dealer < 0 ? 0 : sum(piles[side(t.dealer)]);
  return { own, piles, homeTaken, taken, adjustment, away: taken + adjustment };
}
// Capture is decided by the whole trick. Winning your partner's ♥5 is safe.
export function capturedSide(t: Table, entry: Trick) {
  const losing = 1 - side(entry.winner);
  if (!entry.plays.some(p => side(p.seat) === losing && p.cards.some(red))) return null;
  // Preserve the pre-3.4 pair comparison when replaying historic moves.
  if (entry.oldPairRules) {
    const lead = entry.plays[0].cards;
    if (holder(t, entry.winner) || shape(lead, t).form !== 'train' || kind(lead[0], t) !== trump ||
      !entry.plays.slice(1).some(p=>holder(t,p.seat)&&p.cards.some(red))) return null;
  }
  return losing;
}
export function catches(t: Table): Rounds {
  const count: Rounds = [0,0];
  for (const entry of t.history) {
    const lost = capturedSide(t,entry);
    if (lost !== null) {
      count[lost] += entry.plays.filter(p=>side(p.seat)===lost).reduce((n,p)=>n+p.cards.filter(red).length,0);
    }
  }
  return count;
}
export function lower(level: number, losses: number){
  return levels[Math.max(0,levels.indexOf(level)-losses)];
}
export function catchLevel(t:Table, teamId:number, count:number) {
  const from = t.levels[teamId];
  return from===14 ? 'A 保底' : levelName(from)+'→'+levelName(lower(from,count));
}
export function catchSummary(t:Table, count=catches(t)){
  const home=side(t.dealer);
  const both=count[0]&&count[1];
  const lost=count[home]?home:1-home;
  if(!count[lost])return '';
  if(both)return '我方 '+catchLevel(t,0,count[0])+'，对方 '+catchLevel(t,1,count[1])+' · 顺时针换两席';
  return (lost===home?'庄方':'闲家')+' '+catchLevel(t,lost,count[lost])+' · '+(lost===home?'顺时针换庄':'原庄继续');
}
export function settle(
  t: Table,
  legacy = false,
  oldCuts = false,
  scoring: Scoring = legacy || oldCuts ? 'previous' : 'collected',
): Outcome {
  const bottom = t.history.at(-1)!;
  const base = sum(t.buried);
  const factor = holder(t, bottom.winner) ? 0 : bottomFactor(bottom.plays[0].cards, t, legacy);
  const bonus = base * factor;
  const { taken, homeTaken, adjustment, piles } = scores(t);
  const score = taken + bonus + adjustment;
  const captures: Rounds = legacy ? [0, 0] : catches(t);
  const home = side(t.dealer);
  const mutual = !!captures[0] && !!captures[1];
  const forcedSwitch = captures[home] > 0;
  const keep = !forcedSwitch && (captures[1 - home] > 0 || score < takeoverScore);
  const nextDealer = mutual ? clockwise(clockwise(t.dealer)) : keep ? t.dealer : clockwise(t.dealer);
  const winnerSide = side(nextDealer);
  const award = mutual
    ? 0
    : scoring === 'previous'
      ? previousGains(legacy ? score : Math.max(0, score), keep)
      : levelGains(score, homeTaken, keep)[keep ? 0 : 1];
  const { level, gained, finished: complete } = promote(t.levels[winnerSide], award, keep, scoring);
  const promoted: Rounds = [...t.levels];
  promoted[winnerSide] = level;
  if (!oldCuts)
    captures.forEach((n, i) => {
      if (n) promoted[i] = lower(t.levels[i], n);
    });
  const coins = winnerSide === 0 ? 90 + gained * 35 + (complete ? 180 : 0) : 15;
  const progress =
    (levels.indexOf(promoted[0]) + 1 + (complete && winnerSide === 0 ? 1 : 0)) * 1000 + sum(piles[0]);
  return {
    scoring,
    homeTaken,
    score,
    base,
    factor,
    bonus,
    taken,
    adjustment,
    forcedSwitch,
    captures,
    nextDealer,
    winnerSide,
    award,
    promoted,
    gained,
    complete,
    coins,
    progress,
  };
}
function play(t: Table, cards: number[], legacy = false, oldCuts = false) {
  const seat = t.turn,
    hand = t.hands[seat],
    lead = t.trick[0];
  const forced = lead
    ? null
    : throwFailure(
        cards,
        t.hands.filter((_, i) => i !== seat),
        t,
      );
  if (forced) {
    if (!legacy) {
      t.penalties = t.penalties.slice();
      t.penalties[seat] += 10;
      t.event = 'fail';
      t.notice = seats[seat] + '甩牌失败 · 闲家' + (holder(t, seat) ? '+' : '−') + '10 分 · 重新出牌';
      return;
    }
    cards = forced;
    t.event = 'fail';
    t.notice =
      seats[seat] +
      '甩牌未成 · 改出 ' +
      nameOf(cards[0]) +
      (cards.length > 1 ? ' 等 ' + cards.length + ' 张' : '');
  } else {
    const form = shape(cards, t).form;
    t.notice =
      seats[seat] +
      ' · ' +
      (!lead ? terms[form] : cards.length === 1 ? '跟 ' + nameOf(cards[0]) : '跟 ' + cards.length + ' 张');
    t.event = form === 'train' ? 'train' : 'turn';
  }
  t.trick = t.trick.concat({ seat, cards });
  t.hands[seat] = minus(hand, cards);
  const winner = highPlay(t.trick, t, legacy, oldCuts)!.seat;
  if (!forced && winner === seat) {
    if (cards.some(red)) {
      t.event = 'red';
      t.notice = '♥5 最高主 · ' + seats[seat] + '领先';
    } else if (lead && kind(lead.cards[0], t) !== trump && kind(cards[0], t) === trump) {
      t.event = 'cut';
      t.notice = seats[seat] + '缺门 · 主牌毙牌';
    }
  }
  if (t.trick.length === 4) {
    const value = sum(t.trick.flatMap((p) => p.cards));
    t.history = t.history.concat({ plays: t.trick, winner, value, ...(oldCuts ? { oldPairRules: true } : {}) });
    const lost = capturedSide(t, t.history.at(-1)!);
    if (!oldCuts && lost!==null) {
      t.event = 'red';
      const losses=catches(t);
      const penalty=t.levels[lost]===14?'A 保底':losses[lost]===2?'累计降两级（A 保底）':'降一级';
      t.notice = '抓住红五 · ' + sideName[lost]+penalty+' · '+catchSummary(t,losses);
    }
    t.turn = winner;
    t.phase = 'review';
    if (t.event === 'turn' || t.event === 'train') {
      t.notice = seats[winner] + '赢墩' + (value ? ' · 捡 ' + value + ' 分' : '');
      t.event = 'take';
    }
  } else t.turn = clockwise(seat);
}

export function act(
  table: Table,
  move: number[],
  legacy = false,
  oldCuts = false,
  scoring?: Scoring,
): Table {
  const problem = check(table, move);
  if (problem) throw new Error(problem);
  const t = { ...table, hands: table.hands.slice() };
  switch (t.phase) {
    case 'deal':
      draw(t);
      break;
    case 'bid':
      declare(t, move.slice());
      break;
    case 'bury':
      t.hands[t.turn] = minus(t.hands[t.turn], move);
      t.buried = move.slice();
      t.kitty = [];
      t.phase = 'play';
      t.event = 'ready';
      t.notice = seats[t.dealer] + '已扣底 · 庄家先出';
      break;
    case 'play':
      play(t, move.slice(), legacy, oldCuts);
      break;
    case 'review':
      if (!t.hands[0].length) {
        t.result = settle(t, legacy, oldCuts, scoring);
        t.phase = 'end';
        t.event = 'end';
        t.notice = t.result.winnerSide === 0 ? '我方获胜' : '对方获胜';
      } else {
        t.trick = [];
        t.phase = 'play';
        t.event = 'turn';
        t.notice = seats[t.turn] + '赢得上墩 · 领出';
      }
      break;
  }
  return t;
}
