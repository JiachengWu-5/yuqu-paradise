import { countByRank, groupByRank, rankLabel, sortCards } from './deck';
import type { Card, Combo, ComboType, Rank } from './types';

export const COMBO_TYPE_LABEL: Record<ComboType, string> = {
  single: '单牌',
  pair: '对子',
  triple: '三张',
  triple_single: '三带一',
  triple_pair: '三带二',
  straight: '顺子',
  double_straight: '连对',
  airplane: '飞机',
  airplane_single: '飞机带单',
  airplane_pair: '飞机带对',
  quad_single: '四带二',
  quad_pair: '四带两对',
  bomb: '炸弹',
  rocket: '王炸',
};

const CANONICAL_PRIORITY: Record<ComboType, number> = {
  rocket: 14,
  bomb: 13,
  airplane: 12,
  airplane_pair: 11,
  airplane_single: 10,
  double_straight: 9,
  straight: 8,
  quad_pair: 7,
  quad_single: 6,
  triple_pair: 5,
  triple_single: 4,
  triple: 3,
  pair: 2,
  single: 1,
};

export function makeCombo(
  type: ComboType,
  mainRank: Rank,
  chainLen: number,
  cards: Card[],
): Combo {
  let label = COMBO_TYPE_LABEL[type];
  if (type === 'single' || type === 'pair' || type === 'bomb') {
    label = `${COMBO_TYPE_LABEL[type]} ${rankLabel(mainRank)}`;
  } else if (type === 'straight') {
    label = `${chainLen}连顺`;
  } else if (type === 'double_straight') {
    label = `${chainLen}连对`;
  } else if (
    type === 'airplane' ||
    type === 'airplane_single' ||
    type === 'airplane_pair'
  ) {
    label = `${chainLen}连${COMBO_TYPE_LABEL[type]}`;
  }
  return {
    type,
    mainRank,
    chainLen,
    cards: sortCards(cards, 'rank'),
    label,
  };
}

function isConsecutiveRanks(ranks: Rank[]): boolean {
  for (let i = 0; i < ranks.length; i++) {
    if (ranks[i] < 3 || ranks[i] > 14) return false;
    if (i > 0 && ranks[i] !== ranks[i - 1] + 1) return false;
  }
  return true;
}

/**
 * Returns ALL valid combo interpretations of the exact card set.
 * Handles ambiguous hands such as 333444555666 (pure 4-airplane vs 3-airplane + 3 singles).
 */
