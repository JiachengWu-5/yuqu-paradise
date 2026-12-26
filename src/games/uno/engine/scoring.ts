import { unoCardPoints } from './deck';
import type { UnoSeat, UnoSeatSettlement, UnoSettlement, UnoState } from './types';

export function computeUnoSettlement(
  state: UnoState,
  winnerSeat: UnoSeat,
): UnoSettlement {
  const scale = Math.max(1, Math.round(state.baseScore / 10));
  const cheatMultiplier = Math.max(1, state.cheatMultiplier);
  const netDeltas: [number, number, number, number] = [0, 0, 0, 0];
  const handPts: [number, number, number, number] = [0, 0, 0, 0];

  for (const s of [0, 1, 2, 3] as const) {
    if (s === winnerSeat) continue;
    const pts = state.hands[s].reduce((sum, c) => sum + unoCardPoints(c), 0);
    handPts[s] = pts;
    const pay = pts * scale * cheatMultiplier;
    netDeltas[s] -= pay;
    netDeltas[winnerSeat] += pay;
  }

  const seats = ([0, 1, 2, 3] as const).map((seat): UnoSeatSettlement => ({
    seat,
    remainingCards: state.hands[seat].length,
    handPoints: handPts[seat],
    netDelta: netDeltas[seat],
  })) as [
    UnoSeatSettlement,
    UnoSeatSettlement,
    UnoSeatSettlement,
    UnoSeatSettlement,
  ];

  return {
    winnerSeat,
    baseScore: state.baseScore,
    scale,
    cheatMultiplier,
    seats,
  };
}
