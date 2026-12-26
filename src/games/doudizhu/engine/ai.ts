import { buildCardCounter, type CardCounter } from './cardCounter';
import {
  analyzeAllCombos,
  analyzeCombo,
  canBeat,
  findAllBeatingPlays,
  makeCombo,
} from './combo';
import { createDeck, groupByRank } from './deck';
import { partitionHand } from './handPartitioner';
import {
  type Card,
  type Combo,
  type Difficulty,
  type DoubleChoice,
  type GameState,
  getRole,
  nextSeat,
  prevSeat,
  type Rank,
  type SeatIndex,
} from './types';

function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function comboLeadOrder(c: Combo): number {
  switch (c.type) {
    case 'airplane':
    case 'airplane_single':
    case 'airplane_pair':
      return 1;
    case 'double_straight':
      return 2;
    case 'straight':
      return 3;
    case 'triple_single':
    case 'triple_pair':
    case 'triple':
      return 4;
    case 'quad_single':
    case 'quad_pair':
      return 5;
    case 'pair':
      return 6;
    case 'single':
      return 7;
    case 'bomb':
      return 8;
    case 'rocket':
      return 9;
  }
}

function removeCards(hand: Card[], toRemove: Card[]): Card[] {
  const removeIds = new Set(toRemove.map((c) => c.id));
  return hand.filter((c) => !removeIds.has(c.id));
}

function isOneShotWin(hand: Card[], target: Combo | null): Combo | null {
  if (hand.length === 0) return null;
  const all = analyzeAllCombos(hand);
  if (all.length === 0) return null;
  if (!target) {
    return analyzeCombo(hand, null);
  }
  const beating = all.filter((c) => canBeat(c, target));
  return beating.length > 0 ? beating[0] : null;
}

/**
 * Evaluates raw hand strength for bidding & doubling decisions.
 */
export function evaluateHandStrength(hand: Card[]): number {
  const grouped = groupByRank(hand);
  let score = 0;

  const hasSmallJoker = (grouped.get(16)?.length ?? 0) === 1;
  const hasBigJoker = (grouped.get(17)?.length ?? 0) === 1;
  if (hasSmallJoker && hasBigJoker) score += 9;
  else if (hasBigJoker) score += 4.5;
  else if (hasSmallJoker) score += 3;

  const twos = grouped.get(15)?.length ?? 0;
  score += twos * 2.2;

  const aces = grouped.get(14)?.length ?? 0;
  if (aces >= 3) score += 3.5;
  else score += aces * 0.6;

  for (const [r, list] of grouped.entries()) {
    if (r <= 15 && list.length === 4) score += 6.5;
  }

  const part = partitionHand(hand);
  if (part.turns <= 4) score += 4;
  else if (part.turns <= 5) score += 2;
  else if (part.turns >= 9) score -= 2.5;
  score -= Math.max(0, part.weakSingles - 2) * 0.8;

  return score;
}

export function decideBid(
  state: GameState,
  seat: SeatIndex,
  difficulty: Difficulty,
): 0 | 1 | 2 | 3 {
  const hand = state.hands[seat];
  let strength = evaluateHandStrength(hand);
  if (difficulty === 'easy') {
    strength += (Math.random() - 0.5) * 4;
  } else if (difficulty === 'medium') {
    strength += (Math.random() - 0.5) * 1.5;
  }

  let desired: 0 | 1 | 2 | 3 = 0;
  if (strength >= 12.5) desired = 3;
  else if (strength >= 9.2) desired = 2;
  else if (strength >= 6.4) desired = 1;
  else desired = 0;

  if (desired <= state.highestBid) return 0;
  return desired;
}

export function decideDouble(
  state: GameState,
  seat: SeatIndex,
  difficulty: Difficulty,
): DoubleChoice {
  if (difficulty === 'easy') {
    return 1;
  }
  const hand = state.hands[seat];
  const strength = evaluateHandStrength(hand);
  const role = getRole(seat, state.landlordSeat);

  if (role === 'landlord') {
    if (strength >= 17) return 4;
    if (strength >= 13.5) return 2;
    return 1;
  }
  if (strength >= 14.5) return 4;
  if (strength >= 10.5) return 2;
  return 1;
}

/**
 * Provides player & AI hint suggestions in priority order.
 */
