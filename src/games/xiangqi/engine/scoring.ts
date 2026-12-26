import type { XqPieceType, XqSettlement, XqSide, XqState, XqWinReason } from './types';

const CAPTURE_BONUS: Record<XqPieceType, number> = {
  king: 0,
  chariot: 20,
  cannon: 10,
  horse: 10,
  elephant: 5,
  advisor: 5,
  soldier: 2,
};

export function computeXiangqiSettlement(
  state: XqState,
  winner: XqSide | 'draw',
  reason: XqWinReason,
): XqSettlement {
  const plies = state.history.length;
  const base = state.baseScore * 5;
  const cheatMultiplier = Math.max(1, state.cheatMultiplier);
  const materialBonus = state.capturedByRed.reduce(
    (sum, p) => sum + CAPTURE_BONUS[p.type],
    0,
  );
  const fastFactor = winner === 'red' && plies < 40 ? 2 : 1;

  let netDelta = 0;
  if (winner === 'red') {
    netDelta = (base + materialBonus) * fastFactor * cheatMultiplier;
  } else if (winner === 'black') {
    netDelta = -base * cheatMultiplier;
  }

  return {
    winner,
    reason,
    baseScore: state.baseScore,
    materialBonus,
    fastFactor,
    cheatMultiplier,
    plies,
    netDelta,
  };
}
