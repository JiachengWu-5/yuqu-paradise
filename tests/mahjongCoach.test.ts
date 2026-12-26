import { describe, expect, it } from 'vitest';
import {
  analyzeHandCoach,
  createInitialMahjongState,
  type Tile,
  type TileKind,
} from '../src/games/mahjong/engine';

let seq = 0;
function mkTiles(kinds: TileKind[]): Tile[] {
  return kinds.map((k) => {
    seq += 1;
    return { id: `MC-${k}-${seq}`, kind: k };
  });
}

describe('Mahjong live AI coach (tutorial mode)', () => {
  it('recommends discarding the isolated tile that enters Tenpai immediately', () => {
    // 1-9 wan + 23 tong + 88 tong + North wind (30) -> discarding North enters Tenpai!
    const state = {
      ...createInitialMahjongState({ difficulty: 'hard' }),
      phase: 'playing_discard' as const,
      currentSeat: 0 as const,
      hands: [
        mkTiles([0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 16, 16, 30]),
        mkTiles([]),
        mkTiles([]),
        mkTiles([]),
      ] as [Tile[], Tile[], Tile[], Tile[]],
    };

    const advice = analyzeHandCoach(state, 0);
    expect(advice.recommendedDiscardKind).toBe(30);
    expect(advice.message).toContain('听牌');
  });

  it('recommends declaring self-draw Hu when holding a winning 14-tile hand', () => {
    const state = {
      ...createInitialMahjongState({ difficulty: 'hard' }),
      phase: 'playing_discard' as const,
      currentSeat: 0 as const,
      hands: [
        mkTiles([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 31, 31]),
        mkTiles([]),
        mkTiles([]),
        mkTiles([]),
      ] as [Tile[], Tile[], Tile[], Tile[]],
    };

    const advice = analyzeHandCoach(state, 0);
    expect(advice.recommendSelfHu).toBe(true);
    expect(advice.shanten).toBe(-1);
  });

  it('recommends Pong on Red Dragon (箭刻 +2番)', () => {
    const state = {
      ...createInitialMahjongState({ difficulty: 'hard' }),
      phase: 'claim_window' as const,
      pendingClaims: [
        {
          seat: 0 as const,
          type: 'pong' as const,
          tileKind: 31,
          label: '碰 中',
        },
      ],
      hands: [
        mkTiles([0, 1, 2, 3, 4, 5, 9, 10, 11, 18, 19, 31, 31]),
        mkTiles([]),
        mkTiles([]),
        mkTiles([]),
      ] as [Tile[], Tile[], Tile[], Tile[]],
    };

    const advice = analyzeHandCoach(state, 0);
    expect(advice.recommendedClaimType).toBe('pong');
    expect(advice.message).toContain('箭牌');
  });
});
