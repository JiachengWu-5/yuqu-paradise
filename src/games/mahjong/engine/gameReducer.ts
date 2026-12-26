import { evaluateHu } from './hu';
import { computeMahjongSettlement } from './scoring';
import { createWall, removeTilesByKinds, sortTiles, tileLabel, toCounts } from './tiles';
import {
  nextMjSeat,
  type ClaimOption,
  type KongBonusRecord,
  type MahjongAction,
  type MahjongState,
  type Meld,
  type MjSeat,
  type Tile,
  type TileKind,
} from './types';

function emptyHands(): [Tile[], Tile[], Tile[], Tile[]] {
  return [[], [], [], []];
}

function emptyMelds(): [Meld[], Meld[], Meld[], Meld[]] {
  return [[], [], [], []];
}

export function createInitialMahjongState(
  config: {
    difficulty?: 'easy' | 'medium' | 'hard';
    baseScore?: number;
    cheatMultiplier?: number;
  } = {},
): MahjongState {
  return {
    phase: 'idle',
    difficulty: config.difficulty ?? 'medium',
    baseScore: config.baseScore ?? 20,
    cheatMultiplier: Math.max(1, config.cheatMultiplier ?? 1),
    dealerSeat: 0,
    currentSeat: 0,
    wall: [],
    hands: emptyHands(),
    melds: emptyMelds(),
    discards: emptyHands(),
    lastDrawTileId: null,
    lastDrawWasKong: false,
    firstRoundOpen: true,
    totalDiscards: 0,
    lastDiscard: null,
    pendingClaims: [],
    pendingAddedKong: null,
    kongRecords: [],
    lastBanner: null,
    settlement: null,
    matchId: 0,
  };
}

function buildClaimsForDiscard(
  hands: [Tile[], Tile[], Tile[], Tile[]],
  melds: [Meld[], Meld[], Meld[], Meld[]],
  discardSeat: MjSeat,
  tileKind: TileKind,
  freezeAiClaims: boolean,
  isRobKong: boolean,
  isEarthlyEligible: boolean,
  canDrawMore: boolean,
): ClaimOption[] {
  const options: ClaimOption[] = [];

  for (let offset = 1; offset <= 3; offset++) {
    const seat = ((discardSeat + offset) % 4) as MjSeat;
    if (freezeAiClaims && discardSeat === 0 && seat !== 0) {
      continue;
    }

    const counts = toCounts(hands[seat]);
    // 1. Hu check (allowed even on rob_kong)
    counts[tileKind] += 1;
    const huRes = evaluateHu(counts, melds[seat], {
      winType: isRobKong ? 'rob_kong' : 'discard',
      isEarthly: isEarthlyEligible && !isRobKong,
    });
    counts[tileKind] -= 1;
    if (huRes.isHu) {
      options.push({
        seat,
        type: 'hu',
        tileKind,
        label: `胡 (${huRes.totalFan}番)`,
        huResult: huRes,
      });
    }

    if (isRobKong) continue;

    // 2. Exposed Kong (3 of same kind in hand)
    if (counts[tileKind] >= 3 && canDrawMore) {
      options.push({
        seat,
        type: 'kong',
        tileKind,
        label: `杠 ${tileLabel(tileKind)}`,
      });
    }

    // 3. Pong (2 of same kind in hand)
    if (counts[tileKind] >= 2) {
      options.push({
        seat,
        type: 'pong',
        tileKind,
        label: `碰 ${tileLabel(tileKind)}`,
      });
    }

    // 4. Chi (ONLY next seat, ONLY numbered suits 0..26)
    if (offset === 1 && tileKind <= 26) {
      const n = tileKind % 9;
      if (n >= 2 && counts[tileKind - 2] >= 1 && counts[tileKind - 1] >= 1) {
        options.push({
          seat,
          type: 'chi',
          tileKind,
          chiPair: [tileKind - 2, tileKind - 1],
          label: `吃 ${tileLabel(tileKind - 2)}${tileLabel(tileKind - 1)}`,
        });
      }
      if (n >= 1 && n <= 7 && counts[tileKind - 1] >= 1 && counts[tileKind + 1] >= 1) {
        options.push({
          seat,
          type: 'chi',
          tileKind,
          chiPair: [tileKind - 1, tileKind + 1],
          label: `吃 ${tileLabel(tileKind - 1)}${tileLabel(tileKind + 1)}`,
        });
      }
      if (n <= 6 && counts[tileKind + 1] >= 1 && counts[tileKind + 2] >= 1) {
        options.push({
          seat,
          type: 'chi',
          tileKind,
          chiPair: [tileKind + 1, tileKind + 2],
          label: `吃 ${tileLabel(tileKind + 1)}${tileLabel(tileKind + 2)}`,
        });
      }
    }
  }

  return options;
}

