import { ORPHAN_KINDS } from './tiles';

function calcSevenPairsShanten(counts: number[]): number {
  let pairs = 0;
  let unique = 0;
  for (let i = 0; i < 34; i++) {
    const c = counts[i];
    if (c >= 1) unique++;
    if (c >= 2) pairs++;
    if (c >= 4) {
      // A quad counts as 2 pairs only when total unique allows; conservative standard formula:
      // 6 - pairs + Math.max(0, 7 - unique)
    }
  }
  return 6 - pairs + Math.max(0, 7 - unique);
}

function calcThirteenOrphansShanten(counts: number[]): number {
  let uniqueOrphans = 0;
  let hasPair = false;
  for (const k of ORPHAN_KINDS) {
    if (counts[k] >= 1) uniqueOrphans++;
    if (counts[k] >= 2) hasPair = true;
  }
  return 13 - uniqueOrphans - (hasPair ? 1 : 0);
}

function calcStandardShanten(counts: number[], openMelds: number): number {
  const maxGroups = 4 - openMelds;
  let best = 8 - openMelds * 2;

  const evalState = (melds: number, taatsu: number, hasPair: number) => {
    const effMelds = Math.min(melds, maxGroups);
    const effTaatsu = Math.min(taatsu, maxGroups - effMelds);
    const s = 8 - effMelds * 2 - effTaatsu - hasPair - openMelds * 2;
    if (s < best) best = s;
  };

  // Search taatsu in remaining tiles after melds are removed
  const countTaatsu = (
    idx: number,
    melds: number,
    taatsu: number,
    hasPair: number,
  ) => {
    if (melds + taatsu >= maxGroups) {
      evalState(melds, taatsu, hasPair);
      return;
    }
    while (idx < 34 && counts[idx] === 0) idx++;
    if (idx >= 34) {
      evalState(melds, taatsu, hasPair);
      return;
    }

    // Try pair as taatsu
    if (counts[idx] >= 2) {
      counts[idx] -= 2;
      countTaatsu(idx, melds, taatsu + 1, hasPair);
      counts[idx] += 2;
    }
    // Try adjacent sequence taatsu (e.g., 23)
    if (idx <= 26 && idx % 9 <= 7 && counts[idx + 1] > 0) {
      counts[idx] -= 1;
      counts[idx + 1] -= 1;
      countTaatsu(idx, melds, taatsu + 1, hasPair);
      counts[idx] += 1;
      counts[idx + 1] += 1;
    }
    // Try gap sequence taatsu (e.g., 24)
    if (idx <= 26 && idx % 9 <= 6 && counts[idx + 2] > 0) {
      counts[idx] -= 1;
      counts[idx + 2] -= 1;
      countTaatsu(idx, melds, taatsu + 1, hasPair);
      counts[idx] += 1;
      counts[idx + 2] += 1;
    }
    // Skip this tile
    const prev = counts[idx];
    counts[idx] = 0;
    countTaatsu(idx + 1, melds, taatsu, hasPair);
    counts[idx] = prev;
  };

  const searchMelds = (idx: number, melds: number, hasPair: number) => {
    if (best <= -1) return;
    while (idx < 34 && counts[idx] === 0) idx++;
    if (idx >= 34) {
      countTaatsu(0, melds, 0, hasPair);
      return;
    }

    // Pung
    if (counts[idx] >= 3) {
      counts[idx] -= 3;
      searchMelds(idx, melds + 1, hasPair);
      counts[idx] += 3;
    }
    // Sequence
    if (
      idx <= 26 &&
      idx % 9 <= 6 &&
      counts[idx + 1] > 0 &&
      counts[idx + 2] > 0
    ) {
      counts[idx] -= 1;
      counts[idx + 1] -= 1;
      counts[idx + 2] -= 1;
      searchMelds(idx, melds + 1, hasPair);
      counts[idx] += 1;
      counts[idx + 1] += 1;
      counts[idx + 2] += 1;
    }
    // Skip extracting meld at idx
    searchMelds(idx + 1, melds, hasPair);
  };

  // Try without fixed pair first, then with every possible pair
  searchMelds(0, 0, 0);
  for (let p = 0; p < 34; p++) {
    if (counts[p] >= 2) {
      counts[p] -= 2;
      searchMelds(0, 0, 1);
      counts[p] += 2;
    }
  }

  return best;
}

/**
 * Returns minimum shanten distance:
 *  -1 = complete Hu (14-tile equivalent)
 *   0 = Tenpai (1 tile away from Hu)
 *  >0 = tiles away from Tenpai
 */
export function calculateShanten(
  concealedCounts: number[],
  openMeldCount: number,
): number {
  const copy = concealedCounts.slice();
  let best = calcStandardShanten(copy, openMeldCount);
  if (openMeldCount === 0) {
    best = Math.min(best, calcSevenPairsShanten(concealedCounts));
    best = Math.min(best, calcThirteenOrphansShanten(concealedCounts));
  }
  return best;
}

/**
 * Counts how many unseen tiles strictly improve (reduce) the current shanten.
 */
export function countUkeire(
  concealedCounts: number[],
  openMeldCount: number,
  visibleCounts: number[],
): number {
  const currentShanten = calculateShanten(concealedCounts, openMeldCount);
  if (currentShanten <= -1) return 0;

  let ukeire = 0;
  const copy = concealedCounts.slice();
  for (let k = 0; k < 34; k++) {
    const remaining = 4 - visibleCounts[k] - concealedCounts[k];
    if (remaining <= 0) continue;
    copy[k] += 1;
    const nextShanten = calculateShanten(copy, openMeldCount);
    copy[k] -= 1;
    if (nextShanten < currentShanten) {
      ukeire += remaining;
    }
  }
  return ukeire;
}
