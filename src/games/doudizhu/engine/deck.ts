import type { Card, Rank, Suit } from './types';

const SUITS: readonly Exclude<Suit, 'joker'>[] = ['spade', 'heart', 'club', 'diamond'];
const SUIT_PREFIX: Record<Suit, string> = {
  spade: 'S',
  heart: 'H',
  club: 'C',
  diamond: 'D',
  joker: 'J',
};
const SUIT_ORDER: Record<Suit, number> = {
  spade: 0,
  heart: 1,
  club: 2,
  diamond: 3,
  joker: 4,
};

export const NORMAL_RANKS: readonly Rank[] = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
];

export function rankLabel(rank: Rank): string {
  switch (rank) {
    case 11:
      return 'J';
    case 12:
      return 'Q';
    case 13:
      return 'K';
    case 14:
      return 'A';
    case 15:
      return '2';
    case 16:
      return '小王';
    case 17:
      return '大王';
    default:
      return String(rank);
  }
}

export function rankShortLabel(rank: Rank): string {
  if (rank === 16) return '小';
  if (rank === 17) return '大';
  return rankLabel(rank);
}

export function suitSymbol(suit: Suit): string {
  switch (suit) {
    case 'spade':
      return '♠';
    case 'heart':
      return '♥';
    case 'club':
      return '♣';
    case 'diamond':
      return '♦';
    case 'joker':
      return '★';
  }
}

export function isRedCard(card: Card): boolean {
  return card.suit === 'heart' || card.suit === 'diamond' || card.rank === 17;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const rank of NORMAL_RANKS) {
    for (const suit of SUITS) {
      deck.push({
        id: `${SUIT_PREFIX[suit]}-${rank}`,
        rank,
        suit,
      });
    }
  }
  deck.push({ id: 'BJ-16', rank: 16, suit: 'joker' });
  deck.push({ id: 'RJ-17', rank: 17, suit: 'joker' });
  return deck;
}

export function shuffleDeck(deck: Card[], rng: () => number = Math.random): Card[] {
  const copy = deck.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function dealCards(rng: () => number = Math.random): {
  hands: [Card[], Card[], Card[]];
  bottomCards: Card[];
} {
  const shuffled = shuffleDeck(createDeck(), rng);
  return {
    hands: [
      sortCards(shuffled.slice(0, 17), 'rank'),
      sortCards(shuffled.slice(17, 34), 'rank'),
      sortCards(shuffled.slice(34, 51), 'rank'),
    ],
    bottomCards: sortCards(shuffled.slice(51, 54), 'rank'),
  };
}

export function countByRank(cards: Card[]): Map<Rank, number> {
  const map = new Map<Rank, number>();
  for (const card of cards) {
    map.set(card.rank, (map.get(card.rank) ?? 0) + 1);
  }
  return map;
}

export function groupByRank(cards: Card[]): Map<Rank, Card[]> {
  const map = new Map<Rank, Card[]>();
  for (const card of cards) {
    let bucket = map.get(card.rank);
    if (!bucket) {
      bucket = [];
      map.set(card.rank, bucket);
    }
    bucket.push(card);
  }
  return map;
}

export function sortCards(cards: Card[], mode: 'rank' | 'group' = 'rank'): Card[] {
  const copy = cards.slice();
  if (mode === 'rank') {
    return copy.sort((a, b) => {
      if (b.rank !== a.rank) return b.rank - a.rank;
      return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
    });
  }

  // Group mode: Rocket -> Bombs -> Triples -> Pairs -> Singles (descending rank)
  const counts = countByRank(copy);
  const hasRocket = (counts.get(16) ?? 0) === 1 && (counts.get(17) ?? 0) === 1;
  const bucketPriority = (rank: Rank): number => {
    if (hasRocket && (rank === 16 || rank === 17)) return 5;
    const c = counts.get(rank) ?? 0;
    if (c === 4) return 4;
    if (c === 3) return 3;
    if (c === 2) return 2;
    return 1;
  };
  return copy.sort((a, b) => {
    const pa = bucketPriority(a.rank);
    const pb = bucketPriority(b.rank);
    if (pb !== pa) return pb - pa;
    if (b.rank !== a.rank) return b.rank - a.rank;
    return SUIT_ORDER[a.suit] - SUIT_ORDER[b.suit];
  });
}
