import { face, kind, order, trump, type Treaty } from './rules';

// Pick a break between suits where possible. Prefer a private line for
// trumps. On a 33-card pickup, never split two copies of the same card.
export function handRows(hand: number[], r: Treaty): number[][] {
  const cards = order(hand, r);
  const n = cards.length;
  if (!n) return [];
  if (n <= 12 || (n <= 16 && new Set(cards.map((c) => kind(c, r))).size <= 2)) return [cards];
  let best = Infinity,
    cut = 0;
  for (let i = 1; i < n; i++) {
    if (face(cards[i - 1]) === face(cards[i])) continue;
    const prev = kind(cards[i - 1], r),
      next = kind(cards[i], r);
    const biggest = Math.max(i, n - i);
    let score = Math.abs(i - (n - i));
    if (biggest > 17) score += (biggest - 17) * 3;
    if (biggest > 20) score += (biggest - 20) * 12;
    if (prev === next) score += prev === trump ? 70 : 42;
    else if (next === trump) score -= 9;
    if (score < best) {
      best = score;
      cut = i;
    }
  }
  return [cards.slice(0, cut), cards.slice(cut)];
}
