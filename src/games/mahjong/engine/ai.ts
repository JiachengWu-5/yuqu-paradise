import { evaluateHu, findWaitingTiles } from './hu';
import { calculateShanten, countUkeire } from './shanten';
import { isHonor, isTerminal, tileSuit, toCounts } from './tiles';
import type { ClaimOption, MahjongState, MjSeat, TileKind } from './types';

function buildVisibleCounts(state: MahjongState): number[] {
  const vis = new Array<number>(34).fill(0);
  for (let s = 0; s < 4; s++) {
    for (const t of state.discards[s]) vis[t.kind] += 1;
    for (const m of state.melds[s]) {
      for (const t of m.tiles) vis[t.kind] += 1;
    }
  }
  return vis;
}

export function chooseAiSelfAction(
  state: MahjongState,
  seat: MjSeat,
):
  | { type: 'hu' }
  | { type: 'concealed_kong'; tileKind: TileKind }
  | { type: 'added_kong'; tileKind: TileKind }
  | null {
  const hand = state.hands[seat];
  const melds = state.melds[seat];
  const counts = toCounts(hand);

  // 1. Always declare self-draw Hu if available
  const huRes = evaluateHu(counts, melds, {
    winType: 'self_draw',
    isKongFlower: state.lastDrawWasKong,
    isSeaBottom: state.wall.length === 0,
    isHeavenly: state.firstRoundOpen && seat === state.dealerSeat,
  });
  if (huRes.isHu) return { type: 'hu' };

  if (state.wall.length === 0) return null;

  // 2. Concealed Kong if it doesn't hurt shanten
  const baseShanten = calculateShanten(counts, melds.length);
  for (let k = 0; k < 34; k++) {
    if (counts[k] === 4) {
      counts[k] -= 4;
      const nextShanten = calculateShanten(counts, melds.length + 1);
      counts[k] += 4;
      if (nextShanten <= baseShanten) {
        return { type: 'concealed_kong', tileKind: k };
      }
    }
  }

  // 3. Added Kong if existing pong + 4th tile in hand and shanten doesn't worsen
  for (const m of melds) {
    if (m.type === 'pong') {
      const k = m.kinds[0];
      if (counts[k] >= 1) {
        counts[k] -= 1;
        const nextShanten = calculateShanten(counts, melds.length);
        counts[k] += 1;
        if (nextShanten <= baseShanten) {
          return { type: 'added_kong', tileKind: k };
        }
      }
    }
  }

  return null;
}

export function chooseAiDiscard(
  state: MahjongState,
  seat: MjSeat,
  cheats?: { mjForceFeedWin?: boolean },
): string {
  const hand = state.hands[seat];
  const melds = state.melds[seat];
  if (hand.length === 0) return '';

  // Cheat hook: Force feed winning tile to Player (seat 0) when enabled!
  if (cheats?.mjForceFeedWin && seat !== 0) {
    const playerWaits = findWaitingTiles(state.hands[0], state.melds[0]);
    if (playerWaits.length > 0) {
      const waitSet = new Set(playerWaits.map((w) => w.kind));
      const feedTile = hand.find((t) => waitSet.has(t.kind));
      if (feedTile) return feedTile.id;
    }
  }

  const counts = toCounts(hand);
  const visible = buildVisibleCounts(state);
  const diff = state.difficulty;

  // Suit counts for slight flush bias in Hard AI
  const suitFreq: Record<string, number> = { wan: 0, tong: 0, tiao: 0 };
  for (const t of hand) {
    const s = tileSuit(t.kind);
    if (s === 'wan' || s === 'tong' || s === 'tiao') suitFreq[s] += 1;
  }

  const dangerDiscards = new Set<TileKind>();
  if (diff === 'hard') {
    for (let s = 0; s < 4; s++) {
      if (s === seat) continue;
      if (state.melds[s].length >= 2) {
        for (const d of state.discards[s]) dangerDiscards.add(d.kind);
      }
    }
  }

  // Unique kinds present in hand
  const uniqueKinds: TileKind[] = [];
  for (let k = 0; k < 34; k++) {
    if (counts[k] > 0) uniqueKinds.push(k);
  }

  let bestKind = uniqueKinds[0];
  let bestScore = -Infinity;

  for (const k of uniqueKinds) {
    counts[k] -= 1;
    const shanten = calculateShanten(counts, melds.length);
    const ukeire =
      diff === 'easy' ? 0 : countUkeire(counts, melds.length, visible);
    counts[k] += 1;

    let score = -shanten * 100 + ukeire * 2.2;

    // Natural tile-efficiency tiebreakers: prefer shedding isolated honors/terminals
    if (isHonor(k) && counts[k] === 1) score += 6;
    else if (isTerminal(k) && counts[k] === 1) score += 3;

    if (diff === 'easy') {
      score += (Math.random() - 0.5) * 18;
    }

    if (diff === 'hard') {
      // Slightly prefer discarding tiles from minority suit (flush potential)
      const s = tileSuit(k);
      if ((s === 'wan' || s === 'tong' || s === 'tiao') && suitFreq[s] <= 2) {
        score += 2;
      }
      // Safety bonus for discarding tiles already discarded by threatening opponents
      if (dangerDiscards.has(k)) {
        score += 5;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestKind = k;
    }
  }

  // Pick tile matching bestKind (prefer non-just-drawn for neatness, or any matching tile)
  const chosen = hand.find((t) => t.kind === bestKind) ?? hand[0];
  return chosen.id;
}

export function chooseAiClaim(
  state: MahjongState,
  seat: MjSeat,
  options: ClaimOption[],
): ClaimOption | 'pass' {
  if (options.length === 0) return 'pass';

  // 1. Always Hu if offered
  const huOpt = options.find((o) => o.type === 'hu');
  if (huOpt) return huOpt;

  const hand = state.hands[seat];
  const melds = state.melds[seat];
  const counts = toCounts(hand);
  const baseShanten = calculateShanten(counts, melds.length);

  // 2. Kong if shanten does not worsen
  const kongOpt = options.find((o) => o.type === 'kong');
  if (kongOpt && state.wall.length > 0) {
    const next = counts.slice();
    next[kongOpt.tileKind] -= 3;
    if (calculateShanten(next, melds.length + 1) <= baseShanten) {
      return kongOpt;
    }
  }

  // 3. Pong — always take dragon pungs (箭刻), otherwise only if shanten improves
  const pongOpt = options.find((o) => o.type === 'pong');
  if (pongOpt) {
    if (pongOpt.tileKind >= 31 && pongOpt.tileKind <= 33) return pongOpt;
    const next = counts.slice();
    next[pongOpt.tileKind] -= 2;
    if (calculateShanten(next, melds.length + 1) < baseShanten) {
      return pongOpt;
    }
  }

  // 4. Chi — only if shanten strictly improves (or easy occasionally skips)
  const chiOpts = options.filter((o) => o.type === 'chi');
  if (chiOpts.length > 0 && state.difficulty !== 'easy') {
    let bestChi: ClaimOption | null = null;
    let bestShanten = baseShanten;
    for (const opt of chiOpts) {
      if (!opt.chiPair) continue;
      const next = counts.slice();
      next[opt.chiPair[0]] -= 1;
      next[opt.chiPair[1]] -= 1;
      const s = calculateShanten(next, melds.length + 1);
      if (s < bestShanten) {
        bestShanten = s;
        bestChi = opt;
      }
    }
    if (bestChi) return bestChi;
  }

  return 'pass';
}
