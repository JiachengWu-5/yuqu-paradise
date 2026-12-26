import { makeCombo } from './combo';
import { groupByRank } from './deck';
import type { Card, Combo, Rank } from './types';

export interface HandPartition {
  readonly combos: Combo[];
  readonly turns: number;
  readonly controlScore: number;
  readonly weakSingles: number;
  readonly bombCount: number;
  readonly score: number;
}

function cloneBuckets(src: Map<Rank, Card[]>): Map<Rank, Card[]> {
  const out = new Map<Rank, Card[]>();
  for (const [r, cards] of src.entries()) {
    if (cards.length > 0) out.set(r, cards.slice());
  }
  return out;
}

function takeCards(buckets: Map<Rank, Card[]>, rank: Rank, count: number): Card[] {
  const list = buckets.get(rank);
  if (!list || list.length < count) return [];
  const taken = list.splice(0, count);
  if (list.length === 0) buckets.delete(rank);
  return taken;
}

function evaluatePartition(combos: Combo[]): HandPartition {
  let controlScore = 0;
  let weakSingles = 0;
  let bombCount = 0;
  let longBonus = 0;

  for (const c of combos) {
    if (c.type === 'rocket') {
      controlScore += 3.5;
      bombCount++;
    } else if (c.type === 'bomb') {
      controlScore += 2.6 + (c.mainRank - 3) * 0.05;
      bombCount++;
    } else if (c.type === 'single') {
      if (c.mainRank === 17) controlScore += 1.6;
      else if (c.mainRank === 16) controlScore += 1.2;
      else if (c.mainRank === 15) controlScore += 0.9;
      else if (c.mainRank === 14) controlScore += 0.4;
      else if (c.mainRank <= 10) weakSingles += 1;
      else weakSingles += 0.4;
    } else if (c.type === 'pair') {
      if (c.mainRank === 15) controlScore += 1.3;
      else if (c.mainRank === 14) controlScore += 0.7;
      else if (c.mainRank >= 12) controlScore += 0.3;
    } else if (
      c.type === 'airplane' ||
      c.type === 'airplane_single' ||
      c.type === 'airplane_pair'
    ) {
      longBonus += 1.8;
    } else if (c.type === 'double_straight') {
      longBonus += 1.2;
    } else if (c.type === 'straight') {
      longBonus += 0.9;
    }
  }

  const turns = combos.length;
  // Bombs effectively reduce turns because they seize free control
  const effectiveTurns = turns - bombCount * 0.4;
  const score =
    -effectiveTurns * 12 + controlScore * 4 - weakSingles * 2.6 + longBonus;

  return {
    combos,
    turns,
    controlScore,
    weakSingles,
    bombCount,
    score,
  };
}

/**
 * Greedily finish partitioning remaining buckets:
 * Pair triples with lowest weak singles/pairs, form airplanes if adjacent triples remain,
 * and emit remaining pairs/singles.
 */