export function findHintPlays(hand: Card[], target: Combo | null): Combo[] {
  if (hand.length === 0) return [];
  const oneShot = isOneShotWin(hand, target);

  if (target) {
    const plays = findAllBeatingPlays(hand, target);
    if (oneShot) {
      const idx = plays.findIndex(
        (p) =>
          p.cards.length === oneShot.cards.length &&
          p.cards.every((c) => oneShot.cards.some((o) => o.id === c.id)),
      );
      if (idx > 0) {
        const [first] = plays.splice(idx, 1);
        plays.unshift(first);
      } else if (idx === -1) {
        plays.unshift(oneShot);
      }
    }
    return plays;
  }

  // Leading: use partition combos sorted smartly (multi-card low first, bombs last)
  const part = partitionHand(hand);
  const ordered = part.combos.slice().sort((a, b) => {
    const oa = comboLeadOrder(a);
    const ob = comboLeadOrder(b);
    if (oa !== ob) return oa - ob;
    return a.mainRank - b.mainRank;
  });
  if (oneShot && ordered.length > 1) {
    ordered.unshift(oneShot);
  }
  return ordered;
}

/**
 * Checks whether a combo is unbeatable by ANY subset of unseen cards according to CardCounter.
 */
function isComboUnbeatable(combo: Combo, counter: CardCounter): boolean {
  if (combo.type === 'rocket') return true;
  if (counter.hasUnseenRocket()) return false;

  const unseenBombs = counter.unseenBombCandidates();
  if (combo.type === 'bomb') {
    return unseenBombs.every((r) => r <= combo.mainRank);
  }
  if (unseenBombs.length > 0) return false;

  switch (combo.type) {
    case 'single':
      return counter.isHighestUnseenSingle(combo.mainRank);
    case 'pair':
      return counter.isHighestUnseenPair(combo.mainRank);
    case 'triple':
    case 'triple_single':
    case 'triple_pair':
      return counter.isHighestUnseenTriple(combo.mainRank);
    case 'straight':
    case 'double_straight':
    case 'airplane':
    case 'airplane_single':
    case 'airplane_pair': {
      const need =
        combo.type === 'straight'
          ? 1
          : combo.type === 'double_straight'
            ? 2
            : 3;
      for (let end = combo.mainRank + 1; end <= 14; end++) {
        let ok = true;
        for (let r = end - combo.chainLen + 1; r <= end; r++) {
          if (r < 3 || counter.remaining[r as Rank] < need) {
            ok = false;
            break;
          }
        }
        if (ok) return false;
      }
      return true;
    }
    case 'quad_single':
    case 'quad_pair':
      return unseenBombs.every((r) => r <= combo.mainRank);
  }
}

/**
 * If hand decomposes into <= 4 combos where at most 1 combo is not unbeatable,
 * returns the unbeatable control combo to lead first (guaranteed win sequence!).
 */
function findGuaranteedWinningLead(
  hand: Card[],
  counter: CardCounter,
): Combo | null {
  const part = partitionHand(hand);
  if (part.combos.length === 0 || part.combos.length > 4) return null;
  if (part.combos.length === 1) return part.combos[0];

  const unbeatable: Combo[] = [];
  const vulnerable: Combo[] = [];
  for (const c of part.combos) {
    if (isComboUnbeatable(c, counter)) unbeatable.push(c);
    else vulnerable.push(c);
  }
  if (vulnerable.length <= 1 && unbeatable.length >= 1) {
    // Lead non-bomb unbeatable first to save bombs for last, else lead bomb
    unbeatable.sort((a, b) => {
      const ab = a.type === 'bomb' || a.type === 'rocket' ? 1 : 0;
      const bb = b.type === 'bomb' || b.type === 'rocket' ? 1 : 0;
      if (ab !== bb) return ab - bb;
      return b.mainRank - a.mainRank;
    });
    return unbeatable[0];
  }
  return null;
}

/**
 * Generate a compact set of candidate lead combos for search / tactical evaluation.
 */