export function analyzeAllCombos(cards: Card[]): Combo[] {
  const n = cards.length;
  if (n === 0) return [];

  const counts = countByRank(cards);
  const entries = Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);
  const ranks = entries.map((e) => e[0]);
  const results: Combo[] = [];

  if (n === 1) {
    results.push(makeCombo('single', ranks[0], 1, cards));
    return results;
  }

  if (n === 2) {
    if (ranks.length === 1) {
      results.push(makeCombo('pair', ranks[0], 1, cards));
    } else if (counts.get(16) === 1 && counts.get(17) === 1) {
      results.push(makeCombo('rocket', 17, 1, cards));
    }
    return results;
  }

  if (n === 3) {
    if (ranks.length === 1) {
      results.push(makeCombo('triple', ranks[0], 1, cards));
    }
    return results;
  }

  if (n === 4) {
    if (ranks.length === 1) {
      results.push(makeCombo('bomb', ranks[0], 1, cards));
      return results;
    }
    if (ranks.length === 2) {
      const tripleEntry = entries.find(([, c]) => c === 3);
      if (tripleEntry) {
        results.push(makeCombo('triple_single', tripleEntry[0], 1, cards));
      }
    }
    return results;
  }

  // n >= 5
  // 1. Straight (5..12 consecutive singles, 3..A)
  if (n >= 5 && n <= 12 && ranks.length === n && isConsecutiveRanks(ranks)) {
    results.push(makeCombo('straight', ranks[ranks.length - 1], n, cards));
  }

  // 2. Triple with pair (n === 5)
  if (n === 5 && ranks.length === 2) {
    const tripleEntry = entries.find(([, c]) => c === 3);
    const pairEntry = entries.find(([, c]) => c === 2);
    if (tripleEntry && pairEntry) {
      results.push(makeCombo('triple_pair', tripleEntry[0], 1, cards));
    }
  }

  // 3. Double straight (n >= 6, even, all pairs, consecutive 3..A)
  if (
    n >= 6 &&
    n % 2 === 0 &&
    entries.every(([, c]) => c === 2) &&
    isConsecutiveRanks(ranks)
  ) {
    results.push(
      makeCombo('double_straight', ranks[ranks.length - 1], n / 2, cards),
    );
  }

  // 4. Quad with two singles (n === 6, 4 of r + 2 cards of rank !== r)
  if (n === 6) {
    for (const [r, c] of entries) {
      if (c === 4) {
        results.push(makeCombo('quad_single', r, 1, cards));
      }
    }
  }

  // 5. Quad with two pairs (n === 8, 4 of r + 2 distinct pairs of ranks !== r)
  if (n === 8) {
    for (const [r, c] of entries) {
      if (c === 4) {
        const rest = entries.filter(([k]) => k !== r);
        if (rest.length === 2 && rest.every(([, rc]) => rc === 2)) {
          results.push(makeCombo('quad_pair', r, 1, cards));
        }
      }
    }
  }

  // 6. Pure airplane (n >= 6, divisible by 3, all triples, consecutive 3..A)
  if (
    n >= 6 &&
    n % 3 === 0 &&
    entries.every(([, c]) => c === 3) &&
    isConsecutiveRanks(ranks)
  ) {
    results.push(makeCombo('airplane', ranks[ranks.length - 1], n / 3, cards));
  }

  // 7. Airplane with single wings (n === 4 * k, k >= 2)
  // Body = k consecutive ranks in 3..14 each with count >= 3.
  // Wings = remaining k cards whose ranks are NOT in the chosen body ranks
  // (e.g., 333444555666 -> body 4,5,6 + wings 3,3,3 is valid).
  if (n >= 8 && n % 4 === 0) {
    const k = n / 4;
    if (k >= 2) {
      for (let start = 3; start + k - 1 <= 14; start++) {
        let ok = true;
        let maxBody = start as Rank;
        for (let r = start; r < start + k; r++) {
          if ((counts.get(r as Rank) ?? 0) < 3) {
            ok = false;
            break;
          }
          maxBody = r as Rank;
        }
        if (!ok) continue;
        // Disallow keeping the 4th card of a body rank as a wing
        let bodyHasFourth = false;
        for (let r = start; r < start + k; r++) {
          if ((counts.get(r as Rank) ?? 0) > 3) {
            bodyHasFourth = true;
            break;
          }
        }
        if (bodyHasFourth) continue;
        results.push(makeCombo('airplane_single', maxBody, k, cards));
      }
    }
  }

  // 8. Airplane with pair wings (n === 5 * k, k >= 2)
  // Body = k consecutive ranks in 3..14 each with count === 3.
  // Wings = k distinct pairs of ranks NOT in the body.
  if (n >= 10 && n % 5 === 0) {
    const k = n / 5;
    if (k >= 2) {
      for (let start = 3; start + k - 1 <= 14; start++) {
        let ok = true;
        let maxBody = start as Rank;
        for (let r = start; r < start + k; r++) {
          if ((counts.get(r as Rank) ?? 0) !== 3) {
            ok = false;
            break;
          }
          maxBody = r as Rank;
        }
        if (!ok) continue;
        const wingEntries = entries.filter(([r]) => r < start || r >= start + k);
        if (
          wingEntries.length === k &&
          wingEntries.every(([, c]) => c === 2)
        ) {
          results.push(makeCombo('airplane_pair', maxBody, k, cards));
        }
      }
    }
  }

  return results;
}