function finishRemainder(
  buckets: Map<Rank, Card[]>,
  extracted: Combo[],
): HandPartition {
  const work = cloneBuckets(buckets);
  const combos = extracted.slice();

  // Extract remaining bombs (unlikely if caller extracted them first, safe guard)
  const ranksAsc = (): Rank[] => Array.from(work.keys()).sort((a, b) => a - b);

  // Check consecutive triples -> airplane body
  const tripleRanks: Rank[] = [];
  for (const r of ranksAsc()) {
    if (r <= 14 && (work.get(r)?.length ?? 0) === 3) {
      tripleRanks.push(r);
    }
  }
  const airplaneRuns: Rank[][] = [];
  let i = 0;
  while (i < tripleRanks.length) {
    let j = i;
    while (j + 1 < tripleRanks.length && tripleRanks[j + 1] === tripleRanks[j] + 1) {
      j++;
    }
    if (j - i + 1 >= 2) {
      airplaneRuns.push(tripleRanks.slice(i, j + 1));
    }
    i = j + 1;
  }

  const usedInAirplane = new Set<Rank>();
  for (const run of airplaneRuns) {
    const k = run.length;
    const bodyCards = run.flatMap((r) => takeCards(work, r, 3));
    for (const r of run) usedInAirplane.add(r);

    // Collect weak singles & pairs outside the run for wings
    const singleCandidates = ranksAsc().filter(
      (r) => r <= 14 && (work.get(r)?.length ?? 0) === 1,
    );
    const pairCandidates = ranksAsc().filter(
      (r) => r <= 14 && (work.get(r)?.length ?? 0) === 2,
    );

    if (singleCandidates.length >= k) {
      const wings = singleCandidates
        .slice(0, k)
        .flatMap((r) => takeCards(work, r, 1));
      combos.push(
        makeCombo('airplane_single', run[k - 1], k, [...bodyCards, ...wings]),
      );
    } else if (pairCandidates.length >= k) {
      const wings = pairCandidates
        .slice(0, k)
        .flatMap((r) => takeCards(work, r, 2));
      combos.push(
        makeCombo('airplane_pair', run[k - 1], k, [...bodyCards, ...wings]),
      );
    } else {
      combos.push(makeCombo('airplane', run[k - 1], k, bodyCards));
    }
  }

  // Remaining triples -> pair with weak singles (<= K) or weak pairs (<= Q)
  const soloTriples = ranksAsc().filter((r) => (work.get(r)?.length ?? 0) === 3);
  for (const tr of soloTriples) {
    const body = takeCards(work, tr, 3);
    const weakSingle = ranksAsc().find(
      (r) => r <= 13 && (work.get(r)?.length ?? 0) === 1,
    );
    const weakPair = ranksAsc().find(
      (r) => r <= 12 && (work.get(r)?.length ?? 0) === 2,
    );
    if (weakSingle !== undefined) {
      const w = takeCards(work, weakSingle, 1);
      combos.push(makeCombo('triple_single', tr, 1, [...body, ...w]));
    } else if (weakPair !== undefined) {
      const w = takeCards(work, weakPair, 2);
      combos.push(makeCombo('triple_pair', tr, 1, [...body, ...w]));
    } else {
      const anySingle = ranksAsc().find(
        (r) => r <= 14 && (work.get(r)?.length ?? 0) === 1,
      );
      if (anySingle !== undefined) {
        const w = takeCards(work, anySingle, 1);
        combos.push(makeCombo('triple_single', tr, 1, [...body, ...w]));
      } else {
        combos.push(makeCombo('triple', tr, 1, body));
      }
    }
  }

  // Remaining pairs and singles
  for (const r of ranksAsc()) {
    const list = work.get(r);
    if (!list) continue;
    if (list.length === 2) {
      combos.push(makeCombo('pair', r, 1, takeCards(work, r, 2)));
    } else if (list.length === 1) {
      combos.push(makeCombo('single', r, 1, takeCards(work, r, 1)));
    } else {
      // Defensive fallback
      while ((work.get(r)?.length ?? 0) > 0) {
        const take = Math.min(2, work.get(r)!.length);
        combos.push(
          makeCombo(take === 2 ? 'pair' : 'single', r, 1, takeCards(work, r, take)),
        );
      }
    }
  }

  return evaluatePartition(combos);
}

interface CandidateRun {
  kind: 'straight' | 'double_straight';
  ranks: Rank[];
}

