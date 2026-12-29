import type { Card, Combo, Rank, Suit } from '../doudizhu/engine/types';
import { analyzeCombo } from '../doudizhu/engine/combo';

export const ranks = '3456789TJQKA2xy';
export const face = (rank: string) =>
  rank === 'T' ? '10' : rank === 'x' ? '小王' : rank === 'y' ? '大王' : rank;
export function cards(hand: string): Card[] {
  const seen: Record<string, number> = {};
  const suits: Suit[] = ['spade', 'heart', 'club', 'diamond'];
  return [...hand].map((c) => {
    const rank = (ranks.indexOf(c) + 3) as Rank;
    const copy = seen[c] ?? 0;
    seen[c] = copy + 1;
    if (rank < 3 || copy >= (rank > 15 ? 1 : 4)) throw Error('无效手牌');
    return { id: c + copy, rank, suit: rank > 15 ? 'joker' : suits[copy] };
  });
}
export type Deal = { name: string; hands: string[]; limit: number };
export type Finish = { hands: string[]; turn: number; lead: number; target: Combo | null; left: number };
export type Option = { take: string; combo: Combo | null };
export function begin(deal: Deal): Finish {
  cards(deal.hands.join(''));
  return { hands: deal.hands, turn: 0, lead: 0, target: null, left: deal.limit };
}
export function step(s: Finish, play: Option): Finish {
  const hands = [...s.hands],
    turn = (s.turn + 1) % 3;
  for (const rank of play.take) hands[s.turn] = hands[s.turn].replace(rank, '');
  const lead = play.take ? s.turn : s.lead;
  return {
    hands,
    turn,
    lead,
    target: turn === lead ? null : (play.combo ?? s.target),
    left: s.left - Number(s.turn === 0 && !!play.take),
  };
}
const comboId = (c: Combo | null) => (c ? [c.type, c.mainRank, c.chainLen].join('-') : '');
export function makeEndgame() {
  const answers = new Map<string, boolean>(),
    options = new Map<string, Option[]>();
  // Equal ranks are interchangeable. Every nonempty subset is checked by the normal table rules.
  function moves(s: Finish) {
    const hand = s.hands[s.turn],
      key = hand + '/' + comboId(s.target);
    const cached = options.get(key);
    if (cached) return cached;
    const subs = new Set<string>(['']);
    for (const c of hand) for (const p of [...subs]) subs.add(p + c);
    const result: Option[] = [];
    for (const take of subs) {
      if (!take) continue;
      const combo = analyzeCombo(cards(take), s.target);
      if (combo) result.push({ take, combo });
    }
    result.sort(
      (a, b) => b.take.length - a.take.length || (a.combo?.mainRank ?? 0) - (b.combo?.mainRank ?? 0),
    );
    if (s.target) result.push({ take: '', combo: null });
    options.set(key, result);
    return result;
  }
  function wins(s: Finish): boolean {
    if (!s.hands[0]) return true;
    if (!s.left || !s.hands[1] || !s.hands[2]) return false;
    const id = s.hands.join('/') + ':' + [s.left, s.turn, s.lead, comboId(s.target)].join('/');
    const cached = answers.get(id);
    if (cached !== undefined) return cached;
    // The two rivals cooperate and can also pass, even if they could beat the current play.
    const next = (m: Option) => wins(step(s, m));
    const result = s.turn === 0 ? moves(s).some(next) : moves(s).every(next);
    answers.set(id, result);
    return result;
  }
  const winning = (s: Finish) => moves(s).filter((option) => wins(step(s, option)));
  function reply(s: Finish) {
    // Among defences prefer going out, threatening a last card and forcing the player to yield.
    const score = (m: Option) => {
      const next = step(s, m);
      return !next.hands[s.turn]
        ? 1000
        : !m.take
          ? 0
          : m.take.length * 8 +
            (m.combo?.mainRank ?? 0) +
            (next.turn === 0 && !moves(next).some((o) => o.take) ? 20 : 0);
    };
    return [...moves(s)].sort((a, b) => score(b) - score(a))[0];
  }
  return { moves, wins, winning, reply };
}