export function canBeat(play: Combo, target: Combo): boolean {
  if (play.type === 'rocket') return true;
  if (target.type === 'rocket') return false;
  if (play.type === 'bomb') {
    if (target.type !== 'bomb') return true;
    return play.mainRank > target.mainRank;
  }
  if (target.type === 'bomb') return false;
  return (
    play.type === target.type &&
    play.chainLen === target.chainLen &&
    play.mainRank > target.mainRank
  );
}

export function analyzeCombo(
  cards: Card[],
  target?: Combo | null,
): Combo | null {
  const all = analyzeAllCombos(cards);
  if (all.length === 0) return null;

  if (target) {
    const beating = all.filter((c) => canBeat(c, target));
    if (beating.length === 0) return null;
    beating.sort((a, b) => {
      const pDiff = CANONICAL_PRIORITY[b.type] - CANONICAL_PRIORITY[a.type];
      if (pDiff !== 0) return pDiff;
      return b.mainRank - a.mainRank;
    });
    return beating[0];
  }

  all.sort((a, b) => {
    const pDiff = CANONICAL_PRIORITY[b.type] - CANONICAL_PRIORITY[a.type];
    if (pDiff !== 0) return pDiff;
    return b.mainRank - a.mainRank;
  });
  return all[0];
}

function getConsecutiveRuns(
  grouped: Map<Rank, Card[]>,
  minCopies: number,
  len: number,
  minEndRankExclusive: number,
): Rank[][] {
  const runs: Rank[][] = [];
  for (let start = 3; start + len - 1 <= 14; start++) {
    const end = start + len - 1;
    if (end <= minEndRankExclusive) continue;
    let ok = true;
    const ranks: Rank[] = [];
    for (let r = start; r <= end; r++) {
      const bucket = grouped.get(r as Rank);
      if (!bucket || bucket.length < minCopies) {
        ok = false;
        break;
      }
      ranks.push(r as Rank);
    }
    if (ok) runs.push(ranks);
  }
  return runs;
}

function pickLowestSingleWings(
  grouped: Map<Rank, Card[]>,
  excludeRanks: Set<Rank>,
  needed: number,
): Card[] | null {
  const available: Array<{ rank: Rank; card: Card; count: number }> = [];
  for (const [rank, bucket] of grouped.entries()) {
    if (excludeRanks.has(rank)) continue;
    // Prefer singles -> pairs -> triples; avoid bombs and jokers when possible via sort
    for (const card of bucket) {
      available.push({ rank, card, count: bucket.length });
    }
  }
  if (available.length < needed) return null;

  available.sort((a, b) => {
    // Avoid breaking bombs (count=4)
    const aBomb = a.count === 4 ? 1 : 0;
    const bBomb = b.count === 4 ? 1 : 0;
    if (aBomb !== bBomb) return aBomb - bBomb;
    // Prefer exact singles over pairs/triples, then lower rank
    const aPenalty = a.count === 1 ? 0 : a.count === 2 ? 1 : 2;
    const bPenalty = b.count === 1 ? 0 : b.count === 2 ? 1 : 2;
    if (aPenalty !== bPenalty && a.rank <= 14 && b.rank <= 14) {
      return aPenalty - bPenalty;
    }
    if (a.rank !== b.rank) return a.rank - b.rank;
    return 0;
  });

  return available.slice(0, needed).map((x) => x.card);
}

function pickLowestPairWings(
  grouped: Map<Rank, Card[]>,
  excludeRanks: Set<Rank>,
  neededPairs: number,
): Card[] | null {
  const candidates: Array<{ rank: Rank; cards: Card[]; count: number }> = [];
  for (const [rank, bucket] of grouped.entries()) {
    if (excludeRanks.has(rank)) continue;
    if (bucket.length >= 2) {
      candidates.push({ rank, cards: bucket.slice(0, 2), count: bucket.length });
    }
  }
  if (candidates.length < neededPairs) return null;

  candidates.sort((a, b) => {
    const aBomb = a.count === 4 ? 1 : 0;
    const bBomb = b.count === 4 ? 1 : 0;
    if (aBomb !== bBomb) return aBomb - bBomb;
    const aExact = a.count === 2 ? 0 : 1;
    const bExact = b.count === 2 ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.rank - b.rank;
  });

  const out: Card[] = [];
  for (let i = 0; i < neededPairs; i++) {
    out.push(...candidates[i].cards);
  }
  return out;
}