function findSequenceCandidates(
  buckets: Map<Rank, Card[]>,
  maxCandidates: number,
): CandidateRun[] {
  const candidates: CandidateRun[] = [];

  // Double straights (>= 3 consecutive pairs, 3..A)
  for (let start = 3; start <= 12; start++) {
    let end = start;
    while (end <= 14 && (buckets.get(end as Rank)?.length ?? 0) >= 2) {
      end++;
    }
    const maxLen = end - start;
    if (maxLen >= 3) {
      const ranks: Rank[] = [];
      for (let r = start; r < start + maxLen; r++) ranks.push(r as Rank);
      candidates.push({ kind: 'double_straight', ranks });
      if (maxLen >= 4) {
        candidates.push({ kind: 'double_straight', ranks: ranks.slice(0, 3) });
      }
    }
  }

  // Straights (>= 5 consecutive singles, 3..A)
  for (let start = 3; start <= 10; start++) {
    let end = start;
    while (end <= 14 && (buckets.get(end as Rank)?.length ?? 0) >= 1) {
      end++;
    }
    const maxLen = end - start;
    if (maxLen >= 5) {
      const ranks: Rank[] = [];
      for (let r = start; r < start + maxLen; r++) ranks.push(r as Rank);
      candidates.push({ kind: 'straight', ranks });
      if (maxLen >= 6) {
        candidates.push({ kind: 'straight', ranks: ranks.slice(0, 5) });
      }
      if (maxLen >= 7) {
        candidates.push({ kind: 'straight', ranks: ranks.slice(1, 6) });
      }
    }
  }

  // Prioritize longer runs and double straights
  candidates.sort((a, b) => {
    const scoreA = a.kind === 'double_straight' ? a.ranks.length * 2.2 : a.ranks.length;
    const scoreB = b.kind === 'double_straight' ? b.ranks.length * 2.2 : b.ranks.length;
    return scoreB - scoreA;
  });

  // Deduplicate exact runs
  const seen = new Set<string>();
  const unique: CandidateRun[] = [];
  for (const c of candidates) {
    const key = `${c.kind}:${c.ranks.join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
    if (unique.length >= maxCandidates) break;
  }
  return unique;
}

/**
 * Bounded fast hand decomposition into disjoint playable combos.
 * Always completes in < 2ms (capped at 80 branch expansions).
 */
export function partitionHand(hand: Card[]): HandPartition {
  if (hand.length === 0) {
    return {
      combos: [],
      turns: 0,
      controlScore: 0,
      weakSingles: 0,
      bombCount: 0,
      score: 0,
    };
  }

  const base = groupByRank(hand);
  const fixed: Combo[] = [];

  // 1. Extract rocket & bombs first (rarely optimal to break in static partition)
  if ((base.get(16)?.length ?? 0) === 1 && (base.get(17)?.length ?? 0) === 1) {
    fixed.push(
      makeCombo('rocket', 17, 1, [
        ...takeCards(base, 16, 1),
        ...takeCards(base, 17, 1),
      ]),
    );
  }
  for (const r of Array.from(base.keys()).sort((a, b) => a - b)) {
    if ((base.get(r)?.length ?? 0) === 4) {
      fixed.push(makeCombo('bomb', r, 1, takeCards(base, r, 4)));
    }
  }

  let best = finishRemainder(base, fixed);
  let budget = 80;

  const search = (buckets: Map<Rank, Card[]>, acc: Combo[], depth: number) => {
    if (budget <= 0 || depth >= 3) return;
    const candidates = findSequenceCandidates(buckets, 6);
    if (candidates.length === 0) return;

    for (const cand of candidates) {
      if (budget <= 0) return;
      budget--;
      const next = cloneBuckets(buckets);
      const cards: Card[] = [];
      const need = cand.kind === 'double_straight' ? 2 : 1;
      let valid = true;
      for (const r of cand.ranks) {
        if ((next.get(r)?.length ?? 0) < need) {
          valid = false;
          break;
        }
        cards.push(...takeCards(next, r, need));
      }
      if (!valid) continue;

      const combo = makeCombo(
        cand.kind,
        cand.ranks[cand.ranks.length - 1],
        cand.ranks.length,
        cards,
      );
      const nextAcc = [...acc, combo];
      const result = finishRemainder(next, nextAcc);
      if (result.score > best.score) {
        best = result;
      }
      search(next, nextAcc, depth + 1);
    }
  };

  search(base, fixed, 0);
  return best;
}
