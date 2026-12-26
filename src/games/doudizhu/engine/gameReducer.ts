import { analyzeCombo } from './combo';
import { dealCards, sortCards } from './deck';
import { computeSettlement, getComboActionBonus } from './scoring';
import {
  type ActionBonusEvent,
  type Card,
  type DoubleChoice,
  type GameAction,
  type GameConfig,
  type GameState,
  nextSeat,
  type SeatActionTag,
  type SeatIndex,
} from './types';

const MAX_REDEALS = 5;

function createEmptyActions(): [SeatActionTag, SeatActionTag, SeatActionTag] {
  return [{ kind: 'none' }, { kind: 'none' }, { kind: 'none' }];
}

function dealIntoState(
  base: GameState,
  rng?: () => number,
  startingBidSeat?: SeatIndex,
  redealCount = 0,
): GameState {
  const dealt = dealCards(rng);
  const startSeat =
    startingBidSeat ?? ((Math.floor((rng ?? Math.random)() * 3) as SeatIndex));
  return {
    ...base,
    phase: 'bidding',
    hands: dealt.hands,
    bottomCards: dealt.bottomCards,
    currentSeat: startSeat,
    startingBidSeat: startSeat,
    highestBid: 0,
    highestBidSeat: null,
    bidHistory: [],
    redealCount,
    landlordSeat: null,
    doubleChoices: [null, null, null],
    lastPlay: null,
    lastPlaySeat: null,
    consecutivePasses: 0,
    playedCards: [],
    seatLastAction: createEmptyActions(),
    bombCount: 0,
    rocketCount: 0,
    landlordPlayCount: 0,
    peasantPlayCount: 0,
    turnNumber: 0,
    actionBonusEvents: [],
    winnerSeat: null,
    settlement: null,
  };
}

export function createInitialGameState(
  config: GameConfig = {
    difficulty: 'medium',
    scoringConfig: { baseScore: 20, mode: 'dual' },
  },
): GameState {
  return {
    phase: 'idle',
    difficulty: config.difficulty,
    scoringConfig: config.scoringConfig,
    hands: [[], [], []],
    bottomCards: [],
    currentSeat: 0,
    startingBidSeat: config.startingSeat ?? 0,
    highestBid: 0,
    highestBidSeat: null,
    bidHistory: [],
    redealCount: 0,
    landlordSeat: null,
    doubleChoices: [null, null, null],
    lastPlay: null,
    lastPlaySeat: null,
    consecutivePasses: 0,
    playedCards: [],
    seatLastAction: createEmptyActions(),
    bombCount: 0,
    rocketCount: 0,
    landlordPlayCount: 0,
    peasantPlayCount: 0,
    turnNumber: 0,
    actionBonusEvents: [],
    winnerSeat: null,
    settlement: null,
    matchId: 0,
  };
}

