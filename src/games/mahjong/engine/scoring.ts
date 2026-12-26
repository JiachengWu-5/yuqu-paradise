import type {
  HuResult,
  MahjongSeatSettlement,
  MahjongSettlement,
  MahjongState,
  MahjongWinType,
  MjSeat,
  Tile,
} from './types';

export function computeMahjongSettlement(
  state: MahjongState,
  winnerSeat: MjSeat | null,
  huResult: HuResult | null,
  winType: MahjongWinType,
  loserSeat: MjSeat | null,
  winningTile: Tile | null,
): MahjongSettlement {
  const huDeltas: [number, number, number, number] = [0, 0, 0, 0];
  const kongDeltas: [number, number, number, number] = [0, 0, 0, 0];
  const cheatMultiplier = Math.max(1, state.cheatMultiplier);
  const base = state.baseScore;

  // Kong bonuses (strictly zero-sum)
  for (const rec of state.kongRecords) {
    const unit = rec.kind === 'concealed' ? base * 2 : base;
    for (const s of [0, 1, 2, 3] as const) {
      if (s === rec.seat) continue;
      kongDeltas[s] -= unit;
      kongDeltas[rec.seat] += unit;
    }
  }

  // Hu payout (strictly zero-sum)
  if (winnerSeat !== null && huResult && huResult.isHu) {
    const unit = base * huResult.totalFan * cheatMultiplier;
    if (winType === 'self_draw') {
      for (const s of [0, 1, 2, 3] as const) {
        if (s === winnerSeat) continue;
        huDeltas[s] -= unit;
        huDeltas[winnerSeat] += unit;
      }
    } else if (loserSeat !== null && (winType === 'discard' || winType === 'rob_kong')) {
      huDeltas[loserSeat] -= unit * 2;
      huDeltas[winnerSeat] += unit * 2;
    }
  }

  const seats = ([0, 1, 2, 3] as const).map((seat): MahjongSeatSettlement => ({
    seat,
    huDelta: huDeltas[seat],
    kongDelta: kongDeltas[seat],
    netDelta: huDeltas[seat] + kongDeltas[seat],
  })) as [
    MahjongSeatSettlement,
    MahjongSeatSettlement,
    MahjongSeatSettlement,
    MahjongSeatSettlement,
  ];

  return {
    winnerSeat,
    loserSeat,
    winType,
    winningTile,
    huResult,
    baseScore: base,
    cheatMultiplier,
    seats,
  };
}