function drawNextOrFinish(
  state: MahjongState,
  seat: MjSeat,
  fromBack: boolean,
  wasKong: boolean,
  banner?: string | null,
): MahjongState {
  if (state.wall.length === 0) {
    const settlement = computeMahjongSettlement(
      state,
      null,
      null,
      'draw',
      null,
      null,
    );
    return {
      ...state,
      phase: 'finished',
      pendingClaims: [],
      pendingAddedKong: null,
      lastDrawTileId: null,
      lastBanner: '流局（荒庄）',
      settlement,
    };
  }

  const nextWall = state.wall.slice();
  const drawn = fromBack ? nextWall.pop()! : nextWall.shift()!;
  const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
  newHands[seat] = sortTiles([...newHands[seat], drawn]);

  return {
    ...state,
    phase: 'playing_discard',
    wall: nextWall,
    hands: newHands,
    currentSeat: seat,
    lastDrawTileId: drawn.id,
    lastDrawWasKong: wasKong,
    pendingClaims: [],
    pendingAddedKong: null,
    lastBanner: banner !== undefined ? banner : state.lastBanner,
  };
}

function claimPriority(type: ClaimOption['type']): number {
  switch (type) {
    case 'hu':
      return 4;
    case 'kong':
      return 3;
    case 'pong':
      return 2;
    case 'chi':
      return 1;
  }
}