function finalizeLandlord(
  state: GameState,
  landlordSeat: SeatIndex,
  bidScore: 1 | 2 | 3,
  seatLastAction: [SeatActionTag, SeatActionTag, SeatActionTag],
  bidHistory: Array<{ seat: SeatIndex; score: 0 | 1 | 2 | 3 }>,
): GameState {
  const newHands: [Card[], Card[], Card[]] = [
    state.hands[0],
    state.hands[1],
    state.hands[2],
  ];
  newHands[landlordSeat] = sortCards(
    [...newHands[landlordSeat], ...state.bottomCards],
    'rank',
  );
  return {
    ...state,
    phase: 'doubling',
    hands: newHands,
    landlordSeat,
    highestBid: bidScore,
    highestBidSeat: landlordSeat,
    bidHistory,
    currentSeat: 0,
    doubleChoices: [null, null, null],
    seatLastAction,
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'RESET_TO_LOBBY':
      return {
        ...state,
        phase: 'idle',
        winnerSeat: null,
        settlement: null,
      };

    case 'SET_CHEAT_MULTIPLIER':
      return {
        ...state,
        scoringConfig: {
          ...state.scoringConfig,
          cheatMultiplier: Math.max(1, action.multiplier),
        },
      };

    case 'FORCE_PLAYER_LEAD':
      if (state.phase !== 'playing') return state;
      return {
        ...state,
        lastPlay: null,
        lastPlaySeat: 0,
        consecutivePasses: 0,
        currentSeat: 0,
        seatLastAction: createEmptyActions(),
      };

    case 'START_MATCH': {
      const difficulty = action.config?.difficulty ?? state.difficulty;
      const scoringConfig = action.config?.scoringConfig ?? state.scoringConfig;
      const nextBase: GameState = {
        ...state,
        difficulty,
        scoringConfig,
        matchId: state.matchId + 1,
      };
      return dealIntoState(
        nextBase,
        action.config?.rng,
        action.config?.startingSeat,
        0,
      );
    }

    case 'PLACE_BID': {
      if (state.phase !== 'bidding' || action.seat !== state.currentSeat) {
        return state;
      }
      const score = action.score;
      if (score !== 0 && score <= state.highestBid) {
        return state;
      }

      const bidHistory = [...state.bidHistory, { seat: action.seat, score }];
      const seatLastAction: [SeatActionTag, SeatActionTag, SeatActionTag] = [
        state.seatLastAction[0],
        state.seatLastAction[1],
        state.seatLastAction[2],
      ];
      seatLastAction[action.seat] = { kind: 'bid', score };

      const highestBid = score > state.highestBid ? score : state.highestBid;
      const highestBidSeat =
        score > state.highestBid ? action.seat : state.highestBidSeat;

      // Immediate bid 3 wins Landlord
      if (score === 3) {
        return finalizeLandlord(
          state,
          action.seat,
          3,
          seatLastAction,
          bidHistory,
        );
      }

      // All 3 players have bid
      if (bidHistory.length >= 3) {
        if (highestBidSeat !== null && highestBid > 0) {
          return finalizeLandlord(
            state,
            highestBidSeat,
            highestBid as 1 | 2 | 3,
            seatLastAction,
            bidHistory,
          );
        }
        // All 3 passed: redeal up to MAX_REDEALS, then force seat 0 as landlord at bid 1
        if (state.redealCount >= MAX_REDEALS) {
          return finalizeLandlord(state, 0, 1, seatLastAction, bidHistory);
        }
        return dealIntoState(
          state,
          undefined,
          nextSeat(state.startingBidSeat),
          state.redealCount + 1,
        );
      }

      return {
        ...state,
        highestBid,
        highestBidSeat,
        bidHistory,
        seatLastAction,
        currentSeat: nextSeat(action.seat),
      };
    }

    case 'CHOOSE_DOUBLE': {
      if (state.phase !== 'doubling') return state;
      if (state.doubleChoices[action.seat] !== null) return state;

      const doubleChoices: [
        DoubleChoice | null,
        DoubleChoice | null,
        DoubleChoice | null,
      ] = [
        state.doubleChoices[0],
        state.doubleChoices[1],
        state.doubleChoices[2],
      ];
      doubleChoices[action.seat] = action.choice;

      const seatLastAction: [SeatActionTag, SeatActionTag, SeatActionTag] = [
        state.seatLastAction[0],
        state.seatLastAction[1],
        state.seatLastAction[2],
      ];
      seatLastAction[action.seat] = { kind: 'double', choice: action.choice };

      const allChosen = doubleChoices.every((c) => c !== null);
      if (allChosen) {
        return {
          ...state,
          phase: 'playing',
          doubleChoices,
          seatLastAction: createEmptyActions(),
          currentSeat: state.landlordSeat ?? 0,
        };
      }

      return {
        ...state,
        doubleChoices,
        seatLastAction,
        currentSeat: nextSeat(action.seat),
      };
    }

    case 'PLAY_CARDS': {
      if (state.phase !== 'playing' || action.seat !== state.currentSeat) {
        return state;
      }
      if (action.cardIds.length === 0) return state;

      const hand = state.hands[action.seat];
      const idSet = new Set(action.cardIds);
      const selectedCards = hand.filter((c) => idSet.has(c.id));
      if (selectedCards.length !== idSet.size) return state;

      const isLeading =
        state.lastPlay === null ||
        state.lastPlaySeat === null ||
        state.lastPlaySeat === action.seat ||
        state.consecutivePasses >= 2;

      const combo = analyzeCombo(selectedCards, isLeading ? null : state.lastPlay);
      if (!combo) return state;

      const remainingHand = hand.filter((c) => !idSet.has(c.id));
      const newHands: [Card[], Card[], Card[]] = [
        state.hands[0],
        state.hands[1],
        state.hands[2],
      ];
      newHands[action.seat] = remainingHand;

      const nextTurn = state.turnNumber + 1;
      const isBomb = combo.type === 'bomb';
      const isRocket = combo.type === 'rocket';
      const bonusPoints = getComboActionBonus(combo);
      const actionBonusEvents: ActionBonusEvent[] =
        bonusPoints > 0
          ? [
              ...state.actionBonusEvents,
              {
                seat: action.seat,
                comboType: combo.type,
                label: combo.label,
                points: bonusPoints,
                turnNumber: nextTurn,
              },
            ]
          : state.actionBonusEvents;

      const seatLastAction: [SeatActionTag, SeatActionTag, SeatActionTag] =
        isLeading
          ? createEmptyActions()
          : [
              state.seatLastAction[0],
              state.seatLastAction[1],
              state.seatLastAction[2],
            ];
      seatLastAction[action.seat] = { kind: 'play', combo };

      const isLandlord = action.seat === state.landlordSeat;
      const nextState: GameState = {
        ...state,
        hands: newHands,
        lastPlay: combo,
        lastPlaySeat: action.seat,
        consecutivePasses: 0,
        playedCards: [...state.playedCards, ...selectedCards],
        seatLastAction,
        bombCount: state.bombCount + (isBomb ? 1 : 0),
        rocketCount: state.rocketCount + (isRocket ? 1 : 0),
        landlordPlayCount: state.landlordPlayCount + (isLandlord ? 1 : 0),
        peasantPlayCount: state.peasantPlayCount + (isLandlord ? 0 : 1),
        turnNumber: nextTurn,
        actionBonusEvents,
      };

      if (remainingHand.length === 0) {
        const settlement = computeSettlement(nextState, action.seat);
        return {
          ...nextState,
          phase: 'finished',
          winnerSeat: action.seat,
          settlement,
        };
      }

      return {
        ...nextState,
        currentSeat: nextSeat(action.seat),
      };
    }

    case 'PASS_TURN': {
      if (state.phase !== 'playing' || action.seat !== state.currentSeat) {
        return state;
      }
      const isLeading =
        state.lastPlay === null ||
        state.lastPlaySeat === null ||
        state.lastPlaySeat === action.seat ||
        state.consecutivePasses >= 2;
      if (isLeading) return state;

      const newConsecutive = state.consecutivePasses + 1;
      const seatLastAction: [SeatActionTag, SeatActionTag, SeatActionTag] = [
        state.seatLastAction[0],
        state.seatLastAction[1],
        state.seatLastAction[2],
      ];
      seatLastAction[action.seat] = { kind: 'pass' };

      if (newConsecutive >= 2) {
        // Trick cleared, return free lead to the last player who played
        return {
          ...state,
          lastPlay: null,
          consecutivePasses: 0,
          currentSeat: state.lastPlaySeat ?? nextSeat(action.seat),
          seatLastAction,
        };
      }

      return {
        ...state,
        consecutivePasses: newConsecutive,
        currentSeat: nextSeat(action.seat),
        seatLastAction,
      };
    }
  }
}
