// Each copy keeps its own ID (0..107). Printing, trick strength and team
// progression have different orders. Do not use hand order to decide a trick.
export const suits = ['♥', '♦', '♠', '♣'];
export const colors = ['红桃', '方块', '黑桃', '梅花', '主牌'];
export const seats = ['我', '左家', '对家', '右家'];
export const levels = [14, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
export const levelName = (n: number) => ({ 11: 'J', 12: 'Q', 13: 'K', 14: 'A' })[n] ?? String(n);
export const trump = 4;
export const face = (id: number) => id % 54;
export const suit = (id: number) => Math.floor(face(id) / 13);
export const rank = (id: number) => (face(id) >= 52 ? face(id) - 37 : (face(id) % 13) + 2);
export const red = (id: number) => face(id) === 3;
export const nameOf = (id: number) =>
  face(id) >= 52 ? (face(id) === 53 ? '大王' : '小王') : suits[suit(id)] + levelName(rank(id));
export const points = (id: number) => (rank(id) === 5 ? 5 : [10, 13].includes(rank(id)) ? 10 : 0);
export const sum = (cards: number[]) => cards.reduce((total, i) => total + points(i), 0);
export const pack = () => Array.from({ length: 108 }, (_, i) => i);
export type Treaty = { main: number; level: number };
export function special(id: number, r: Treaty) {
  if (red(id)) return 5;
  if (face(id) >= 52) return face(id) === 53 ? 4 : 3;
  if (rank(id) === r.level) return suit(id) === r.main ? 2 : 1;
  return 0;
}
export function kind(id: number, r: Treaty) {
  return special(id, r) || suit(id) === r.main ? trump : suit(id);
}
export function strength(id: number, r: Treaty) {
  const big = special(id, r);
  return big ? 14 + big : rank(id);
}
export const canCut = (id: number, r: Treaty) => kind(id, r) === trump;
export function mark(id: number, r: Treaty) {
  if (red(id)) return '红五';
  if (face(id) >= 52) return '王';
  if (rank(id) === r.level) return r.main < 0 ? '级牌' : suit(id) === r.main ? '正级' : '副级';
  return suit(id) === r.main ? '主' : '';
}
export function compare(a: number, b: number, r: Treaty) {
  return kind(a, r) - kind(b, r) || strength(a, r) - strength(b, r) || face(a) - face(b) || a - b;
}
// Alternate black and red side suits. All trumps occupy their own group,
// including both ♥5s after the big jokers, also when hearts are not trump.
const suitOrder = [1, 3, 0, 2, 4];
export const order = (ids: number[], r: Treaty) =>
  [...ids].sort((a, b) => suitOrder[kind(a, r)] - suitOrder[kind(b, r)] || compare(a, b, r));
export const minus = (hand: number[], ids: number[]) => hand.filter((x) => !ids.includes(x));
export const owns = (hand: number[], ids: number[]) =>
  new Set(ids).size === ids.length && ids.every((x) => hand.includes(x));
export type Play = { seat: number; cards: number[] };
export type Pattern = 'single' | 'pair' | 'train' | 'throw';
export const terms = { single: '单张', pair: '对子', train: '拖拉机', throw: '甩牌' } as const;

export function groups(ids: number[], r: Treaty) {
  const blocks: number[][] = [];
  for (const id of [...ids].sort((a, b) => compare(a, b, r))) {
    const prev = blocks.at(-1);
    if (prev && face(prev[0]) === face(id)) prev.push(id);
    else blocks.push([id]);
  }
  return blocks;
}
// Skip every rank removed from this suit, including ♥5. When playing
// hearts at level 5, ♥5 stays on top so the main-level rung is vacant.
export function nextPower(id: number, r: Treaty) {
  const k = kind(id, r);
  let v = strength(id, r) + 1;
  const s = k === trump ? r.main : k;
  while (v <= 14) {
    const raw = 13 * s + v - 2;
    if (!special(raw, r) && kind(raw, r) === k) break;
    v++;
  }
  if (k === trump && v === 16 && r.main === 0 && r.level === 5) v++;
  return v;
}
export function pairRuns(blocks: number[][], r: Treaty) {
  // Several different off-suit level pairs can occupy the same rung.
  // They are alternatives, never adjacent pairs themselves.
  const chains: number[][][] = [];
  for (const p of blocks) {
    if (p.length !== 2) continue;
    const last = chains.at(-1);
    const prior = last?.at(-1)?.[0];
    if (last && prior != null && kind(p[0], r) === kind(prior, r)) {
      if (nextPower(prior, r) === strength(p[0], r)) {
        last.push(p);
        continue;
      }
      if (strength(prior, r) === strength(p[0], r)) {
        chains.push([...last.slice(0, -1), p]);
        continue;
      }
    }
    chains.push([p]);
  }
  return chains;
}
export function shape(ids: number[], r: Treaty) {
  const blocks = groups(ids, r);
  const runs = pairRuns(blocks, r);
  const pairs = blocks.filter((x) => x.length === 2).length;
  const train = runs.reduce((n, g) => Math.max(n, g.length), 0);
  const form: Pattern =
    ids.length === 1
      ? 'single'
      : ids.length === 2 && pairs === 1
        ? 'pair'
        : train > 1 && train * 2 === ids.length
          ? 'train'
          : 'throw';
  return { form, blocks, pairs, train };
}
export function uniform(ids: number[], r: Treaty) {
  return ids.length > 0 && ids.every((x) => kind(x, r) === kind(ids[0], r));
}

// Unpack a throw into distinct trains, pairs and singles, longest first.
// A second equal-strength level pair must not be counted in two trains.
function components(ids: number[], r: Treaty) {
  const blocks = groups(ids, r);
  let pairs = blocks.filter((b) => b.length === 2);
  const parts: number[][] = [];
  while (pairs.length) {
    const chain = pairRuns(pairs, r).sort((a, b) => b.length - a.length)[0];
    parts.push(chain.flat());
    pairs = pairs.filter((p) => !chain.includes(p));
  }
  return parts.concat(blocks.filter((b) => b.length === 1));
}
export function bottomFactor(lead: number[], r: Treaty, legacy = false) {
  if (!legacy) return 2;
  if (lead.length === 1) return 2;
  const n = shape(lead, r).train;
  return n ? 2 * (n + 1) : 3;
}
export function throwFailure(ids: number[], others: number[][], r: Treaty) {
  if (shape(ids, r).form !== 'throw') return null;
  const k = kind(ids[0], r);
  const parts = components(ids, r).sort(
    (a, b) => strength(a[0], r) - strength(b[0], r) || a.length - b.length,
  );
  for (const part of parts) {
    const low = strength(part[0], r);
    for (const h of others) {
      const higher = h.filter((c) => kind(c, r) === k && strength(c, r) > low);
      if (part.length === 1 ? higher.length > 0 : shape(higher, r).train * 2 >= part.length) return part;
    }
  }
  return null;
}
// Same-suit comparisons and legacy cuts match structure. A void in the led
// suit is checked by checkPlay(). One trump among mixed fillers cannot win.
function powerOf(lead: number[], cards: number[], r: Treaty) {
  if (!uniform(cards, r) || cards.length !== lead.length) return -1;
  if (lead.length === 1) return strength(cards[0], r);
  const pattern = shape(lead, r);
  const match = shape(cards, r);
  if (pattern.form !== 'throw') {
    return pattern.form === match.form ? strength(match.blocks.at(-1)![0], r) : -1;
  }
  // Only the largest unit counts for an overtrump. A matching throw
  // does not have to reproduce the numerical gaps between side cards.
  const parts = components(lead, r);
  const large = parts[0].length;
  if (large === 1) return Math.max(...cards.map((id) => strength(id, r)));
  const units = parts.filter((part) => part.length > 1).map((part) => part.length / 2);
  const sizes = components(cards, r)
    .filter((part) => part.length > 1)
    .map((part) => part.length / 2);
  const filled = fitRuns(sizes, units);
  if (units.some((n, i) => filled[i] < n)) return -1;
  // Try the strongest available tractor/pair that still leaves enough
  // matching pairs to cover the other units of the throw.
  let best = -1;
  for (const chain of pairRuns(match.blocks, r)) {
    for (let i = chain.length; i >= units[0]; i--) {
      const high = strength(chain[i - 1][0], r);
      if (high <= best) continue;
      const rest = minus(cards, chain.slice(i - units[0], i).flat());
      const spare = components(rest, r)
        .filter((p) => p.length > 1)
        .map((p) => p.length / 2);
      const need = units.slice(1);
      const have = fitRuns(spare, need);
      if (need.every((n, j) => have[j] === n)) best = high;
    }
  }
  return best;
}
export function beats(lead: Play, current: Play, reply: Play, r: Treaty, legacy = false, oldCuts = false) {
  if (!reply.cards.length) return false;
  const color = kind(reply.cards[0], r),
    led = kind(lead.cards[0], r);
  if (!legacy && led !== trump && color === trump) {
    if (reply.cards.length !== lead.cards.length || !reply.cards.every((c) => canCut(c, r))) return false;
    if (!current.cards.every((c) => canCut(c, r))) return true;
    // A void may cut with loose trumps, but a real pair beats two
    // unrelated trumps on a pair lead, even when one of them is ♥5.
    if (!oldCuts && lead.cards.length === 2 && face(lead.cards[0]) === face(lead.cards[1])) {
      const pair = (p: Play) => face(p.cards[0]) === face(p.cards[1]);
      if (pair(reply) !== pair(current)) return pair(reply);
    }
    const powers = (p: Play) => p.cards.map((c) => strength(c, r)).sort((a, b) => b - a);
    const a = powers(reply),
      b = powers(current);
    const index = a.findIndex((v, i) => v !== b[i]);
    return index >= 0 && a[index] > b[index];
  }
  if (color !== led && color !== trump) return false;
  const value = powerOf(lead.cards, reply.cards, r);
  if (value < 0) return false;
  if (kind(current.cards[0], r) !== color) return color === trump;
  return value > powerOf(lead.cards, current.cards, r);
}
export function highPlay(trick: Play[], r: Treaty, legacy = false, oldCuts = false) {
  if (!trick.length) return null;
  return trick.slice(1).reduce((best, p) => (beats(trick[0], best, p, r, legacy, oldCuts) ? p : best), trick[0]);
}

// Match required tractors longest first. If there is no complete train,
// use the longest available part and still supply as many pairs as held.
function fitRuns(sizes: number[], wants: number[]) {
  const left = [...sizes];
  return wants.map((n) => {
    left.sort((a, b) => a - b);
    const fit = left.findIndex((v) => v >= n);
    const i = fit < 0 ? left.length - 1 : fit;
    if (i < 0) return 0;
    const take = Math.min(n, left[i]);
    left[i] -= take;
    return take;
  });
}
export function obligations(hand: number[], lead: number[], r: Treaty) {
  const k = kind(lead[0], r);
  const pool = hand.filter((c) => kind(c, r) === k);
  const intent = shape(lead, r);
  const owned = intent.pairs ? shape(pool, r) : null;
  const wants =
    intent.train < 2
      ? []
      : components(lead, r)
          .filter((p) => p.length >= 4)
          .map((p) => p.length / 2);
  const runs =
    wants.length > 1
      ? fitRuns(
          components(pool, r)
            .filter((p) => p.length >= 4)
            .map((p) => p.length / 2),
          wants,
        )
      : [];
  return {
    k,
    pool,
    total: lead.length,
    count: Math.min(pool.length, lead.length),
    pairs: Math.min(intent.pairs, owned?.pairs ?? 0),
    train: Math.min(intent.train, owned?.train ?? 0),
    wants,
    runs,
  };
}
export function checkPlay(hand: number[], trick: Play[], ids: number[], r: Treaty) {
  if (!ids.length || !owns(hand, ids)) return '请从手牌中选牌';
  if (!trick.length) return uniform(ids, r) ? '' : '首出须为同一门，主牌算一门';
  const lead = trick[0].cards;
  if (ids.length !== lead.length) return '本墩要跟 ' + lead.length + ' 张牌';
  const req = obligations(hand, lead, r);
  const own = ids.filter((c) => kind(c, r) === req.k);
  if (own.length !== req.count) return '先跟足 ' + req.count + ' 张' + colors[req.k];
  if (req.pairs && own.length < req.pool.length) {
    const answer = shape(own, r);
    if (answer.pairs < req.pairs) return '有对跟对，至少出 ' + req.pairs + ' 对';
    if (req.train >= 2 && answer.train < req.train) return '需跟 ' + req.train + ' 连对的拖拉机';
    if (req.runs.length) {
      const got = fitRuns(
        components(own, r)
          .filter((p) => p.length >= 4)
          .map((p) => p.length / 2),
        req.wants,
      );
      if (req.runs.some((v, i) => v > got[i])) return '先跟齐能跟的拖拉机';
    }
  }
  return '';
}

export const takeoverScore = 80;
export type Scoring = 'collected' | 'previous';

// Use only the point cards won in tricks by the two defenders. The kitty
// and failed throws affect the challengers' total, never this pile.
export function defendingBand(taken: number, away: number) {
  if (taken < takeoverScore && away >= takeoverScore) {
    // Catching an opposing ♥5 can retain the bank even after conceding 80.
    // The one-step minimum only applies when both scores are below 80.
    return { award: 0, next: takeoverScore };
  }
  if (taken < 120) return { award: 1, next: 120 };
  const extra = Math.floor((taken - 120) / 20);
  return { award: 2 + extra, next: 140 + extra * 20 };
}
export function attackingBand(score: number) {
  const award = Math.max(0, Math.floor((score - takeoverScore) / 40));
  return { award, next: score < takeoverScore ? takeoverScore : takeoverScore + (award + 1) * 40 };
}

// Determine who holds the bank first. Only that side can earn steps.
export function levelGains(away: number, homeTaken: number, keep = away < takeoverScore): [number, number] {
  return keep ? [defendingBand(homeTaken, away).award, 0] : [0, attackingBand(away).award];
}

// Completed logs from before 3.6.2 retain their settled ranks and reward.
export function previousGains(score: number, keep: boolean) {
  if (!keep) return attackingBand(score).award;
  if (score <= 0) return 3 + Math.ceil(-score / 40);
  return score < 40 ? 2 : score < takeoverScore ? 1 : 0;
}

export function promote(old: number, win: number, defending: boolean, scoring: Scoring = 'collected') {
  const pos = levels.indexOf(old);
  // A must be defended to reach 2. Once at 2, multi-step promotions are
  // legal until K. K must be defended in a later hand to finish the match.
  const mustDefend = old === 14 || old === 13 || (old === 2 && scoring === 'previous');
  let next = pos;
  if (defending || !mustDefend) {
    for (let i = 0; i < win && next < levels.length; i++) {
      next++;
      if (levels[next] === 2 || levels[next] === 13) break;
    }
  }
  return {
    level: levels[Math.min(next, levels.length - 1)],
    finished: next === levels.length,
    gained: next - pos,
  };
}
