import { describe, it, expect } from 'vitest';
import {
  attackingBand,
  defendingBand,
  bottomFactor,
  canCut,
  checkPlay,
  face,
  highPlay,
  kind,
  levelGains,
  levels,
  mark,
  minus,
  order,
  pack,
  points,
  promote,
  rank,
  red,
  shape,
  strength,
  sum,
  throwFailure,
  trump,
  type Play,
} from '../src/games/redfive/rules';
import {
  act,
  catches,
  bidName,
  bidOptions,
  check,
  clockwise,
  dealt,
  holder,
  newRound,
  openDeal,
  scores,
  settle,
  side,
  team,
  type Table,
  type Rounds,
} from '../src/games/redfive/game';
import { handRows } from '../src/games/redfive/layout';
import { advance, restore, start, type RecordBook } from '../src/games/redfive/session';
import lastTrick361 from './fixtures/redfive-361-last-trick.json';
import { advice } from '../src/games/redfive/advice';

const rule = { main: 2, level: 6 };
const H = (n: number) => n - 2;
const D = (n: number) => n + 11;
const S = (n: number) => n + 24;
const C = (n: number) => n + 37;
const pair = (id: number) => [id, id + 54];
const moves = (...cards: number[][]) => cards.map((cards, seat) => ({ seat, cards }));
const winner = (...cards: number[][]) => highPlay(moves(...cards), rule)?.seat;
function table(overrides: Partial<Table> = {}): Table {
  return {
    ...newRound(),
    ...rule,
    levels: [6, 6],
    round: 2,
    starter: 0,
    turn: 0,
    stock: [],
    kitty: [],
    dealer: 0,
    phase: 'play',
    ...overrides,
  };
}
function begin(prefix: number[], round = 1, lv: Rounds = [14, 14], starter = 0) {
  const deck = prefix.concat(minus(pack(), prefix));
  return openDeal({ deck, round, levels: lv, starter, crew: [0, 1, 2, 3] });
}
function drawToOffer(t: Table) {
  while (t.phase === 'deal') t = act(t, []);
  return t;
}
function afterDeal(t: Table) {
  while (t.phase === 'deal' || t.phase === 'bid') t = act(t, []);
  return t;
}
function trick(plays: Play[], winner: number) {
  return { plays, winner, value: sum(plays.flatMap((p) => p.cards)) };
}
describe('Red five · sequential deal, declarations and fixed partners', () => {
  it('deals clockwise one card per draw, reserves eight and never offers a future card', () => {
    let t = begin([S(9), D(12), C(7), H(3), S(14), D(14)]);
    expect(t.levels).toEqual([14, 14]);
    expect(t.hands).toEqual([[], [], [], []]);
    expect(t.dealer).toBe(-1);
    for (let i = 0; i < 5; i++) {
      expect(t.turn).toBe(i % 4);
      const before = t;
      t = act(t, []);
      expect(dealt(t)).toBe(i + 1);
      expect(t.hands[i % 4].at(-1)).toBe(before.stock[0]);
      expect(t.hands.flat()).toHaveLength(i + 1);
      expect(t.kitty).toHaveLength(8);
      expect(before.stock.length).toBe(100 - i);
    }
    expect(t.phase).toBe('bid');
    expect(bidOptions(t)).toEqual([[S(14)]]);
    expect(check(t, [D(14)])).not.toBe('');
    expect(check(t, [S(9)])).not.toBe('');
    const first = act(t, [S(14)]);
    expect(first).toMatchObject({ phase: 'deal', dealer: 0, main: 2, turn: 1 });
    expect(first.bids[0]).toEqual({ seat: 0, cards: [S(14)], at: 5, action: '亮主' });
    expect(act(first, []).phase).toBe('deal');
    expect(first.hands.flat()).toHaveLength(5);
  });
  it('lets a player decline, then assigns the bank to the next actual declaration', () => {
    const offered = drawToOffer(begin([H(14), C(14), D(14)]));
    const next = drawToOffer(act(offered, []));
    const bid = act(next, [C(14)]);
    expect(bid).toMatchObject({ dealer: 1, main: 3, level: 14 });
    expect([0, 1, 2, 3].map((i) => team(bid, i))).toEqual(['闲家', '庄家', '闲家', '庄方']);
    expect([0, 1, 2, 3].map((i) => holder(bid, i))).toEqual([false, true, false, true]);
  });
  it('only a physical pair of a different suit counters. Opening A changes dealer', () => {
    let t = drawToOffer(begin([S(14), H(14), D(8), C(12), S(7), H(14) + 54]));
    t = drawToOffer(act(t, [S(14)]));
    expect(t.turn).toBe(1);
    expect(bidName(t)).toBe('反主');
    expect(check(t, [H(14)])).not.toBe('');
    expect(check(t, [H(14), H(14)])).not.toBe('');
    const richer = { ...t, hands: [[], [H(14), D(14), ...pair(52), ...pair(53), ...pair(C(14))], [], []] };
    expect(check(richer, [H(14), D(14)])).not.toBe('');
    expect(check(richer, pair(52))).not.toBe('');
    expect(check(richer, pair(53))).not.toBe('');
    expect(check(richer, pair(C(14)))).toBe('');
    t = act(t, pair(H(14)));
    expect(t).toMatchObject({ main: 0, dealer: 1, level: 14 });
    expect(bidOptions({ ...t, hands: richer.hands }, 1)).toEqual([]);
    expect(afterDeal(t)).toMatchObject({ dealer: 1, turn: 1, phase: 'bury' });
  });
  it('later, even another A hand, only the suit changes. The banker keeps the kitty', () => {
    for (const lv of [14, 2, 3, 5, 10, 13]) {
      let t = drawToOffer(begin([S(lv), H(lv), D(9), C(12), D(7), H(lv) + 54], 2, [lv, 8]));
      t = drawToOffer(act(t, [S(lv)]));
      expect(t.turn).toBe(1);
      t = act(t, pair(H(lv)));
      expect(t).toMatchObject({ main: 0, dealer: 0, level: lv });
      const bury = afterDeal(t);
      expect(bury.turn).toBe(0);
      expect(bury.hands.map((h) => h.length)).toEqual([33, 25, 25, 25]);
      expect(bury.kitty.every((c) => bury.hands[0].includes(c))).toBe(true);
    }
  });
  it('uses the predetermined banker level when a different seat declares', () => {
    const next = drawToOffer(begin([S(7), D(2)], 6, [2, 9]));
    const t = act(next, [D(2)]);
    expect(t).toMatchObject({ level: 2, main: 1, dealer: 0 });
    expect(t.bids[0].seat).toBe(1);
  });
  it('secures a single by showing its twin and only its twin', () => {
    const first = drawToOffer(begin([H(14), D(2), C(8), S(3), H(14) + 54]));
    const next = drawToOffer(act(first, [H(14)]));
    expect(bidName(next)).toBe('加固');
    expect(bidOptions(next)).toEqual([pair(H(14))]);
    const result = act(next, pair(H(14)));
    expect(result).toMatchObject({ dealer: 0, main: 0 });
    expect(result.bids[1].action).toBe('加固');
  });
  it('redeals a passed opening, flips the first non-joker bottom card on later hands', () => {
    const passed = afterDeal(begin([]));
    expect(passed.phase).toBe('redeal');
    const fresh = newRound(passed);
    expect(fresh.round).toBe(1);
    expect(fresh.crew).toEqual(passed.crew);
    const bottom = [52, 53, C(3), H(7), H(5), C(8), C(9), D(10)];
    const late = afterDeal(begin(minus(pack(), bottom).concat(bottom), 5, [6, 12], 3));
    expect(late).toMatchObject({ phase: 'bury', dealer: 3, flipped: C(3), main: 3, level: 12 });
  });
  it('buries eight and passes straight to lead, without partner calls or spoiled fives', () => {
    const first = drawToOffer(begin([H(14), C(4), D(2), D(9), H(5)]));
    const t = afterDeal(act(first, [H(14)]));
    expect(check(t, t.hands[0].slice(0, 7))).not.toBe('');
    expect(check(t, Array(8).fill(t.hands[0][1]))).not.toBe('');
    expect(check(t, t.hands[1].slice(0, 8))).not.toBe('');
    const next = act(t, t.hands[0].slice(0, 8));
    expect(next).toMatchObject({ phase: 'play', turn: 0, kitty: [] });
    expect(next.buried).toContain(H(5));
    expect(next.hands.map((h) => h.length)).toEqual([25, 25, 25, 25]);
    expect(new Set([...next.hands.flat(), ...next.buried]).size).toBe(108);
  });
});
describe('Red five · trump power, following and tricks', () => {
  it('uses two complete decks and distinct physical twins', () => {
    const deck = pack();
    expect(deck).toHaveLength(108);
    expect(new Set(deck).size).toBe(108);
    expect(deck.filter(red)).toEqual(pair(H(5)));
    expect(sum(deck)).toBe(200);
    expect(deck.filter((c) => points(c) === 10)).toHaveLength(16);
    expect(deck.filter((c) => points(c) === 5)).toHaveLength(8);
    expect(checkPlay(pair(H(5)), [], [H(5), H(5)], rule)).not.toBe('');
    expect(checkPlay(pair(H(5)), [], pair(H(5)), rule)).toBe('');
    expect(checkPlay([C(4), D(10)], [], [C(4), D(10)], rule)).not.toBe('');
  });
  it('ranks both heart fives over all 106 other cards under all 52 contracts', () => {
    for (const main of [0, 1, 2, 3])
      for (const level of levels) {
        const r = { main, level };
        expect(pack().filter((c) => strength(c, r) >= strength(H(5), r))).toEqual(pair(H(5)));
        expect(kind(H(5), r)).toBe(trump);
        expect(mark(H(5) + 54, r)).toBe('红五');
        expect(pack().filter((c) => canCut(c, r))).toEqual(
          pack().filter(
            (c) => face(c) >= 52 || rank(c) === level || Math.floor(face(c) / 13) === main || red(c),
          ),
        );
        expect(highPlay(moves(pair(53), pair(H(5))), r)?.seat).toBe(1);
        expect(kind(D(5), r)).toBe(main === 1 || level === 5 ? trump : 1);
      }
    expect(winner([H(5)], [H(5) + 54], [53], [D(6)])).toBe(0);
    expect(winner([H(6)], [D(6)])).toBe(0);
    expect(winner([H(6)], [S(6)])).toBe(1);
    expect(winner([S(6)], [52], [53], [H(5) + 54])).toBe(3);
    expect(winner([D(5)], [D(7)])).toBe(1);
  });
  it('prioritizes genuine trump pairs on side pair cuts in all 52 contracts', () => {
    for (const main of [0, 1, 2, 3]) for (const level of levels) {
      const r = { main, level };
      const sideCard = pack().find(c => kind(c, r) !== trump)!;
      const lead = pair(sideCard);
      const loose = [H(5), main * 13];
      const top = [pair(H(5)), pair(53), pair(52)];
      for (const a of top) for (const b of top) {
        if (a === b) continue;
        const c = top.find(p => p !== a && p !== b)!;
        const plays = moves(lead, a, b, c);
        expect(highPlay(plays, r)?.cards).toEqual(top[0]);
        expect(highPlay(plays.slice(1), r)?.cards).toEqual(top[0]);
      }
      expect(highPlay(moves(lead, loose, pair(52), pair(53)), r)?.seat).toBe(3);
      expect(highPlay(moves(lead, pair(53), loose, pair(52)), r)?.seat).toBe(1);
      expect(highPlay(moves(lead, pair(53), loose), r, false, true)?.seat).toBe(2);
      expect(highPlay(moves(lead, loose), r)?.seat).toBe(1);
    }
  });
  it('demotes once per lost red five but rotates once when the defending side loses both', () => {
    const hands = [pair(D(9)), pair(53), [H(5), S(4)], pair(52)];
    let t = table({ hands });
    for (const cards of hands) t = act(t, cards);
    expect(t.phase).toBe('review');
    expect(t.turn).toBe(1);
    expect(t.notice).toContain('降一级');
    const done = act(t, []);
    expect(done.result).toMatchObject({forcedSwitch:true, promoted:[5,6],nextDealer:1,score:5});
    const second = trick(moves(pair(D(8)),pair(S(10)),[H(5)+54,S(2)],pair(S(9))),1);
    expect(settle({...t,history:[...t.history,second]})).toMatchObject({promoted:[4,6],nextDealer:1,captures:[2,0]});
    expect(settle({...t,levels:[2,6]}).promoted).toEqual([14,6]);
    expect(settle({...t,levels:[14,6]}).promoted).toEqual([14,6]);
    expect(settle({...t,dealer:1}).forcedSwitch).toBe(false);
    expect(settle({...t,history:[trick(moves(pair(D(9)),[S(8),S(10)],[H(5),D(10)],pair(D(13))),1)]}).forcedSwitch).toBe(true);
  });
  it('applies the catch on either team even at 120 points and guards the A floor', () => {
    const plays = moves(pair(53), [H(5),S(9)], pair(52), pair(S(3)));
    const entry = trick(plays,0);
    const t = table({dealer:1,levels:[7,2],level:2,history:[entry],penalties:[0,115,0,0]});
    expect(settle(t)).toMatchObject({score:120,nextDealer:2,forcedSwitch:true,promoted:[8,14]});
    expect(settle({...t,level:14,levels:[7,14]}).promoted).toEqual([8,14]);
    expect(settle({...t,history:[{...entry, oldPairRules:true}]}).forcedSwitch).toBe(false);
    expect(settle({...t,history:[trick(moves(pair(53),pair(H(5)),pair(52),pair(S(3))),1)]}).forcedSwitch).toBe(false);
  });
  it('a lone trump beats three side singles, but cannot be played when one can follow', () => {
    expect(winner([C(14)], [C(13)], [S(2)], [C(11)])).toBe(2);
    expect(winner([H(2)], [D(14)], [C(14)], [H(3)])).toBe(3);
    const lead = moves([H(3)], [H(13)], [H(14)]);
    expect(checkPlay([H(2), H(5)], lead, [H(5)], rule)).toContain('跟足');
    expect(checkPlay([D(3), H(5)], lead, [H(5)], rule)).toBe('');
    const t = act(table({ hands: [[], [], [], [D(3), H(5)]], turn: 3, trick: lead }), [H(5)]);
    expect(t).toMatchObject({ phase: 'review', turn: 3, event: 'red' });
    expect(t.history[0]).toMatchObject({ winner: 3, value: 15 });
    expect(scores(t)).toMatchObject({ own: [0, 0, 0, 15], away: 15, piles: [[], [H(13), H(5)]] });
  });
  it('follows suit, preserves pairs and requests the longest available series', () => {
    const lead = moves([...pair(D(7)), ...pair(D(8))]);
    const hand = [...pair(D(4)), ...pair(D(5)), ...pair(D(10)), C(2), S(8), D(12)];
    expect(checkPlay(hand, lead, [D(4), D(5), D(10), C(2)], rule)).toContain('跟足');
    expect(checkPlay(hand, lead, [D(4), D(5), D(10), D(12)], rule)).toContain('跟对');
    expect(checkPlay(hand, lead, [...pair(D(5)), ...pair(D(10))], rule)).toContain('拖拉机');
    expect(checkPlay(hand, lead, [...pair(D(4)), ...pair(D(5))], rule)).toBe('');
    const partial = [D(10), D(11), ...pair(S(8))];
    expect(checkPlay(partial, lead, partial, rule)).toBe('');
    expect(winner(lead[0].cards, partial)).toBe(0);
    expect(winner(lead[0].cards, [...pair(S(10)), ...pair(S(11))])).toBe(1);
  });
  it('skips the promoted rank and keeps tractors through equal-strength level pairs', () => {
    expect(shape([...pair(D(5)), ...pair(D(7))], rule).form).toBe('train');
    expect(shape([...pair(S(14)), ...pair(D(6)), ...pair(C(6)), ...pair(S(6))], rule).train).toBe(3);
    expect(shape([H(6), C(6)], rule).pairs).toBe(0);
    expect(winner(pair(H(10)), [S(10), S(11)])).toBe(1);
  });
  it('skips ♥5 in a side train, and an absent main 5 when hearts are trump', () => {
    expect(shape([...pair(H(4)), ...pair(H(6))], { main: 1, level: 3 }).form).toBe('train');
    expect(shape([...pair(H(4)), ...pair(H(7))], rule).form).toBe('train');
    expect(shape([...pair(D(5)), ...pair(52), ...pair(53), ...pair(H(5))], { main: 0, level: 5 }).train).toBe(
      4,
    );
    expect(shape([...pair(D(5)), ...pair(52)], { main: 3, level: 5 }).form).toBe('throw');
    expect(shape([...pair(C(6)), ...pair(D(6))], rule).form).toBe('throw');
  });
  it('allows all-trump cuts and retries failed throws', () => {
    const lead = [D(7), ...pair(D(9)), D(10)];
    expect(winner(lead, [S(8), ...pair(S(10)), S(11)])).toBe(1);
    expect(winner(lead, [S(8), ...pair(S(10)), S(12)])).toBe(1);
    expect(winner(lead, [S(8), S(9), S(10), S(11)])).toBe(1);
    expect(winner(lead, [S(8), ...pair(S(10)), D(12)])).toBe(0);
    expect(throwFailure(lead, [pair(D(5))], rule)).toBeNull();
    expect(throwFailure(lead, [pair(D(12))], rule)).toEqual([D(7)]);
    const before = table({ hands: [lead, [D(14)], [C(13)], [H(4)]] });
    expect(check(before, lead)).toBe('');
    const after = act(before, lead);
    expect(after.event).toBe('fail');
    expect(after.trick).toEqual([]);
    expect(after.hands).toEqual(before.hands);
    expect(scores(after).away).toBe(10);
    expect(after.turn).toBe(0);
    expect(act(before, lead, true).trick[0].cards).toEqual([D(7)]);
    expect(before.hands[0]).toEqual(lead);
  });
  it('handles two different trains in a throw, with and without a valid trump response', () => {
    const bundle = (a: number[]) => a.flatMap(pair);
    const lead = bundle([C(7), C(8), C(11), C(12)]);
    const own = bundle([C(2), C(3), C(5), C(9), C(10), C(14)]);
    expect(checkPlay(own, moves(lead), bundle([C(2), C(3), C(5), C(14)]), rule)).not.toBe('');
    expect(checkPlay(own, moves(lead), bundle([C(2), C(3), C(9), C(10)]), rule)).toBe('');
    expect(winner(lead, bundle([S(7), S(8), S(9), S(10)]))).toBe(1);
    expect(winner(lead, bundle([S(7), S(8), S(9), S(14)]))).toBe(1);
  });
});