function comboSignature(combo: Combo): string {
  const ranks = combo.cards
    .map((c) => c.rank)
    .sort((a, b) => a - b)
    .join(',');
  return `${combo.type}|${combo.chainLen}|${combo.mainRank}|${ranks}`;
}

/**
 * Finds all structurally distinct legal plays from `hand` that beat `target`.
 * Ordered: natural non-bomb plays (minimal disruption, ascending mainRank), then bombs, then rocket.
 */
export function findAllBeatingPlays(hand: Card[], target: Combo): Combo[] {
  if (target.type === 'rocket') return [];

  const grouped = groupByRank(hand);
  const sortedRanks = Array.from(grouped.keys()).sort((a, b) => a - b);
  const hasRocket =
    (grouped.get(16)?.length ?? 0) === 1 &&
    (grouped.get(17)?.length ?? 0) === 1;

  const natural: Combo[] = [];

  if (target.type !== 'bomb') {
    switch (target.type) {
      case 'single': {
        for (const r of sortedRanks) {
          if (r > target.mainRank) {
            natural.push(makeCombo('single', r, 1, [grouped.get(r)![0]]));
          }
        }
        break;
      }
      case 'pair': {
        for (const r of sortedRanks) {
          const b = grouped.get(r)!;
          if (r > target.mainRank && b.length >= 2) {
            natural.push(makeCombo('pair', r, 1, b.slice(0, 2)));
          }
        }
        break;
      }
      case 'triple': {
        for (const r of sortedRanks) {
          const b = grouped.get(r)!;
          if (r > target.mainRank && b.length >= 3) {
            natural.push(makeCombo('triple', r, 1, b.slice(0, 3)));
          }
        }
        break;
      }
      case 'triple_single': {
        for (const r of sortedRanks) {
          const b = grouped.get(r)!;
          if (r > target.mainRank && b.length >= 3) {
            const wing = pickLowestSingleWings(grouped, new Set([r]), 1);
            if (wing) {
              natural.push(
                makeCombo('triple_single', r, 1, [...b.slice(0, 3), ...wing]),
              );
            }
          }
        }
        break;
      }
      case 'triple_pair': {
        for (const r of sortedRanks) {
          const b = grouped.get(r)!;
          if (r > target.mainRank && b.length >= 3) {
            const wing = pickLowestPairWings(grouped, new Set([r]), 1);
            if (wing) {
              natural.push(
                makeCombo('triple_pair', r, 1, [...b.slice(0, 3), ...wing]),
              );
            }
          }
        }
        break;
      }
      case 'straight': {
        const runs = getConsecutiveRuns(
          grouped,
          1,
          target.chainLen,
          target.mainRank,
        );
        for (const run of runs) {
          const cards = run.map((r) => grouped.get(r)![0]);
          natural.push(
            makeCombo('straight', run[run.length - 1], target.chainLen, cards),
          );
        }
        break;
      }
      case 'double_straight': {
        const runs = getConsecutiveRuns(
          grouped,
          2,
          target.chainLen,
          target.mainRank,
        );
        for (const run of runs) {
          const cards = run.flatMap((r) => grouped.get(r)!.slice(0, 2));
          natural.push(
            makeCombo(
              'double_straight',
              run[run.length - 1],
              target.chainLen,
              cards,
            ),
          );
        }
        break;
      }
      case 'airplane': {
        const runs = getConsecutiveRuns(
          grouped,
          3,
          target.chainLen,
          target.mainRank,
        );
        for (const run of runs) {
          const cards = run.flatMap((r) => grouped.get(r)!.slice(0, 3));
          natural.push(
            makeCombo('airplane', run[run.length - 1], target.chainLen, cards),
          );
        }
        break;
      }
      case 'airplane_single': {
        const runs = getConsecutiveRuns(
          grouped,
          3,
          target.chainLen,
          target.mainRank,
        );
        for (const run of runs) {
          const bodyCards = run.flatMap((r) => grouped.get(r)!.slice(0, 3));
          const exclude = new Set<Rank>(run);
          const wings = pickLowestSingleWings(
            grouped,
            exclude,
            target.chainLen,
          );
          if (wings) {
            natural.push(
              makeCombo('airplane_single', run[run.length - 1], target.chainLen, [
                ...bodyCards,
                ...wings,
              ]),
            );
          }
        }
        break;
      }
      case 'airplane_pair': {
        const runs = getConsecutiveRuns(
          grouped,
          3,
          target.chainLen,
          target.mainRank,
        );
        for (const run of runs) {
          const bodyCards = run.flatMap((r) => grouped.get(r)!.slice(0, 3));
          const exclude = new Set<Rank>(run);
          const wings = pickLowestPairWings(grouped, exclude, target.chainLen);
          if (wings) {
            natural.push(
              makeCombo('airplane_pair', run[run.length - 1], target.chainLen, [
                ...bodyCards,
                ...wings,
              ]),
            );
          }
        }
        break;
      }
      case 'quad_single': {
        for (const r of sortedRanks) {
          const b = grouped.get(r)!;
          if (r > target.mainRank && b.length === 4) {
            const wings = pickLowestSingleWings(grouped, new Set([r]), 2);
            if (wings) {
              natural.push(
                makeCombo('quad_single', r, 1, [...b.slice(0, 4), ...wings]),
              );
            }
          }
        }
        break;
      }
      case 'quad_pair': {
        for (const r of sortedRanks) {
          const b = grouped.get(r)!;
          if (r > target.mainRank && b.length === 4) {
            const wings = pickLowestPairWings(grouped, new Set([r]), 2);
            if (wings) {
              natural.push(
                makeCombo('quad_pair', r, 1, [...b.slice(0, 4), ...wings]),
              );
            }
          }
        }
        break;
      }
    }
  }

  // Sort natural plays: prefer not breaking higher-count groups (bombs/triples/pairs)
  const disruptionScore = (c: Combo): number => {
    if (c.type === 'single') {
      const len = grouped.get(c.mainRank)?.length ?? 1;
      if (len === 4) return 3;
      if (len === 3) return 2;
      if (len === 2) return 1;
      return 0;
    }
    if (c.type === 'pair') {
      const len = grouped.get(c.mainRank)?.length ?? 2;
      if (len === 4) return 3;
      if (len === 3) return 1;
      return 0;
    }
    if (
      c.type === 'triple' ||
      c.type === 'triple_single' ||
      c.type === 'triple_pair'
    ) {
      return (grouped.get(c.mainRank)?.length ?? 3) === 4 ? 3 : 0;
    }
    return 0;
  };

  natural.sort((a, b) => {
    const da = disruptionScore(a);
    const db = disruptionScore(b);
    if (da !== db) return da - db;
    return a.mainRank - b.mainRank;
  });

  // Add bombs
  const bombs: Combo[] = [];
  for (const r of sortedRanks) {
    const b = grouped.get(r)!;
    if (b.length === 4 && (target.type !== 'bomb' || r > target.mainRank)) {
      bombs.push(makeCombo('bomb', r, 1, b));
    }
  }

  const combined = [...natural, ...bombs];
  if (hasRocket) {
    combined.push(
      makeCombo('rocket', 17, 1, [grouped.get(16)![0], grouped.get(17)![0]]),
    );
  }

  // Deduplicate and verify strictly with canBeat
  const seen = new Set<string>();
  const finalPlays: Combo[] = [];
  for (const c of combined) {
    if (!canBeat(c, target)) continue;
    const sig = comboSignature(c);
    if (seen.has(sig)) continue;
    seen.add(sig);
    finalPlays.push(c);
  }
  return finalPlays;
}
