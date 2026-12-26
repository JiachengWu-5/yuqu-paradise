import { describe, expect, it } from 'vitest';
import {
  computeSettlement,
  createInitialGameState,
  gameReducer,
  type Card,
  type GameState,
} from '../src/games/doudizhu/engine';
import {
  chooseAiDiscard,
  createInitialMahjongState,
  mahjongReducer,
  type Tile,
  type TileKind,
} from '../src/games/mahjong/engine';

let seq = 0;
function mkCard(rank: Card['rank'], suit: Card['suit'] = 'spade'): Card {
  seq += 1;
  return { id: `C-${rank}-${seq}`, rank, suit };
}
function mkTiles(kinds: TileKind[]): Tile[] {
  return kinds.map((k) => {
    seq += 1;
    return { id: `CT-${k}-${seq}`, kind: k };
  });
}

describe('cheat modifier hooks (single-player trainer)', () => {
  it('applies Dou Dizhu cheatMultiplier (×10 / ×100) and FORCE_PLAYER_LEAD cleanly', () => {
    let state: GameState = {
      ...createInitialGameState({
        difficulty: 'medium',
        scoringConfig: { baseScore: 10, mode: 'classic', cheatMultiplier: 1 },
      }),
      phase: 'playing',
      landlordSeat: 0,
      highestBid: 2,
      currentSeat: 1,
      lastPlaySeat: 1,
      peasantPlayCount: 1,
      doubleChoices: [1, 1, 1],
      hands: [[mkCard(5)], [mkCard(6)], [mkCard(7)]],
    };

    state = gameReducer(state, { type: 'SET_CHEAT_MULTIPLIER', multiplier: 10 });
    const settlement = computeSettlement(state, 0);
    // tableMult = bid 2 * cheat 10 = 20; each peasant pays -200, landlord gets +400
    expect(settlement.breakdown.cheatMultiplier).toBe(10);
    expect(settlement.breakdown.tableMultiplier).toBe(20);
    expect(settlement.seats[0].netDelta).toBe(400);
    expect(settlement.seats[1].netDelta).toBe(-200);

    // FORCE_PLAYER_LEAD hands control back to seat 0 immediately with empty trick
    state = gameReducer(state, { type: 'FORCE_PLAYER_LEAD' });
    expect(state.currentSeat).toBe(0);
    expect(state.lastPlay).toBeNull();
    expect(state.consecutivePasses).toBe(0);
  });

  it('Mahjong freezeAiClaims blocks AI from claiming player discards', () => {
    const p0Discard = mkTiles([0])[0];
    const state = {
      ...createInitialMahjongState(),
      phase: 'playing_discard' as const,
      currentSeat: 0 as const,
      wall: mkTiles([5, 6, 7, 8]),
      hands: [
        [p0Discard, ...mkTiles([1, 2, 3])],
        mkTiles([0, 0, 0, 9, 10]), // AI could pong/kong 0!
        mkTiles([11, 12, 13]),
        mkTiles([14, 15, 16]),
      ] as [Tile[], Tile[], Tile[], Tile[]],
    };

    // Normal mode: enters claim_window because seat 1 can pong/kong
    const normal = mahjongReducer(state, {
      type: 'DISCARD_TILE',
      seat: 0,
      tileId: p0Discard.id,
      freezeAiClaims: false,
    });
    expect(normal.phase).toBe('claim_window');
    expect(normal.pendingClaims.some((c) => c.seat === 1)).toBe(true);

    // Frozen mode: skips AI claims and draws directly for next seat
    const frozen = mahjongReducer(state, {
      type: 'DISCARD_TILE',
      seat: 0,
      tileId: p0Discard.id,
      freezeAiClaims: true,
    });
    expect(frozen.phase).toBe('playing_discard');
    expect(frozen.pendingClaims).toHaveLength(0);
  });

  it('Mahjong mjForceFeedWin forces AI to discard player winning tile immediately', () => {
    // Player (seat 0) waits on 8 (kind 7) and 9 (kind 8)
    const feedTile = mkTiles([7])[0];
    const state = {
      ...createInitialMahjongState({ difficulty: 'hard' }),
      phase: 'playing_discard' as const,
      currentSeat: 1 as const,
      hands: [
        mkTiles([0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 8]),
        [...mkTiles([27, 28, 29, 30]), feedTile],
        mkTiles([10, 11, 12]),
        mkTiles([15, 16, 17]),
      ] as [Tile[], Tile[], Tile[], Tile[]],
    };

    const picked = chooseAiDiscard(state, 1, { mjForceFeedWin: true });
    expect(picked).toBe(feedTile.id);
  });
});