describe('Red five · captures, rotating banker and separate ladders', () => {
  it('compares multiple cuts and retries JQK against an ace', () => {
    expect(winner(pair(D(9)), [S(11), S(3)], [S(4), S(11) + 54])).toBe(2);
    const lead = [D(11), D(12), D(13)];
    const t = act(table({ dealer: 1, hands: [lead, [D(14)], [], []] }), lead);
    expect(t.turn).toBe(0);
    expect(scores(t).away).toBe(-10);
    expect(act(t, [D(13)]).turn).toBe(1);
  });
  it('forces rotation on a defending red five pulled by a winning away train', () => {
    const plays = moves(
      [...pair(S(7)), ...pair(S(8))],
      [...pair(S(9)), ...pair(S(10))],
      [H(5), S(2), S(3), S(4)],
      [C(3), C(4), C(7), C(8)],
    );
    expect(winner(...plays.map((p) => p.cards))).toBe(1);
    const result = (w: number, dealer = 0) => settle(table({ dealer, history: [trick(plays, w)] }));
    expect(result(1)).toMatchObject({ nextDealer: 1, forcedSwitch: true, award: 0, promoted: [5,6] });
    expect(result(0).forcedSwitch).toBe(false);
    expect(result(1, 1).forcedSwitch).toBe(false);
  });
  it('demotes away players despite 120 points and keeps the exact dealer',()=>{
    for(const dealer of [0,1,2,3]){
      const plays=moves(pair(53),[H(5),D(3)],pair(52),pair(S(3))).map(p=>({...p,seat:(dealer+p.seat)%4}));
      const penalties=[0,0,0,0]; penalties[dealer]=120;
      const t=table({dealer,levels:[8,8],level:8,penalties,history:[trick(plays,dealer)]});
      const result=settle(t);
      expect(result.score).toBe(120);
      expect(result.nextDealer).toBe(dealer);
      expect(result.promoted[side(dealer)]).toBe(8);
      expect(result.promoted[1-side(dealer)]).toBe(7);
      expect(newRound({...t,phase:'end',result})).toMatchObject({dealer,level:8,levels:result.promoted});
    }
  });
  it('rotates two seats on mutual catches without score promotion, including wrapping round the table',()=>{
    const a=trick(moves(pair(53),[H(5),D(9)],pair(52),pair(S(9))),0);
    const b=trick(moves(pair(D(8)),pair(S(10)),[H(5)+54,D(2)],pair(D(7))),1);
    for(const dealer of [0,1,2,3])for(const history of [[a,b],[b,a]]){
      const t=table({dealer,history,levels:[13,2]});
      const result=settle(t);
      expect(result).toMatchObject({nextDealer:(dealer+2)%4,promoted:[12,14],captures:[1,1],complete:false,gained:0});
      expect(newRound({...t,phase:'end',result})).toMatchObject({dealer:(dealer+2)%4,level:result.promoted[side(dealer)]});
    }
  });
  it('counts both copies in one trick and both in separate tricks, down to A',()=>{
    const s=trick(moves([...pair(S(7)),...pair(S(8))],[...pair(H(5)),S(3),S(4)], [C(2),C(3),C(4),C(5)], [D(3),D(4),D(8),D(9)]),0);
    const a=trick(moves(pair(53),[H(5),S(3)],pair(52),pair(S(2))),0);
    const b=trick(moves([H(5)+54],[S(4)],[S(7)],[H(5)]),0);
    for(const history of [[s],[a,trick(moves(pair(S(9)),[H(5)+54,C(7)],pair(S(7)),pair(D(8))),0)]]){
      expect(settle(table({dealer:2,levels:[6,7],history}))).toMatchObject({nextDealer:2,promoted:[7,5],captures:[0,2]});
      expect(settle(table({dealer:2,levels:[6,2],history})).promoted[1]).toBe(14);
    }
    expect(catches(table({history:[b]}))).toEqual([0,1]);
    expect(catches(table({history:[trick(moves([H(5)],[S(4)],[H(5)+54],[C(9)]),0)]}))).toEqual([0,0]);
  });
  it('captures a mixed discard in actual play even when no true trump pair wins',()=>{
    const hands=[pair(D(9)),[H(5),D(7)],pair(D(13)),[D(8),D(2)]];
    let t=table({hands,levels:[6,9]});
    for(const cards of hands)t=act(t,cards);
    expect(t.turn).toBe(2);expect(t.notice).toContain('9→8');
    expect(t.levels).toEqual([6,9]);
    const done=act(t,[]);
    expect(done.result).toMatchObject({nextDealer:0,promoted:[7,8],captures:[0,1]});
    expect(newRound(done).levels).toEqual([7,8]);
  });
  it('uses the combined defenders’ pile only while retaining the bank, including a low-score floor', () => {
    for (const [taken, award, next] of [
      [0, 1, 120],
      [75, 1, 120],
      [79, 1, 120],
      [80, 1, 120],
      [100, 1, 120],
      [115, 1, 120],
      [119, 1, 120],
      [120, 2, 140],
      [139, 2, 140],
      [140, 3, 160],
      [159, 3, 160],
      [160, 4, 180],
      [179, 4, 180],
      [180, 5, 200],
      [200, 6, 220],
    ]) {
      const away = Math.min(75, 200 - taken);
      expect(defendingBand(taken, away)).toEqual({ award, next });
      expect(levelGains(away, taken)).toEqual([award, 0]);
    }
    expect(levelGains(80, 120)).toEqual([0, 0]);
    expect(levelGains(100, 100)).toEqual([0, 0]);
  });
  it('keeps the original attacking bands and makes bottom capture worth double', () => {
    for (const [score, award] of [
      [80, 0],
      [115, 0],
      [119, 0],
      [120, 1],
      [140, 1],
      [155, 1],
      [160, 2],
      [200, 3],
      [240, 4],
      [400, 8],
    ]) {
      expect(levelGains(score, Math.max(0, 200 - score))).toEqual([0, award]);
      expect(attackingBand(score)).toEqual({ award, next: 120 + 40 * award });
    }
    expect(bottomFactor([H(2)], rule)).toBe(2);
    expect(bottomFactor([C(3), C(11)], rule)).toBe(2);
    expect(bottomFactor(pair(C(3)), rule)).toBe(2);
    expect(bottomFactor([...pair(D(5)), ...pair(D(7))], rule)).toBe(2);
    expect(bottomFactor([D(5), D(7), D(8)].flatMap(pair), rule)).toBe(2);
    expect(bottomFactor([D(5), D(9), D(10)].flatMap(pair), rule)).toBe(2);
  });
  it('counts the final trick once and multiplies buried points only on a successful away capture', () => {
    const earlier = trick(moves([D(13)], [D(10)], [D(5)], [S(4)]), 3);
    const final = moves(pair(C(3)), pair(C(10)), pair(C(8)), pair(C(12)));
    const t = table({
      history: [earlier, trick(final, 3)],
      buried: [H(5), H(10), H(4), H(7), H(2), C(4), C(2), C(11)],
    });
    expect(scores(t).own).toEqual([0, 0, 0, 45]);
    expect(settle(t)).toMatchObject({
      taken: 45,
      base: 15,
      factor: 2,
      bonus: 30,
      score: 75,
      nextDealer: 0,
      winnerSide: 0,
      award: 1,
      promoted: [7, 6],
    });
    const keep = table({ ...t, history: [earlier, trick(final, 2)] });
    expect(settle(keep)).toMatchObject({
      taken: 25,
      base: 15,
      factor: 0,
      bonus: 0,
      score: 25,
      nextDealer: 0,
      winnerSide: 0,
      homeTaken: 20,
      award: 1,
      promoted: [7, 6],
    });
  });
  it('at exactly 80 passes the bank clockwise. Below 80 even the same seat stays', () => {
    const tens = pack()
      .filter((c) => points(c) === 10)
      .slice(0, 8);
    for (const dealer of [0, 1, 2, 3])
      for (const got of [70, 80]) {
        const away = clockwise(dealer);
        const t = table({
          levels: [5, 10],
          dealer,
          history: [trick(moves(tens.slice(0, got / 10)), away), trick(moves([C(2)]), dealer)],
        });
        const outcome = settle(t);
        const next = got === 80 ? away : dealer;
        expect(outcome.nextDealer).toBe(next);
        expect(outcome.winnerSide).toBe(side(next));
        expect(outcome.promoted[1 - side(next)]).toBe(t.levels[1 - side(next)]);
        const fresh = newRound({ ...t, phase: 'end', result: outcome });
        expect(fresh).toMatchObject({
          round: 3,
          starter: next,
          dealer: next,
          level: outcome.promoted[side(next)],
          levels: outcome.promoted,
          crew: t.crew,
        });
      }
  });
  // Build the two physical point piles independently. Everything not picked up
  // stays buried. The final trick carries no points, so only its winner changes.
  function scored(dealer: number, home: number, away: number, awayTakesLast = false, rank = 6) {
    const deck = pack()
      .filter(points)
      .sort((a, b) => points(b) - points(a));
    const take = (total: number) => {
      const cards: number[] = [];
      while (total > 0) {
        const next = deck.findIndex((c) => points(c) <= total);
        if (next < 0) throw new Error('invalid test pile');
        const [c] = deck.splice(next, 1);
        total -= points(c);
        cards.push(c);
      }
      return cards;
    };
    const homeCards = take(home),
      awayCards = take(away);
    const partner = (dealer + 2) % 4,
      challenger = clockwise(dealer);
    const distributed = (seat: number, cards: number[]) => trick([{ seat, cards }], seat);
    return table({
      level: rank,
      levels: [rank, rank],
      starter: dealer,
      dealer,
      buried: deck,
      history: [
        distributed(dealer, homeCards.slice(0, 4)),
        distributed(partner, homeCards.slice(4)),
        distributed(challenger, awayCards),
        trick(moves([C(3)], [C(4)], [C(7)], [C(8)]), awayTakesLast ? challenger : dealer),
      ],
    });
  }
  it.each([0, 1, 2, 3])('counts both defenders and starts at the new rank for dealer %i', (dealer) => {
    for (const [earned, away, award] of [
      [75, 75, 1],
      [80, 70, 1],
      [100, 70, 1],
      [115, 70, 1],
      [120, 70, 2],
      [135, 60, 2],
      [140, 60, 3],
      [155, 40, 3],
      [160, 40, 4],
      [180, 20, 5],
      [200, 0, 6],
    ]) {
      const t = scored(dealer, earned, away, false, 2);
      const r = settle(t);
      expect(r).toMatchObject({ homeTaken: earned, score: away, nextDealer: dealer, gained: award, award });
      expect(r.promoted[side(dealer)]).toBe(2 + award);
      expect(r.promoted[1 - side(dealer)]).toBe(2);
      expect(r.coins).toBe(side(dealer) === 0 ? 90 + award * 35 : 15);
      const next = newRound({ ...t, phase: 'end', result: r });
      expect(next).toMatchObject({ dealer, level: 2 + award, levels: r.promoted });
    }
  });
  it('does not let a buried card, throw penalty or bank transfer change the defenders’ actual pile', () => {
    const t = scored(0, 115, 70);
    expect(settle(t)).toMatchObject({ homeTaken: 115, base: 15, bonus: 0, gained: 1 });
    expect(settle(scored(0, 115, 70, true))).toMatchObject({
      homeTaken: 115,
      score: 100,
      bonus: 30,
      nextDealer: 1,
      promoted: [6, 6],
    });
    expect(settle({ ...scored(0, 120, 70), penalties: [10, 0, 0, 0] })).toMatchObject({
      homeTaken: 120,
      score: 80,
      nextDealer: 1,
      promoted: [6, 6],
    });
    expect(settle({ ...scored(0, 120, 80), penalties: [0, 10, 0, 0] })).toMatchObject({
      homeTaken: 120,
      score: 70,
      nextDealer: 0,
      promoted: [8, 6],
    });
    for (const [away, steps] of [
      [80, 0],
      [100, 0],
      [115, 0],
      [120, 1],
      [140, 1],
      [160, 2],
      [200, 3],
    ]) {
      expect(settle(scored(0, 200 - away, away, true, 2))).toMatchObject({
        score: away,
        nextDealer: 1,
        promoted: [2, 2 + steps],
        gained: steps,
      });
    }
  });
  it('stops at 2 when defending A, jumps from 2 and stops at K until a separate defense', () => {
    for (const [level, resulting, gained, complete] of [
      [14, 2, 1, false],
      [2, 5, 3, false],
      [10, 13, 3, false],
      [11, 13, 2, false],
      [12, 13, 1, false],
      [13, 13, 1, true],
    ] as const) {
      const t = scored(0, 140, 60, false, level);
      const result = settle(t);
      expect(result).toMatchObject({ nextDealer: 0, promoted: [resulting, level], gained, complete });
      if (!complete) expect(newRound({ ...t, phase: 'end', result }).level).toBe(resulting);
    }
  });
  it('uses the new rule on unfinished 3.6.1 logs, but never re-scores a settled log', () => {
    // The same legal deal, saved after the last trick on 3.6.1. This also
    // drives the touch test, independent of future changes to AI move choices.
    const s = restore(lastTrick361 as RecordBook)!;
    expect(s.table).toMatchObject({ dealer: 3, phase: 'review', levels: [6, 6] });
    const fresh = advance(s, []);
    expect(fresh.table.result).toMatchObject({ homeTaken: 140, score: 60, gained: 3, promoted: [6, 9] });
    expect(restore(fresh.book)?.table.result).toEqual(fresh.table.result);
    const historical = restore({ ...fresh.book, settledBy: undefined })!;
    expect(historical.table.result).toMatchObject({ score: 60, gained: 1, promoted: [6, 7] });
    expect(start(historical.table).table.level).toBe(7);
    expect(start(fresh.table).table.level).toBe(9);
    expect(restore({ ...s.book, settledBy: 'collected' })).toBeNull();
  });
  it('must defend A and K. Both sides can jump from 2, but never over K', () => {
    expect(promote(14, 3, true)).toEqual({ level: 2, finished: false, gained: 1 });
    expect(promote(2, 3, true)).toEqual({ level: 5, finished: false, gained: 3 });
    expect(promote(11, 9, true)).toEqual({ level: 13, finished: false, gained: 2 });
    expect(promote(12, 3, false)).toEqual({ level: 13, finished: false, gained: 1 });
    expect(promote(13, 1, true)).toEqual({ level: 13, finished: true, gained: 1 });
    expect(promote(2, 3, false)).toEqual({ level: 5, finished: false, gained: 3 });
    expect(promote(2, 3, false, 'previous')).toEqual({ level: 2, finished: false, gained: 0 });
    for (const lv of [14, 13]) {
      expect(promote(lv, 7, false)).toEqual({ level: lv, finished: false, gained: 0 });
      const t = table({
        levels: [6, lv],
        history: [trick(moves(pack().filter((c) => points(c) === 10)), 3)],
      });
      expect(settle(t)).toMatchObject({ nextDealer: 1, award: 2, promoted: [6, lv], complete: false });
    }
    const end = table({ dealer: 2, levels: [13, 2], history: [trick(moves([H(2)]), 0)] });
    const outcome = settle(end);
    expect(outcome).toMatchObject({ complete: true, winnerSide: 0, nextDealer: 2 });
    expect(newRound({ ...end, phase: 'end', result: outcome })).toMatchObject({
      round: 1,
      levels: [14, 14],
      dealer: -1,
    });
  });
});