function generateLeadCandidates(hand: Card[]): Combo[] {
  const part = partitionHand(hand);
  const candidates: Combo[] = [...part.combos];
  const grouped = groupByRank(hand);
  const ranks = Array.from(grouped.keys()).sort((a, b) => a - b);

  // Also include lowest/highest single & pair alternatives for blocking/feeding
  if (ranks.length > 0) {
    candidates.push(makeCombo('single', ranks[0], 1, [grouped.get(ranks[0])![0]]));
    const high = ranks[ranks.length - 1];
    if (high !== ranks[0]) {
      candidates.push(makeCombo('single', high, 1, [grouped.get(high)![0]]));
    }
  }
  const pairRanks = ranks.filter((r) => (grouped.get(r)?.length ?? 0) >= 2);
  if (pairRanks.length > 0) {
    const lowP = pairRanks[0];
    candidates.push(makeCombo('pair', lowP, 1, grouped.get(lowP)!.slice(0, 2)));
    const highP = pairRanks[pairRanks.length - 1];
    if (highP !== lowP) {
      candidates.push(
        makeCombo('pair', highP, 1, grouped.get(highP)!.slice(0, 2)),
      );
    }
  }

  const seen = new Set<string>();
  return candidates.filter((c) => {
    const key = `${c.type}|${c.mainRank}|${c.chainLen}|${c.cards.map((x) => x.id).sort().join(',')}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function sampleUnseenDeals(
  myHand: Card[],
  playedCards: Card[],
  mySeat: SeatIndex,
  seatSizes: [number, number, number],
  seed: number,
): [Card[], Card[], Card[]] {
  const known = new Set<string>();
  for (const c of myHand) known.add(c.id);
  for (const c of playedCards) known.add(c.id);

  const pool = createDeck().filter((c) => !known.has(c.id));
  // Deterministic lightweight LCG shuffle
  let s = seed | 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  const hands: [Card[], Card[], Card[]] = [[], [], []];
  hands[mySeat] = myHand.slice();
  let offset = 0;
  for (const seat of [0, 1, 2] as const) {
    if (seat === mySeat) continue;
    const need = seatSizes[seat];
    hands[seat] = pool.slice(offset, offset + need);
    offset += need;
  }
  return hands;
}

/**
 * Bounded determinized Alpha-Beta endgame solver (fair: uses only sampled unseen pools).
 * Returns +100 if landlord wins, -100 if peasants win (or heuristic eval on timeout).
 */
function runEndgamePimcSearch(
  state: GameState,
  seat: SeatIndex,
  target: Combo | null,
  candidates: Array<Combo | null>,
  totalBudgetMs: number,
): Combo | null | undefined {
  const landlordSeat = state.landlordSeat ?? 0;
  const myRole = getRole(seat, landlordSeat);
  const startAll = nowMs();
  const numSamples = 3;
  const perSampleMs = Math.max(2, totalBudgetMs / numSamples);
  const seatSizes: [number, number, number] = [
    state.hands[0].length,
    state.hands[1].length,
    state.hands[2].length,
  ];

  const votes = new Array<number>(candidates.length).fill(0);
  let completedSamples = 0;

  for (let sample = 0; sample < numSamples; sample++) {
    if (nowMs() - startAll >= totalBudgetMs) break;
    const deadline = nowMs() + perSampleMs;
    let timedOut = false;

    const sampledHands = sampleUnseenDeals(
      state.hands[seat],
      state.playedCards,
      seat,
      seatSizes,
      (state.matchId + 1) * 997 + state.turnNumber * 31 + sample * 173,
    );

    const search = (
      hands: [Card[], Card[], Card[]],
      turn: SeatIndex,
      lastPlay: Combo | null,
      lastSeat: SeatIndex | null,
      passes: number,
      depth: number,
      alpha: number,
      beta: number,
    ): number => {
      if (nowMs() >= deadline) {
        timedOut = true;
        return 0;
      }
      if (hands[0].length === 0) return getRole(0, landlordSeat) === 'landlord' ? 100 : -100;
      if (hands[1].length === 0) return getRole(1, landlordSeat) === 'landlord' ? 100 : -100;
      if (hands[2].length === 0) return getRole(2, landlordSeat) === 'landlord' ? 100 : -100;
      if (depth >= 12) {
        // Lightweight leaf evaluation from landlord perspective
        const lTurns = partitionHand(hands[landlordSeat]).turns;
        const p1 = nextSeat(landlordSeat);
        const p2 = prevSeat(landlordSeat);
        const bestPeasant = Math.min(
          partitionHand(hands[p1]).turns,
          partitionHand(hands[p2]).turns,
        );
        return (bestPeasant - lTurns) * 8;
      }

      const isMaximizing = getRole(turn, landlordSeat) === 'landlord';
      const activeTarget = passes >= 2 || lastSeat === turn ? null : lastPlay;
      const moves: Array<Combo | null> = activeTarget
        ? [...findAllBeatingPlays(hands[turn], activeTarget).slice(0, 6), null]
        : generateLeadCandidates(hands[turn]).slice(0, 6);

      if (moves.length === 0) return isMaximizing ? -50 : 50;

      let bestVal = isMaximizing ? -999 : 999;
      for (const mv of moves) {
        let nextHands = hands;
        let nextLastPlay = activeTarget;
        let nextLastSeat = lastSeat;
        let nextPasses = passes;
        if (mv === null) {
          nextPasses++;
        } else {
          nextHands = [hands[0], hands[1], hands[2]] as [Card[], Card[], Card[]];
          nextHands[turn] = removeCards(hands[turn], mv.cards);
          nextLastPlay = mv;
          nextLastSeat = turn;
          nextPasses = 0;
        }
        const val = search(
          nextHands,
          nextSeat(turn),
          nextLastPlay,
          nextLastSeat,
          nextPasses,
          depth + 1,
          alpha,
          beta,
        );
        if (timedOut) return 0;

        if (isMaximizing) {
          if (val > bestVal) bestVal = val;
          if (bestVal > alpha) alpha = bestVal;
          if (beta <= alpha) break;
        } else {
          if (val < bestVal) bestVal = val;
          if (bestVal < beta) beta = bestVal;
          if (beta <= alpha) break;
        }
      }
      return bestVal;
    };

    const sampleScores: number[] = [];
    for (let i = 0; i < candidates.length; i++) {
      const mv = candidates[i];
      let nextHands = sampledHands;
      let nextLastPlay = target;
      let nextLastSeat = state.lastPlaySeat;
      let nextPasses = state.consecutivePasses;
      if (mv === null) {
        nextPasses++;
      } else {
        nextHands = [
          sampledHands[0],
          sampledHands[1],
          sampledHands[2],
        ] as [Card[], Card[], Card[]];
        nextHands[seat] = removeCards(sampledHands[seat], mv.cards);
        nextLastPlay = mv;
        nextLastSeat = seat;
        nextPasses = 0;
      }
      const val = search(
        nextHands,
        nextSeat(seat),
        nextLastPlay,
        nextLastSeat,
        nextPasses,
        1,
        -999,
        999,
      );
      sampleScores.push(myRole === 'landlord' ? val : -val);
      if (timedOut) break;
    }

    if (!timedOut) {
      completedSamples++;
      for (let i = 0; i < candidates.length; i++) {
        votes[i] += sampleScores[i];
      }
    }
  }

  if (completedSamples === 0) return undefined;
  let bestIdx = 0;
  for (let i = 1; i < votes.length; i++) {
    if (votes[i] > votes[bestIdx]) bestIdx = i;
  }
  return candidates[bestIdx];
}

function chooseLeadTactical(
  state: GameState,
  seat: SeatIndex,
  hand: Card[],
  difficulty: Difficulty,
  counter: CardCounter,
): Combo {
  const oneShot = isOneShotWin(hand, null);
  if (oneShot) return oneShot;

  if (difficulty === 'hard') {
    const guaranteed = findGuaranteedWinningLead(hand, counter);
    if (guaranteed) return guaranteed;
  }

  const candidates = generateLeadCandidates(hand);
  const landlordSeat = state.landlordSeat ?? 0;
  const role = getRole(seat, landlordSeat);
  const oppCounts =
    role === 'landlord'
      ? [state.hands[nextSeat(seat)].length, state.hands[prevSeat(seat)].length]
      : [state.hands[landlordSeat].length];
  const minOppCount = Math.min(...oppCounts);
  const isUpstreamPeasant =
    role === 'peasant' && nextSeat(seat) === landlordSeat;
  const teammateSeat =
    role === 'peasant'
      ? (nextSeat(seat) === landlordSeat ? prevSeat(seat) : nextSeat(seat))
      : null;
  const teammateCount =
    teammateSeat !== null ? state.hands[teammateSeat].length : 99;

  // Easy: mostly pick smallest non-bomb lead
  if (difficulty === 'easy') {
    const ordered = candidates.slice().sort((a, b) => {
      const ab = a.type === 'bomb' || a.type === 'rocket' ? 1 : 0;
      const bb = b.type === 'bomb' || b.type === 'rocket' ? 1 : 0;
      if (ab !== bb) return ab - bb;
      return a.mainRank - b.mainRank;
    });
    return ordered[0];
  }

  // Score each lead candidate
  const basePart = partitionHand(hand);
  let bestCombo = candidates[0];
  let bestScore = -Infinity;

  for (const c of candidates) {
    const rem = removeCards(hand, c.cards);
    const remPart = partitionHand(rem);
    let score = (remPart.score - basePart.score) + (rem.length === 0 ? 1000 : 0);

    // Favor clearing multi-card patterns early
    if (
      c.type === 'airplane' ||
      c.type === 'airplane_single' ||
      c.type === 'airplane_pair'
    ) {
      score += 8;
    } else if (c.type === 'double_straight') {
      score += 6;
    } else if (c.type === 'straight') {
      score += 5;
    } else if (
      c.type === 'triple_single' ||
      c.type === 'triple_pair' ||
      c.type === 'triple'
    ) {
      score += 3.5;
    }

    // Prefer lower mainRank when leading normal cards
    if (c.type !== 'bomb' && c.type !== 'rocket') {
      score += (15 - c.mainRank) * 0.4;
    }

    // Keep bombs/rockets for control unless nearly done
    if (c.type === 'bomb' || c.type === 'rocket') {
      if (remPart.turns <= 1) score += 25;
      else score -= 32;
    }

    // Guard against opponent on 1 card (报单!)
    if (minOppCount === 1) {
      if (c.type === 'single') {
        if (counter.isHighestUnseenSingle(c.mainRank)) score += 10;
        else if (c.mainRank <= 13) score -= 22;
      } else {
        score += 7;
      }
    } else if (minOppCount === 2) {
      if (c.type === 'pair' && c.mainRank <= 12) score -= 10;
    }

    // Hard upstream peasant blocking (地主上家顶牌)
    if (difficulty === 'hard' && isUpstreamPeasant) {
      if (state.hands[landlordSeat].length <= 4 && c.type === 'single') {
        if (c.mainRank >= 12 && c.mainRank <= 15) score += 8;
        else if (c.mainRank <= 9) score -= 10;
      }
      // Feed teammate if teammate has 1 card left
      if (teammateCount === 1 && c.type === 'single' && c.mainRank <= 9) {
        score += 12;
      }
    }

    // Bonus if combo is unbeatable control card while opponent is dangerous
    if (difficulty === 'hard' && minOppCount <= 3 && isComboUnbeatable(c, counter)) {
      score += 6;
    }

    if (score > bestScore) {
      bestScore = score;
      bestCombo = c;
    }
  }

  // Hard PIMC check in endgame
  if (
    difficulty === 'hard' &&
    hand.length <= 7 &&
    state.hands[0].length + state.hands[1].length + state.hands[2].length <= 18
  ) {
    const shortList = candidates
      .slice()
      .sort((a, b) => comboLeadOrder(a) - comboLeadOrder(b))
      .slice(0, 6);
    const pimcPick = runEndgamePimcSearch(state, seat, null, shortList, 12);
    if (pimcPick) return pimcPick;
  }

  return bestCombo;
}

function chooseFollowTactical(
  state: GameState,
  seat: SeatIndex,
  hand: Card[],
  target: Combo,
  difficulty: Difficulty,
  counter: CardCounter,
): Combo | null {
  const oneShot = isOneShotWin(hand, target);
  if (oneShot) return oneShot;

  const beating = findAllBeatingPlays(hand, target);
  if (beating.length === 0) return null;

  const landlordSeat = state.landlordSeat ?? 0;
  const myRole = getRole(seat, landlordSeat);
  const lastSeat = state.lastPlaySeat ?? prevSeat(seat);
  const lastRole = getRole(lastSeat, landlordSeat);
  const isTeammateLead = myRole === 'peasant' && lastRole === 'peasant';
  const lastCount = state.hands[lastSeat].length;
  const oppDanger =
    myRole === 'landlord'
      ? Math.min(
          state.hands[nextSeat(seat)].length,
          state.hands[prevSeat(seat)].length,
        ) <= 3
      : state.hands[landlordSeat].length <= 3;

  // Easy: play smallest non-bomb beating move (unless teammate played high card)
  if (difficulty === 'easy') {
    if (isTeammateLead && (target.mainRank >= 12 || lastCount <= 3)) {
      return null;
    }
    const natural = beating.filter((c) => c.type !== 'bomb' && c.type !== 'rocket');
    if (natural.length > 0) return natural[0];
    return oppDanger ? beating[0] : null;
  }

  // Teammate protection: NEVER bomb a teammate! Pass if teammate holds strong control or <= 4 cards.
  const isUpstreamPeasant =
    myRole === 'peasant' && nextSeat(seat) === landlordSeat;

  if (isTeammateLead) {
    if (lastCount <= 3) return null;
    if (
      target.type === 'bomb' ||
      target.type === 'rocket' ||
      target.mainRank >= 14
    ) {
      return null;
    }
    if (
      difficulty === 'hard' &&
      isUpstreamPeasant &&
      lastCount <= 5 &&
      target.mainRank >= 11
    ) {
      return null;
    }
  }

  // Filter out bombs against teammate completely
  const pool = isTeammateLead
    ? beating.filter((c) => c.type !== 'bomb' && c.type !== 'rocket')
    : beating;
  if (pool.length === 0) return null;

  const basePart = partitionHand(hand);
  let bestMove: Combo | null = null;
  let bestScore = isTeammateLead ? 3.5 : oppDanger ? -14 : -1.5;

  for (const mv of pool) {
    const rem = removeCards(hand, mv.cards);
    const remPart = partitionHand(rem);
    const isBomb = mv.type === 'bomb' || mv.type === 'rocket';

    let score = remPart.score - basePart.score;

    // Slight preference for smaller rank when beating
    if (!isBomb) {
      score += (15 - mv.mainRank) * 0.35;
    }

    // Teammate lead: only overtake if it barely costs anything and improves hand dramatically
    if (isTeammateLead) {
      if (target.mainRank >= 12) score -= 9;
      if (mv.mainRank >= 15) score -= 12;
      if (mv.type === 'single' && mv.mainRank <= 12 && remPart.turns <= basePart.turns) {
        score += 2;
      }
    } else {
      // Opponent lead: encourage taking control
      score += 4;
      if (oppDanger) score += 9;
      // Upstream peasant blocking landlord with medium-high single/pair
      if (
        difficulty === 'hard' &&
        isUpstreamPeasant &&
        lastSeat === landlordSeat &&
        mv.mainRank >= 13 &&
        mv.mainRank <= 15 &&
        !isBomb
      ) {
        score += 6;
      }
    }

    // Bomb / Rocket discipline
    if (isBomb) {
      if (remPart.turns <= 2) score += 28;
      else if (!isTeammateLead && lastCount <= 3) score += 26;
      else if (!isTeammateLead && lastCount <= 5 && target.cards.length >= 4) score += 12;
      else if (mv.type === 'rocket') score -= 28;
      else score -= 20;
    }

    // Bonus if following gives us guaranteed win sequence
    if (difficulty === 'hard' && rem.length > 0 && rem.length <= 8) {
      if (findGuaranteedWinningLead(rem, counter)) {
        score += 22;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
    }
  }

  // Hard PIMC check in endgame
  if (
    difficulty === 'hard' &&
    !isTeammateLead &&
    hand.length <= 7 &&
    state.hands[0].length + state.hands[1].length + state.hands[2].length <= 18
  ) {
    const shortList: Array<Combo | null> = [...pool.slice(0, 5), null];
    const pimcPick = runEndgamePimcSearch(state, seat, target, shortList, 12);
    if (pimcPick !== undefined) return pimcPick;
  }

  return bestMove;
}

/**
 * Main AI decision entry point. Returns card IDs to play, or null to Pass (不出).
 * Guarantees zero peeking at opponents' actual hidden hands.
 */
export function chooseAiMove(
  state: GameState,
  seat: SeatIndex,
  difficulty: Difficulty,
): string[] | null {
  const hand = state.hands[seat];
  if (hand.length === 0) return null;

  const isLeading =
    state.lastPlay === null ||
    state.lastPlaySeat === null ||
    state.lastPlaySeat === seat ||
    state.consecutivePasses >= 2;

  const counter = buildCardCounter(hand, state.playedCards);

  const chosen = isLeading
    ? chooseLeadTactical(state, seat, hand, difficulty, counter)
    : chooseFollowTactical(
        state,
        seat,
        hand,
        state.lastPlay!,
        difficulty,
        counter,
      );

  return chosen ? chosen.cards.map((c) => c.id) : null;
}