export function mahjongReducer(
  state: MahjongState,
  action: MahjongAction,
): MahjongState {
  switch (action.type) {
    case 'RESET_TO_LOBBY':
      return {
        ...state,
        phase: 'idle',
        settlement: null,
        pendingClaims: [],
        pendingAddedKong: null,
        lastBanner: null,
      };

    case 'SET_CHEAT_MULTIPLIER':
      return {
        ...state,
        cheatMultiplier: Math.max(1, action.multiplier),
      };

    case 'START_MATCH': {
      const wall = createWall(action.config?.rng);
      const dealer: MjSeat = action.config?.dealerSeat ?? 0;
      const hands = emptyHands();
      // Deal 13 each + 1 extra to dealer
      let offset = 0;
      for (const s of [0, 1, 2, 3] as const) {
        hands[s] = sortTiles(wall.slice(offset, offset + 13));
        offset += 13;
      }
      const extra = wall[offset++];
      hands[dealer] = sortTiles([...hands[dealer], extra]);

      return {
        ...state,
        phase: 'playing_discard',
        difficulty: action.config?.difficulty ?? state.difficulty,
        baseScore: action.config?.baseScore ?? state.baseScore,
        cheatMultiplier: Math.max(
          1,
          action.config?.cheatMultiplier ?? state.cheatMultiplier,
        ),
        dealerSeat: dealer,
        currentSeat: dealer,
        wall: wall.slice(offset),
        hands,
        melds: emptyMelds(),
        discards: emptyHands(),
        lastDrawTileId: extra.id,
        lastDrawWasKong: false,
        firstRoundOpen: true,
        totalDiscards: 0,
        lastDiscard: null,
        pendingClaims: [],
        pendingAddedKong: null,
        kongRecords: [],
        lastBanner: null,
        settlement: null,
        matchId: state.matchId + 1,
      };
    }

    case 'DISCARD_TILE': {
      if (state.phase !== 'playing_discard' || action.seat !== state.currentSeat) {
        return state;
      }
      const hand = state.hands[action.seat];
      const idx = hand.findIndex((t) => t.id === action.tileId);
      if (idx < 0) return state;

      const tile = hand[idx];
      const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
      newHands[action.seat] = hand.filter((_, i) => i !== idx);

      const newDiscards = state.discards.slice() as [Tile[], Tile[], Tile[], Tile[]];
      newDiscards[action.seat] = [...newDiscards[action.seat], tile];

      const nextTotalDiscards = state.totalDiscards + 1;
      const firstRoundOpen = nextTotalDiscards < 4;

      const claims = buildClaimsForDiscard(
        newHands,
        state.melds,
        action.seat,
        tile.kind,
        Boolean(action.freezeAiClaims),
        false,
        nextTotalDiscards <= 4,
        state.wall.length > 0,
      );

      const baseNext: MahjongState = {
        ...state,
        hands: newHands,
        discards: newDiscards,
        lastDrawTileId: null,
        lastDrawWasKong: false,
        totalDiscards: nextTotalDiscards,
        firstRoundOpen,
        lastDiscard: { seat: action.seat, tile, isRobKong: false },
        pendingAddedKong: null,
      };

      if (claims.length > 0) {
        return {
          ...baseNext,
          phase: 'claim_window',
          pendingClaims: claims,
        };
      }

      return drawNextOrFinish(baseNext, nextMjSeat(action.seat), false, false, null);
    }

    case 'DECLARE_SELF_HU': {
      if (state.phase !== 'playing_discard' || action.seat !== state.currentSeat) {
        return state;
      }
      const hand = state.hands[action.seat];
      const melds = state.melds[action.seat];
      const huResult = evaluateHu(toCounts(hand), melds, {
        winType: 'self_draw',
        isKongFlower: state.lastDrawWasKong,
        isSeaBottom: state.wall.length === 0,
        isHeavenly:
          state.totalDiscards === 0 && action.seat === state.dealerSeat,
      });
      if (!huResult.isHu) return state;

      const winTile =
        hand.find((t) => t.id === state.lastDrawTileId) ??
        hand[hand.length - 1] ??
        null;
      const settlement = computeMahjongSettlement(
        state,
        action.seat,
        huResult,
        'self_draw',
        null,
        winTile,
      );

      return {
        ...state,
        phase: 'finished',
        lastBanner: `自摸 · ${huResult.totalFan}番!`,
        settlement,
      };
    }

    case 'DECLARE_CONCEALED_KONG': {
      if (state.phase !== 'playing_discard' || action.seat !== state.currentSeat) {
        return state;
      }
      if (state.wall.length === 0) return state;
      const hand = state.hands[action.seat];
      const matches = hand.filter((t) => t.kind === action.tileKind);
      if (matches.length !== 4) return state;

      const { remaining, removed } = removeTilesByKinds(hand, [
        action.tileKind,
        action.tileKind,
        action.tileKind,
        action.tileKind,
      ]);
      const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
      newHands[action.seat] = remaining;

      const newMelds = state.melds.slice() as [Meld[], Meld[], Meld[], Meld[]];
      newMelds[action.seat] = [
        ...newMelds[action.seat],
        {
          type: 'concealed_kong',
          tiles: removed,
          kinds: [
            action.tileKind,
            action.tileKind,
            action.tileKind,
            action.tileKind,
          ],
          fromSeat: action.seat,
          isConcealed: true,
        },
      ];

      const kongRecords: KongBonusRecord[] = [
        ...state.kongRecords,
        { seat: action.seat, kind: 'concealed', tileKind: action.tileKind },
      ];

      return drawNextOrFinish(
        {
          ...state,
          hands: newHands,
          melds: newMelds,
          kongRecords,
          firstRoundOpen: false,
        },
        action.seat,
        true,
        true,
        `暗杠 ${tileLabel(action.tileKind)}!`,
      );
    }

    case 'DECLARE_ADDED_KONG': {
      if (state.phase !== 'playing_discard' || action.seat !== state.currentSeat) {
        return state;
      }
      if (state.wall.length === 0) return state;
      const hand = state.hands[action.seat];
      const tile = hand.find((t) => t.kind === action.tileKind);
      if (!tile) return state;

      const meldIdx = state.melds[action.seat].findIndex(
        (m) => m.type === 'pong' && m.kinds[0] === action.tileKind,
      );
      if (meldIdx < 0) return state;

      // Check rob-kong claims from others
      const robClaims = buildClaimsForDiscard(
        state.hands,
        state.melds,
        action.seat,
        action.tileKind,
        Boolean(action.freezeAiClaims),
        true,
        false,
        false,
      );

      if (robClaims.length > 0) {
        return {
          ...state,
          phase: 'claim_window',
          lastDiscard: { seat: action.seat, tile, isRobKong: true },
          pendingClaims: robClaims,
          pendingAddedKong: {
            seat: action.seat,
            tile,
            meldIndex: meldIdx,
          },
        };
      }

      const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
      newHands[action.seat] = hand.filter((t) => t.id !== tile.id);

      const newMelds = state.melds.slice() as [Meld[], Meld[], Meld[], Meld[]];
      const seatMelds = newMelds[action.seat].slice();
      const target = seatMelds[meldIdx];
      seatMelds[meldIdx] = {
        ...target,
        type: 'added_kong',
        tiles: [...target.tiles, tile],
        kinds: [...target.kinds, tile.kind],
      };
      newMelds[action.seat] = seatMelds;

      const kongRecords: KongBonusRecord[] = [
        ...state.kongRecords,
        { seat: action.seat, kind: 'added', tileKind: action.tileKind },
      ];

      return drawNextOrFinish(
        {
          ...state,
          hands: newHands,
          melds: newMelds,
          kongRecords,
          firstRoundOpen: false,
        },
        action.seat,
        true,
        true,
        `加杠 ${tileLabel(action.tileKind)}!`,
      );
    }

    case 'RESOLVE_CLAIM': {
      if (state.phase !== 'claim_window' || !state.lastDiscard) return state;

      const submissions: Array<{ seat: MjSeat; choice: ClaimOption | 'pass' }> = [
        { seat: action.seat, choice: action.choice },
        ...(action.aiDecisions ?? []),
      ];

      // Pick highest priority valid non-pass claim; tiebreak by closest turn distance from discardSeat
      const discardSeat = state.lastDiscard.seat;
      const dist = (s: MjSeat) => (s - discardSeat + 4) % 4;
      const valid = submissions
        .filter(
          (sub): sub is { seat: MjSeat; choice: ClaimOption } =>
            sub.choice !== 'pass',
        )
        .sort((a, b) => {
          const pDiff = claimPriority(b.choice.type) - claimPriority(a.choice.type);
          if (pDiff !== 0) return pDiff;
          return dist(a.seat) - dist(b.seat);
        });

      // All passed
      if (valid.length === 0) {
        if (state.pendingAddedKong) {
          const { seat, tile, meldIndex } = state.pendingAddedKong;
          const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
          newHands[seat] = newHands[seat].filter((t) => t.id !== tile.id);
          const newMelds = state.melds.slice() as [Meld[], Meld[], Meld[], Meld[]];
          const sm = newMelds[seat].slice();
          sm[meldIndex] = {
            ...sm[meldIndex],
            type: 'added_kong',
            tiles: [...sm[meldIndex].tiles, tile],
            kinds: [...sm[meldIndex].kinds, tile.kind],
          };
          newMelds[seat] = sm;
          const kongRecords: KongBonusRecord[] = [
            ...state.kongRecords,
            { seat, kind: 'added', tileKind: tile.kind },
          ];
          return drawNextOrFinish(
            {
              ...state,
              hands: newHands,
              melds: newMelds,
              kongRecords,
              pendingAddedKong: null,
              pendingClaims: [],
            },
            seat,
            true,
            true,
            `加杠 ${tileLabel(tile.kind)}!`,
          );
        }
        return drawNextOrFinish(
          { ...state, pendingClaims: [], pendingAddedKong: null },
          nextMjSeat(discardSeat),
          false,
          false,
          null,
        );
      }

      const winner = valid[0];
      const opt = winner.choice;
      const claimTile = state.lastDiscard.tile;

      // 1. Hu claim
      if (opt.type === 'hu') {
        const isRobKong = Boolean(state.lastDiscard.isRobKong);
        const finalCounts = toCounts(state.hands[winner.seat]);
        finalCounts[claimTile.kind] += 1;
        const huResult =
          opt.huResult ??
          evaluateHu(finalCounts, state.melds[winner.seat], {
            winType: isRobKong ? 'rob_kong' : 'discard',
          });
        const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
        const newDiscards = state.discards.slice() as [Tile[], Tile[], Tile[], Tile[]];
        if (isRobKong) {
          // Remove tile from konger's hand so tile count stays exactly 136
          newHands[discardSeat] = newHands[discardSeat].filter(
            (t) => t.id !== claimTile.id,
          );
        } else {
          const river = newDiscards[discardSeat];
          if (river.length > 0 && river[river.length - 1].id === claimTile.id) {
            newDiscards[discardSeat] = river.slice(0, -1);
          }
        }
        newHands[winner.seat] = sortTiles([...newHands[winner.seat], claimTile]);

        const settlement = computeMahjongSettlement(
          state,
          winner.seat,
          huResult,
          isRobKong ? 'rob_kong' : 'discard',
          discardSeat,
          claimTile,
        );
        return {
          ...state,
          phase: 'finished',
          hands: newHands,
          discards: newDiscards,
          pendingClaims: [],
          pendingAddedKong: null,
          lastBanner: `${isRobKong ? '抢杠胡' : '胡牌'} · ${huResult.totalFan}番!`,
          settlement,
        };
      }

      // Remove claimed tile from discarder's river so total tile count stays 136!
      const newDiscards = state.discards.slice() as [Tile[], Tile[], Tile[], Tile[]];
      const river = newDiscards[discardSeat];
      if (river.length > 0 && river[river.length - 1].id === claimTile.id) {
        newDiscards[discardSeat] = river.slice(0, -1);
      }

      const newHands = state.hands.slice() as [Tile[], Tile[], Tile[], Tile[]];
      const newMelds = state.melds.slice() as [Meld[], Meld[], Meld[], Meld[]];

      // 2. Exposed Kong
      if (opt.type === 'kong') {
        const { remaining, removed } = removeTilesByKinds(newHands[winner.seat], [
          claimTile.kind,
          claimTile.kind,
          claimTile.kind,
        ]);
        newHands[winner.seat] = remaining;
        newMelds[winner.seat] = [
          ...newMelds[winner.seat],
          {
            type: 'exposed_kong',
            tiles: [...removed, claimTile],
            kinds: [claimTile.kind, claimTile.kind, claimTile.kind, claimTile.kind],
            fromSeat: discardSeat,
            isConcealed: false,
          },
        ];
        const kongRecords: KongBonusRecord[] = [
          ...state.kongRecords,
          { seat: winner.seat, kind: 'exposed', tileKind: claimTile.kind },
        ];
        return drawNextOrFinish(
          {
            ...state,
            hands: newHands,
            melds: newMelds,
            discards: newDiscards,
            kongRecords,
            firstRoundOpen: false,
            pendingClaims: [],
          },
          winner.seat,
          true,
          true,
          `杠 ${tileLabel(claimTile.kind)}!`,
        );
      }

      // 3. Pong
      if (opt.type === 'pong') {
        const { remaining, removed } = removeTilesByKinds(newHands[winner.seat], [
          claimTile.kind,
          claimTile.kind,
        ]);
        newHands[winner.seat] = remaining;
        newMelds[winner.seat] = [
          ...newMelds[winner.seat],
          {
            type: 'pong',
            tiles: [...removed, claimTile],
            kinds: [claimTile.kind, claimTile.kind, claimTile.kind],
            fromSeat: discardSeat,
            isConcealed: false,
          },
        ];
        return {
          ...state,
          phase: 'playing_discard',
          hands: newHands,
          melds: newMelds,
          discards: newDiscards,
          currentSeat: winner.seat,
          lastDrawTileId: null,
          lastDrawWasKong: false,
          firstRoundOpen: false,
          pendingClaims: [],
          pendingAddedKong: null,
          lastBanner: `碰 ${tileLabel(claimTile.kind)}!`,
        };
      }

      // 4. Chi
      if (opt.type === 'chi' && opt.chiPair) {
        const { remaining, removed } = removeTilesByKinds(
          newHands[winner.seat],
          opt.chiPair,
        );
        const allTiles = sortTiles([...removed, claimTile]);
        newHands[winner.seat] = remaining;
        newMelds[winner.seat] = [
          ...newMelds[winner.seat],
          {
            type: 'chi',
            tiles: allTiles,
            kinds: allTiles.map((t) => t.kind),
            fromSeat: discardSeat,
            isConcealed: false,
          },
        ];
        return {
          ...state,
          phase: 'playing_discard',
          hands: newHands,
          melds: newMelds,
          discards: newDiscards,
          currentSeat: winner.seat,
          lastDrawTileId: null,
          lastDrawWasKong: false,
          firstRoundOpen: false,
          pendingClaims: [],
          pendingAddedKong: null,
          lastBanner: `吃 ${tileLabel(allTiles[0].kind)}-${tileLabel(allTiles[2].kind)}!`,
        };
      }

      return state;
    }
  }
}