describe('Red five · clear hand, replay and computer players', () => {
  it('groups ascending side suits, puts every trump at the right and keeps physical pairs together', () => {
    const unsorted = [
      S(14),
      D(2),
      C(11),
      H(12),
      H(3),
      D(13),
      H(5),
      53,
      S(6),
      S(2),
      C(6),
      52,
      S(3),
      C(2),
      D(6),
    ];
    expect(order(unsorted, rule)).toEqual([
      H(3),
      H(12),
      C(2),
      C(11),
      D(2),
      D(13),
      S(2),
      S(3),
      S(14),
      D(6),
      C(6),
      S(6),
      52,
      53,
      H(5),
    ]);
    for (const level of levels)
      for (const main of [0, 1, 2, 3]) {
        const r = { main, level };
        const deck = order(pack(), r);
        expect(deck.slice(-2)).toEqual(pair(H(5)));
        for (let i = 1; i < deck.length; i++)
          if (kind(deck[i], r) === kind(deck[i - 1], r)) {
            if (kind(deck[i], r) === trump)
              expect(strength(deck[i], r)).toBeGreaterThanOrEqual(strength(deck[i - 1], r));
            else expect(rank(deck[i])).toBeGreaterThanOrEqual(rank(deck[i - 1]));
          }
        for (const n of [0, 1, 9, 16, 25, 33]) {
          const hand = deck
            .filter((_, i) => i % 4 < 2)
            .slice(-n || deck.length)
            .reverse();
          const rows = handRows(hand, r);
          expect(rows.flat()).toEqual(order(hand, r));
          if (rows.length === 2) expect(face(rows[0].at(-1)!)).not.toBe(face(rows[1][0]));
        }
      }
  });
  it('restores the exact pending declaration and draft. Rejects invalid decks, roles and moves', () => {
    const t = drawToOffer(begin([H(14)]));
    const b = {
      deck: [H(14), ...t.stock, ...t.kitty],
      round: 1,
      starter: 0,
      crew: t.crew,
      levels: t.levels,
      log: [[]],
      draft: [H(14)],
    };
    expect(restore(b)).toEqual({ book: b, table: t });
    expect(restore({ ...b, draft: [S(14)] })?.book.draft).toBeUndefined();
    expect(restore({ ...b, deck: [b.deck[1], ...b.deck.slice(1)] })).toBeNull();
    expect(restore({ ...b, log: [[], [D(14)]] })).toBeNull();
    expect(restore({ ...b, log: Array(235).fill([]) })).toBeNull();
    expect(restore({ ...b, round: 0 })).toBeNull();
    expect(restore({ ...b, levels: [2, 2] })).toBeNull();
    expect(restore({ ...b, crew: [1, 1, 2, 3] })).toBeNull();
    expect(restore({ ...b, starter: 9 })).toBeNull();
    expect(restore({ ...b, log: [[H(14)]] })).toBeNull();
  });
  it('replays 64 mixed difficulty hands with no hidden cards informing a decision, lost cards or stalls', () => {
    let seed = 765;
    const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    let session = start(undefined, rng);
    for (let n = 0; n < 64; n++) {
      let steps = 0;
      while (session.table.phase !== 'end') {
        const t = session.table;
        if (++steps > 234) throw Error('stalled on ' + t.phase);
        if (t.phase === 'redeal') {
          session = start(t, rng);
          steps = 0;
          continue;
        }
        const move = advice(t, (['easy', 'medium', 'hard'] as const)[(n + t.turn) % 3], 0, rng);
        if ((t.phase === 'play' && steps % 17 === 0) || t.phase === 'bid') {
          const visible = {
            ...t,
            stock: [],
            kitty: [],
            hands: t.hands.map((h, i) => (i === t.turn ? h : [])),
            buried: t.turn === t.dealer ? t.buried : [],
          };
          expect(advice(visible, 'hard', 0, () => 0.2)).toEqual(advice(t, 'hard', 0, () => 0.2));
        }
        if (n < 2 && steps % 11 === 0)
          expect(restore(JSON.parse(JSON.stringify(session.book)))).toEqual(session);
        session = advance(session, move);
      }
      const t = session.table;
      expect(t.hands.flat()).toHaveLength(0);
      const pile = t.history.flatMap((h) => h.plays.flatMap((p) => p.cards)).concat(t.buried);
      expect(pile).toHaveLength(108);
      expect(new Set(pile).size).toBe(108);
      expect(pile.filter(red).map(face)).toEqual([3, 3]);
      expect(sum(scores(t).piles.flat()) + sum(t.buried)).toBe(200);
      expect(restore(session.book)?.table.result).toEqual(t.result);
      session = start(t, rng);
      if (!t.result!.complete)
        expect(session.table).toMatchObject({ levels: t.result!.promoted, starter: t.result!.nextDealer });
    }
  });
});
