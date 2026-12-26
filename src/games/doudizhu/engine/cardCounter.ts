import { ALL_RANKS, type Card, type Rank } from './types';

export interface CardCounter {
  /** Number of unseen cards remaining (outside myHand and playedCards) for each rank */
  readonly remaining: Record<Rank, number>;
  readonly totalUnseen: number;
  hasUnseenRocket(): boolean;
  unseenBombCandidates(): Rank[];
  isHighestUnseenSingle(rank: Rank): boolean;
  isHighestUnseenPair(rank: Rank): boolean;
  isHighestUnseenTriple(rank: Rank): boolean;
  isHighestUnseenBomb(rank: Rank): boolean;
  countHigherUnseen(rank: Rank, minCopies: number): number;
  unseenCardsList(): Rank[];
}

export function buildCardCounter(myHand: Card[], playedCards: Card[]): CardCounter {
  const remaining = {} as Record<Rank, number>;
  for (const r of ALL_RANKS) {
    remaining[r] = r >= 16 ? 1 : 4;
  }
  for (const c of myHand) {
    remaining[c.rank] = Math.max(0, remaining[c.rank] - 1);
  }
  for (const c of playedCards) {
    remaining[c.rank] = Math.max(0, remaining[c.rank] - 1);
  }

  let totalUnseen = 0;
  for (const r of ALL_RANKS) {
    totalUnseen += remaining[r];
  }

  const hasUnseenRocket = () => remaining[16] >= 1 && remaining[17] >= 1;

  const unseenBombCandidates = (): Rank[] => {
    const res: Rank[] = [];
    for (const r of ALL_RANKS) {
      if (r <= 15 && remaining[r] === 4) {
        res.push(r);
      }
    }
    return res;
  };

  const countHigherUnseen = (rank: Rank, minCopies: number): number => {
    let count = 0;
    for (const r of ALL_RANKS) {
      if (r > rank && remaining[r] >= minCopies) {
        count++;
      }
    }
    return count;
  };

  return {
    remaining,
    totalUnseen,
    hasUnseenRocket,
    unseenBombCandidates,
    isHighestUnseenSingle: (rank: Rank) => countHigherUnseen(rank, 1) === 0,
    isHighestUnseenPair: (rank: Rank) => countHigherUnseen(rank, 2) === 0,
    isHighestUnseenTriple: (rank: Rank) => countHigherUnseen(rank, 3) === 0,
    isHighestUnseenBomb: (rank: Rank) => {
      if (hasUnseenRocket()) return false;
      for (const r of ALL_RANKS) {
        if (r > rank && r <= 15 && remaining[r] === 4) return false;
      }
      return true;
    },
    countHigherUnseen,
    unseenCardsList: () => {
      const list: Rank[] = [];
      for (const r of ALL_RANKS) {
        for (let i = 0; i < remaining[r]; i++) list.push(r);
      }
      return list;
    },
  };
}
