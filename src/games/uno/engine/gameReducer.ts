import { createUnoDeck, shuffleUnoDeck, sortUnoHand, unoCardFullName } from './deck';
import { canPlayUnoCard } from './rules';
import { computeUnoSettlement } from './scoring';
import {
  stepUnoSeat,
  UNO_COLOR_LABELS,
  UNO_SEAT_NAMES,
  type UnoAction,
  type UnoCard,
  type UnoColor,
  type UnoSeat,
  type UnoState,
} from './types';

function emptyHands(): [UnoCard[], UnoCard[], UnoCard[], UnoCard[]] {
  return [[], [], [], []];
}

export function createInitialUnoState(
  config: {
    difficulty?: 'easy' | 'medium' | 'hard';
    baseScore?: number;
    cheatMultiplier?: number;
  } = {},
): UnoState {
  return {
    phase: 'idle',
    difficulty: config.difficulty ?? 'medium',
    baseScore: config.baseScore ?? 20,
    cheatMultiplier: Math.max(1, config.cheatMultiplier ?? 1),
    drawPile: [],
    discardPile: [],
    hands: emptyHands(),
    currentSeat: 0,
    direction: 1,
    activeColor: 'red',
    pendingDraw: 0,
    pendingWildCard: null,
    drawnPlayableId: null,
    unoCalled: [false, false, false, false],
    lastBanner: null,
    winnerSeat: null,
    settlement: null,
    matchId: 0,
  };
}

function drawFromPiles(
  drawPile: UnoCard[],
  discardPile: UnoCard[],
  count: number,
): { drawn: UnoCard[]; drawPile: UnoCard[]; discardPile: UnoCard[] } {
  let pile = drawPile.slice();
  let discard = discardPile.slice();
  const drawn: UnoCard[] = [];

  for (let i = 0; i < count; i++) {
    if (pile.length === 0) {
      if (discard.length <= 1) break;
      const top = discard[discard.length - 1];
      const recycle = discard.slice(0, -1);
      pile = shuffleUnoDeck(recycle);
      discard = [top];
    }
    const card = pile.shift();
    if (card) drawn.push(card);
  }
  return { drawn, drawPile: pile, discardPile: discard };
}

function applyPlayEffects(
  state: UnoState,
  seat: UnoSeat,
  card: UnoCard,
  newHands: [UnoCard[], UnoCard[], UnoCard[], UnoCard[]],
  newDiscard: UnoCard[],
  chosenColor?: UnoColor,
): UnoState {
  const newColor: UnoColor =
    card.color === 'wild' ? (chosenColor ?? state.activeColor) : card.color;

  // Check Win
  if (newHands[seat].length === 0) {
    const preFinish: UnoState = {
      ...state,
      hands: newHands,
      discardPile: newDiscard,
      activeColor: newColor,
      pendingDraw: 0,
      pendingWildCard: null,
      drawnPlayableId: null,
    };
    const settlement = computeUnoSettlement(preFinish, seat);
    return {
      ...preFinish,
      phase: 'finished',
      winnerSeat: seat,
      lastBanner: `${UNO_SEAT_NAMES[seat]} 清空手牌获胜！`,
      settlement,
    };
  }

  let direction = state.direction;
  let pendingDraw = state.pendingDraw;
  let stepCount = 1;
  let banner: string | null = `${UNO_SEAT_NAMES[seat]} · ${unoCardFullName(card)}`;

  if (card.value === 'reverse') {
    direction = (direction * -1) as 1 | -1;
    banner = `${UNO_SEAT_NAMES[seat]} · 反转方向!`;
  } else if (card.value === 'skip') {
    stepCount = 2;
    banner = `${UNO_SEAT_NAMES[seat]} · 跳过下家!`;
  } else if (card.value === 'draw2') {
    pendingDraw += 2;
    banner = `${UNO_SEAT_NAMES[seat]} · 罚摸 +2（累计 +${pendingDraw}）!`;
  } else if (card.value === 'wild4') {
    pendingDraw += 4;
    banner = `${UNO_SEAT_NAMES[seat]} · 王牌 +4 → ${UNO_COLOR_LABELS[newColor]}（累计 +${pendingDraw}）!`;
  } else if (card.value === 'wild') {
    banner = `${UNO_SEAT_NAMES[seat]} · 变色为 ${UNO_COLOR_LABELS[newColor]}!`;
  }

  const unoCalled = state.unoCalled.slice() as [boolean, boolean, boolean, boolean];
  if (newHands[seat].length > 1) {
    unoCalled[seat] = false;
  } else if (seat !== 0 && Math.random() < 0.85) {
    // AI remembers to shout UNO most of the time (15% chance player can catch them!)
    unoCalled[seat] = true;
  }

  return {
    ...state,
    phase: 'playing',
    hands: newHands,
    discardPile: newDiscard,
    direction,
    activeColor: newColor,
    pendingDraw,
    pendingWildCard: null,
    drawnPlayableId: null,
    unoCalled,
    currentSeat: stepUnoSeat(seat, direction, stepCount),
    lastBanner: banner,
  };
}

