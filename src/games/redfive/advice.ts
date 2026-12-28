import type { Difficulty } from '../doudizhu/engine/types';
import {
  beats,
  canCut,
  checkPlay,
  groups,
  highPlay,
  kind,
  minus,
  obligations,
  pack,
  pairRuns,
  points,
  rank,
  red,
  shape,
  strength,
  suit,
  sum,
  trump,
} from './rules';
import { bidName, bidOptions, side, type Table } from './game';

function sorted<T>(items: T[], weight: (v: T) => number) {
  return items
    .map((v) => ({ v, w: weight(v) }))
    .sort((a, b) => b.w - a.w)
    .map((x) => x.v);
}

// All decisions use only that seat's hand and public information. In
// particular a proposed throw never consults the other three hands.
function lead(t: Table, hand: number[], hard: boolean) {
  const blocks = groups(hand, t),
    choices = blocks.slice();
  const pairs = pairRuns(blocks, t);
  for (const run of pairs) if (run.length >= 2) choices.push(run.flat());
  const seen = new Set([
    ...hand,
    ...(t.turn === t.dealer ? t.buried : []),
    ...t.history.flatMap((h) => h.plays.flatMap((p) => p.cards)),
  ]);
  const rest = pack().filter((c) => !seen.has(c));
  const safe = (c: number) => !rest.some((x) => kind(c, t) === kind(x, t) && strength(x, t) > strength(c, t));
  if (hard && t.event !== 'fail') {
    for (let k = 0; k <= trump; k++) {
      const tops = blocks.filter((g) => kind(g[0], t) === k && safe(g[0])).flat();
      if (tops.length > 1 && shape(tops, t).form === 'throw') choices.push(tops);
    }
  }
  return sorted(choices, (g) => {
    const c = g[0],
      power = strength(c, t),
      main = kind(c, t) === trump;
    const clock = hand.length - g.length;
    const free = hard && safe(c);
    let score = (g.length - 1) * 9 + (main ? -4 : 1) + power * 0.31;
    if (free || power >= 14) score += 11;
    else score -= sum(g) * 1.3;
    // Save the top trump and some winners for the bottom when possible.
    if (hard && main && clock > 3) score -= power >= 17 ? 14 : 4;
    if (clock > 0 && clock <= 3) score -= power * 1.05 + (main ? 5 : 0);
    if (clock === 0) score += 100;
    if (
      hard &&
      g.length === 1 &&
      t.history.some(
        (h) =>
          kind(h.plays[0].cards[0], t) === kind(c, t) &&
          h.plays.some((p) => p.cards.some((x) => kind(x, t) !== kind(c, t))),
      )
    )
      score -= 7;
    return score;
  });
}
function follow(t: Table, hand: number[], hard: boolean) {
  const first = t.trick[0],
    req = obligations(hand, first.cards, t);
  const best = highPlay(t.trick, t)!;
  const partner = side(t.turn) === side(best.seat);
  const need = req.total;
  const choices: number[][] = [];
  const used = new Set<string>();
  function add(cards: number[]) {
    if (cards.length !== need) return;
    const key = cards
      .slice()
      .sort((a, b) => a - b)
      .join(',');
    if (used.has(key)) return;
    used.add(key);
    if (!checkPlay(hand, t.trick, cards, t)) choices.push(cards);
  }
  const feed = (c: number) => points(c) * 5 - strength(c, t);
  const cheap = (c: number) => -points(c) * 4 - strength(c, t) - (kind(c, t) === trump ? 8 : 0);
  const high = (c: number) => strength(c, t);
  const weights = [cheap, high, feed, (c: number) => -high(c)];
  const subset = req.pool.length >= need ? req.pool : minus(hand, req.pool);
  if (req.pool.length < need) {
    // A short suit must be exhausted before discarding. A full trump
    // combination only wins if this seat has none of the side suit.
    for (const w of weights) {
      const extra = sorted(subset, w);
      add(req.pool.concat(extra.slice(0, need - req.count)));
    }
  }
  const possible =
    req.pool.length >= need ? req.pool : req.pool.length === 0 ? hand.filter((c) => canCut(c, t)) : [];
  const blocks = groups(possible, t);
  if (need === 1) for (const c of possible) add([c]);
  else if (possible.length >= need) {
    if (!req.pool.length) {
      const ordered = possible.slice().sort((a, b) => strength(a, t) - strength(b, t));
      add(ordered.slice(0, need));
      add(ordered.slice(-need));
    }
    const runs = pairRuns(blocks, t),
      prefill: number[][] = [];
    const length = req.pool.length ? req.train : shape(first.cards, t).train;
    if (length >= 2) {
      for (const r of runs)
        for (let i = 0; i + length <= r.length; i++) prefill.push(r.slice(i, i + length).flat());
    } else if (length === 1) {
      prefill.push(...blocks.filter((b) => b.length === 2));
    } else prefill.push([]);
    for (const start of prefill) {
      if (start.length === need) {
        add(start);
        continue;
      }
      const pairs = req.pool.length ? req.pairs : shape(first.cards, t).pairs;
      const rest = minus(possible, start);
      for (const w of weights) {
        const withPairs = sorted(
          groups(rest, t).filter((d) => d.length === 2),
          (d) => w(d[0]),
        )
          .slice(0, Math.max(0, pairs - start.length / 2))
          .flat();
        const singles = sorted(minus(rest, withPairs), w);
        add([...start, ...withPairs, ...singles].slice(0, need));
      }
    }
    // Multiple independent tractors can require a combination neither
    // endpoint heuristic supplies. A 25-card hand has at most 12 pairs.
    if (!choices.length && req.pool.length >= need) {
      const pairs = blocks.filter((b) => b.length === 2);
      function visit(i: number, ids: number[]) {
        if (choices.length) return;
        if (ids.length === req.pairs * 2) {
          add(ids.concat(sorted(minus(possible, ids), cheap).slice(0, need - ids.length)));
          return;
        }
        for (let j = i; j < pairs.length; j++) visit(j + 1, ids.concat(pairs[j]));
      }
      visit(0, []);
    }
  }
  const pot = sum(t.trick.flatMap((p) => p.cards));
  const isLast = hand.length === need;
  return sorted(choices, (g) => {
    const win = beats(first, best, { seat: t.turn, cards: g }, t);
    const gain = win || partner,
      power = g.reduce((n, c) => n + high(c), 0);
    let score = -power * 0.58 + sum(g) * (gain ? 1.6 : -2.2);
    if (need === 2 && shape(first.cards, t).form === 'pair') {
      const defending = side(t.turn) === side(t.dealer);
      if (defending && g.filter(red).length === 1 && (!gain || t.trick.length < 3)) score -= 90;
      if (!defending && win && kind(g[0], t) === trump && shape(g, t).form === 'pair' &&
        t.trick.some(p => side(p.seat) === side(t.dealer) && p.cards.some(red))) score += 90;
    }
    if (win) score += partner ? -6 : isLast ? 80 : 12 + Math.min(28, pot * 1.5);
    if (win && !partner && g.some(red) && (isLast || pot >= 15)) score += 12;
    if (partner && !win && t.trick.length === 3) score += sum(g);
    if (hard) {
      const risk = t.trick.length < 3 && pot + sum(g) >= 15;
      if (win && risk && !partner) score += power * 1.15;
      if (win && !partner && !pot && !isLast && req.k !== trump && kind(g[0], t) === trump) score -= 9;
      for (const c of g) {
        if (!g.includes(c < 54 ? c + 54 : c - 54) && hand.includes(c < 54 ? c + 54 : c - 54)) score -= 3;
      }
    }
    return score;
  });
}

