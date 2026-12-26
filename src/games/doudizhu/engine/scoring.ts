import type {
  Combo,
  ComboType,
  GameState,
  MatchSettlement,
  MultiplierBreakdown,
  SeatIndex,
  SeatSettlement,
} from './types';
import { getRole } from './types';

export interface ComboBonusRuleMeta {
  readonly comboType: ComboType | 'airplane_all';
  readonly name: string;
  readonly formulaText: string;
  readonly multiplierNote: string;
  readonly example: string;
}

export const COMBO_BONUS_RULES: readonly ComboBonusRuleMeta[] = [
  {
    comboType: 'rocket',
    name: '王炸 (火箭)',
    formulaText: '+80 分',
    multiplierNote: '牌桌倍率 ×2',
    example: '大王 + 小王',
  },
  {
    comboType: 'bomb',
    name: '炸弹',
    formulaText: '+50 分',
    multiplierNote: '牌桌倍率 ×2',
    example: '8-8-8-8',
  },
  {
    comboType: 'airplane_all',
    name: '飞机 / 带翅膀',
    formulaText: '+30 分起 (每多一组 +10)',
    multiplierNote: '无倍率加成',
    example: '555-666 (+3/4)',
  },
  {
    comboType: 'quad_pair',
    name: '四带两对',
    formulaText: '+25 分',
    multiplierNote: '无倍率加成',
    example: '9999+33+44',
  },
  {
    comboType: 'quad_single',
    name: '四带二',
    formulaText: '+20 分',
    multiplierNote: '无倍率加成',
    example: '9999+3+4',
  },
  {
    comboType: 'double_straight',
    name: '连对',
    formulaText: '+15 分起 (每多一对 +5)',
    multiplierNote: '无倍率加成',
    example: '33-44-55',
  },
  {
    comboType: 'straight',
    name: '顺子',
    formulaText: '+10 分起 (每多一张 +3)',
    multiplierNote: '无倍率加成',
    example: '3-4-5-6-7',
  },
  {
    comboType: 'triple_pair',
    name: '三带二',
    formulaText: '+8 分',
    multiplierNote: '无倍率加成',
    example: '777+44',
  },
  {
    comboType: 'triple_single',
    name: '三带一',
    formulaText: '+5 分',
    multiplierNote: '无倍率加成',
    example: '777+4',
  },
];

export function getComboActionBonus(combo: Combo): number {
  switch (combo.type) {
    case 'triple_single':
      return 5;
    case 'triple_pair':
      return 8;
    case 'straight':
      return 10 + Math.max(0, combo.chainLen - 5) * 3;
    case 'double_straight':
      return 15 + Math.max(0, combo.chainLen - 3) * 5;
    case 'quad_single':
      return 20;
    case 'quad_pair':
      return 25;
    case 'airplane':
    case 'airplane_single':
    case 'airplane_pair':
      return 30 + Math.max(0, combo.chainLen - 2) * 10;
    case 'bomb':
      return 50;
    case 'rocket':
      return 80;
    default:
      return 0;
  }
}

export function computeSpringFlags(
  state: GameState,
  winnerSeat: SeatIndex,
): { isSpring: boolean; isAntiSpring: boolean } {
  const landlordSeat = state.landlordSeat;
  if (landlordSeat === null) return { isSpring: false, isAntiSpring: false };
  const landlordWon = winnerSeat === landlordSeat;
  const isSpring = landlordWon && state.peasantPlayCount === 0;
  const isAntiSpring = !landlordWon && state.landlordPlayCount === 1;
  return { isSpring, isAntiSpring };
}

export function computeTableMultiplier(
  state: GameState,
  overrideWinnerSeat?: SeatIndex | null,
): MultiplierBreakdown {
  const bidScore = Math.max(1, state.highestBid);
  const effectiveWinner = overrideWinnerSeat ?? state.winnerSeat;
  let isSpring = false;
  let isAntiSpring = false;
  if (effectiveWinner !== null) {
    const flags = computeSpringFlags(state, effectiveWinner);
    isSpring = flags.isSpring;
    isAntiSpring = flags.isAntiSpring;
  }
  const springFactor = isSpring || isAntiSpring ? 2 : 1;
  const cheatMultiplier = Math.max(1, state.scoringConfig.cheatMultiplier ?? 1);
  const tableMultiplier =
    bidScore *
    Math.pow(2, state.bombCount) *
    Math.pow(2, state.rocketCount) *
    springFactor *
    cheatMultiplier;

  return {
    baseScore: state.scoringConfig.baseScore,
    bidScore,
    bombCount: state.bombCount,
    rocketCount: state.rocketCount,
    isSpring,
    isAntiSpring,
    cheatMultiplier,
    tableMultiplier,
  };
}

export function computeSettlement(
  state: GameState,
  winnerSeat: SeatIndex,
): MatchSettlement {
  const landlordSeat = state.landlordSeat ?? 0;
  const winnerRole = getRole(winnerSeat, landlordSeat);
  const landlordWon = winnerRole === 'landlord';
  const breakdown = computeTableMultiplier(state, winnerSeat);

  const classicDeltas: [number, number, number] = [0, 0, 0];
  const pairMultipliers: [number, number, number] = [1, 1, 1];
  const landlordDouble = state.doubleChoices[landlordSeat] ?? 1;

  for (const s of [0, 1, 2] as const) {
    if (s === landlordSeat) continue;
    const peasantDouble = state.doubleChoices[s] ?? 1;
    const pairMult =
      breakdown.tableMultiplier * landlordDouble * peasantDouble;
    const pairScore = breakdown.baseScore * pairMult;
    pairMultipliers[s] = pairMult;
    if (landlordWon) {
      classicDeltas[s] = -pairScore;
      classicDeltas[landlordSeat] += pairScore;
    } else {
      classicDeltas[s] = pairScore;
      classicDeltas[landlordSeat] -= pairScore;
    }
  }
  pairMultipliers[landlordSeat] = breakdown.tableMultiplier * landlordDouble;

  const isDual = state.scoringConfig.mode === 'dual';
  const seats = ([0, 1, 2] as const).map((seat): SeatSettlement => {
    const bonusEvents = isDual
      ? state.actionBonusEvents.filter((e) => e.seat === seat)
      : [];
    const comboBonusDelta = bonusEvents.reduce((sum, e) => sum + e.points, 0);
    return {
      seat,
      role: getRole(seat, landlordSeat),
      doubleChoice: state.doubleChoices[seat] ?? 1,
      pairMultiplier: pairMultipliers[seat],
      classicDelta: classicDeltas[seat],
      comboBonusDelta,
      netDelta: classicDeltas[seat] + comboBonusDelta,
      bonusEvents,
    };
  }) as [SeatSettlement, SeatSettlement, SeatSettlement];

  return {
    winnerSeat,
    winnerRole,
    scoringMode: state.scoringConfig.mode,
    breakdown,
    seats,
  };
}