export function unoReducer(state: UnoState, action: UnoAction): UnoState {
  switch (action.type) {
    case 'RESET_TO_LOBBY':
      return {
        ...state,
        phase: 'idle',
        settlement: null,
        winnerSeat: null,
        lastBanner: null,
        pendingWildCard: null,
      };

    case 'SET_CHEAT_MULTIPLIER':
      return {
        ...state,
        cheatMultiplier: Math.max(1, action.multiplier),
      };

    case 'START_MATCH': {
      const deck = shuffleUnoDeck(createUnoDeck(), action.config?.rng);
      const hands = emptyHands();
      let offset = 0;
      for (const s of [0, 1, 2, 3] as const) {
        hands[s] = sortUnoHand(deck.slice(offset, offset + 7));
        offset += 7;
      }
      // Pick first non-wild number card as starting top card
      const rest = deck.slice(offset);
      const starterIdx = rest.findIndex(
        (c) =>
          c.color !== 'wild' &&
          c.value !== 'skip' &&
          c.value !== 'reverse' &&
          c.value !== 'draw2',
      );
      const startCard = starterIdx >= 0 ? rest.splice(starterIdx, 1)[0] : rest.shift()!;
      const activeColor: UnoColor =
        startCard.color === 'wild' ? 'red' : startCard.color;

      return {
        ...state,
        phase: 'playing',
        difficulty: action.config?.difficulty ?? state.difficulty,
        baseScore: action.config?.baseScore ?? state.baseScore,
        cheatMultiplier: Math.max(
          1,
          action.config?.cheatMultiplier ?? state.cheatMultiplier,
        ),
        drawPile: rest,
        discardPile: [startCard],
        hands,
        currentSeat: action.config?.startingSeat ?? 0,
        direction: 1,
        activeColor,
        pendingDraw: 0,
        pendingWildCard: null,
        drawnPlayableId: null,
        unoCalled: [false, false, false, false],
        lastBanner: null,
        winnerSeat: null,
        settlement: null,
        matchId: state.matchId + 1,
      };
    }

    case 'CALL_UNO': {
      if (state.phase !== 'playing') return state;
      if (state.hands[action.seat].length > 2) return state;
      const unoCalled = state.unoCalled.slice() as [boolean, boolean, boolean, boolean];
      unoCalled[action.seat] = true;
      return {
        ...state,
        unoCalled,
        lastBanner: `${UNO_SEAT_NAMES[action.seat]} 喊出 UNO!`,
      };
    }

    case 'CATCH_UNO': {
      if (state.phase !== 'playing') return state;
      const t = action.targetSeat;
      if (state.hands[t].length !== 1 || state.unoCalled[t]) return state;
      const res = drawFromPiles(state.drawPile, state.discardPile, 2);
      const newHands = state.hands.slice() as [UnoCard[], UnoCard[], UnoCard[], UnoCard[]];
      newHands[t] = sortUnoHand([...newHands[t], ...res.drawn]);
      const unoCalled = state.unoCalled.slice() as [boolean, boolean, boolean, boolean];
      unoCalled[t] = false;
      return {
        ...state,
        hands: newHands,
        drawPile: res.drawPile,
        discardPile: res.discardPile,
        unoCalled,
        lastBanner: `${UNO_SEAT_NAMES[t]} 忘记喊 UNO，罚摸 2 张!`,
      };
    }

    case 'PLAY_CARD': {
      if (state.phase !== 'playing' || action.seat !== state.currentSeat) {
        return state;
      }
      const hand = state.hands[action.seat];
      const idx = hand.findIndex((c) => c.id === action.cardId);
      if (idx < 0) return state;
      if (state.drawnPlayableId && action.cardId !== state.drawnPlayableId) {
        return state;
      }

      const card = hand[idx];
      const top = state.discardPile[state.discardPile.length - 1];
      if (!canPlayUnoCard(card, top, state.activeColor, state.pendingDraw)) {
        return state;
      }

      const newHands = state.hands.slice() as [UnoCard[], UnoCard[], UnoCard[], UnoCard[]];
      newHands[action.seat] = hand.filter((_, i) => i !== idx);
      const newDiscard = [...state.discardPile, card];

      // Wild card without pre-chosen color (player picks color in UI)
      if (card.color === 'wild' && !action.chosenColor && newHands[action.seat].length > 0) {
        return {
          ...state,
          phase: 'choosing_color',
          hands: newHands,
          discardPile: newDiscard,
          pendingWildCard: card,
          drawnPlayableId: null,
        };
      }

      return applyPlayEffects(
        state,
        action.seat,
        card,
        newHands,
        newDiscard,
        action.chosenColor,
      );
    }

    case 'CHOOSE_WILD_COLOR': {
      if (
        state.phase !== 'choosing_color' ||
        action.seat !== state.currentSeat ||
        !state.pendingWildCard
      ) {
        return state;
      }
      const newHands = state.hands.slice() as [UnoCard[], UnoCard[], UnoCard[], UnoCard[]];
      return applyPlayEffects(
        state,
        action.seat,
        state.pendingWildCard,
        newHands,
        state.discardPile,
        action.color,
      );
    }

    case 'DRAW_CARD': {
      if (state.phase !== 'playing' || action.seat !== state.currentSeat) {
        return state;
      }
      if (state.drawnPlayableId) return state;

      // Penalty stack draw (+2 / +4 / ...)
      if (state.pendingDraw > 0) {
        const res = drawFromPiles(
          state.drawPile,
          state.discardPile,
          state.pendingDraw,
        );
        const newHands = state.hands.slice() as [UnoCard[], UnoCard[], UnoCard[], UnoCard[]];
        newHands[action.seat] = sortUnoHand([...newHands[action.seat], ...res.drawn]);
        return {
          ...state,
          hands: newHands,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          pendingDraw: 0,
          currentSeat: stepUnoSeat(action.seat, state.direction, 1),
          lastBanner: `${UNO_SEAT_NAMES[action.seat]} 罚摸 ${res.drawn.length} 张!`,
        };
      }

      // Normal 1-card draw
      const res = drawFromPiles(state.drawPile, state.discardPile, 1);
      if (res.drawn.length === 0) {
        return {
          ...state,
          currentSeat: stepUnoSeat(action.seat, state.direction, 1),
        };
      }
      const drawnCard = res.drawn[0];
      const newHands = state.hands.slice() as [UnoCard[], UnoCard[], UnoCard[], UnoCard[]];
      newHands[action.seat] = sortUnoHand([...newHands[action.seat], drawnCard]);
      const top = res.discardPile[res.discardPile.length - 1];
      const playableNow = canPlayUnoCard(
        drawnCard,
        top,
        state.activeColor,
        0,
      );

      if (playableNow && action.seat === 0) {
        return {
          ...state,
          hands: newHands,
          drawPile: res.drawPile,
          discardPile: res.discardPile,
          drawnPlayableId: drawnCard.id,
          lastBanner: `摸到「${unoCardFullName(drawnCard)}」，可直接打出或点过`,
        };
      }

      return {
        ...state,
        hands: newHands,
        drawPile: res.drawPile,
        discardPile: res.discardPile,
        drawnPlayableId: playableNow ? drawnCard.id : null,
        currentSeat: playableNow
          ? action.seat
          : stepUnoSeat(action.seat, state.direction, 1),
        lastBanner: `${UNO_SEAT_NAMES[action.seat]} 摸了 1 张牌`,
      };
    }

    case 'PASS_AFTER_DRAW': {
      if (state.phase !== 'playing' || action.seat !== state.currentSeat) {
        return state;
      }
      return {
        ...state,
        drawnPlayableId: null,
        currentSeat: stepUnoSeat(action.seat, state.direction, 1),
      };
    }
  }
}