export function advice(t: Table, level: Difficulty = 'hard', cycle = 0, random = Math.random): number[] {
  const hand = t.hands[t.turn];
  const pick = <T>(items: T[]) =>
    items[(cycle + (level === 'easy' ? Math.floor(random() * Math.min(3, items.length)) : 0)) % items.length];
  switch (t.phase) {
    case 'bid': {
      const options = bidOptions(t);
      if (!options.length) return [];
      const power = (s: number) =>
        hand.reduce((n, c) => n + (suit(c) === s && rank(c) !== t.level ? 1 + rank(c) * 0.045 : 0), 0);
      const preferred = sorted(options, (cards) => power(suit(cards[0])) + cards.length * 2);
      const bid = preferred[0],
        action = bidName(t);
      if (action === '反主') {
        if (t.round === 1 && side(t.dealer) !== side(t.turn)) return bid;
        if (level === 'hard' && power(suit(bid[0])) + 1 < power(t.main)) return [];
      }
      // Decline an early, unsupported single occasionally. No future
      // card from the draw pile or another seat informs this decision.
      if (
        action === '亮主' &&
        bid.length === 1 &&
        hand.length < 10 &&
        !power(suit(bid[0])) &&
        random() < 0.52
      )
        return [];
      return bid;
    }
    case 'bury': {
      const keep = sorted(hand, (c) => {
        const k = kind(c, t);
        return red(c)
          ? -2000
          : (k === trump ? -120 : 0) -
              strength(c, t) -
              hand.filter((x) => kind(x, t) === k).length * 1.6 -
              (hand.includes(c < 54 ? c + 54 : c - 54) ? 18 : 0) -
              points(c) * (level === 'easy' ? 0 : 4);
      });
      const offset = cycle % 3;
      return keep.slice(0, 7).concat(keep[7 + offset]);
    }
    case 'play': {
      const moves = t.trick.length ? follow(t, hand, level === 'hard') : lead(t, hand, level === 'hard');
      if (!moves.length) throw new Error('No playable card for this trick');
      return pick(moves);
    }
    default:
      return [];
  }
}
