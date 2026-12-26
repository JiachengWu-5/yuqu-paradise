import { chooseAiClaim, chooseAiDiscard, chooseAiSelfAction } from './ai';
import { findTenpaiDiscards } from './hu';
import { calculateShanten, countUkeire } from './shanten';
import { isHonor, isTerminal, tileLabel, toCounts } from './tiles';
import type { ClaimOption, MahjongState, MjSeat, TileKind } from './types';

export interface CoachAdvice {
  readonly shanten: number;
  readonly progressLabel: string;
  readonly message: string;
  readonly recommendedDiscardKind: TileKind | null;
  readonly recommendedClaimType: ClaimOption['type'] | 'pass' | null;
  readonly recommendedClaimLabel: string | null;
  readonly recommendSelfHu: boolean;
}

function buildVisibleCounts(state: MahjongState): number[] {
  const vis = new Array<number>(34).fill(0);
  for (let s = 0; s < 4; s++) {
    for (const t of state.discards[s]) vis[t.kind] += 1;
    for (const m of state.melds[s]) {
      for (const t of m.tiles) vis[t.kind] += 1;
    }
  }
  return vis;
}

export function analyzeHandCoach(
  state: MahjongState,
  seat: MjSeat,
): CoachAdvice {
  const hand = state.hands[seat];
  const melds = state.melds[seat];
  const counts = toCounts(hand);
  const shanten = calculateShanten(counts, melds.length);

  const progressLabel =
    shanten <= -1
      ? '已可胡牌！'
      : shanten === 0
        ? '已听牌'
        : shanten === 1
          ? '差 1 步听牌'
          : `距听牌 ${shanten} 步`;

  // 1. Claim window advice
  if (state.phase === 'claim_window') {
    const opts = state.pendingClaims.filter((c) => c.seat === seat);
    if (opts.length === 0) {
      return {
        shanten,
        progressLabel,
        message: '当前无操作，等待其他玩家响应…',
        recommendedDiscardKind: null,
        recommendedClaimType: null,
        recommendedClaimLabel: null,
        recommendSelfHu: false,
      };
    }
    const rec = chooseAiClaim(state, seat, opts);
    if (rec === 'pass') {
      return {
        shanten,
        progressLabel,
        message: '建议点「过」：吃/碰收益有限，保持牌型完整等待更好进张。',
        recommendedDiscardKind: null,
        recommendedClaimType: 'pass',
        recommendedClaimLabel: '过',
        recommendSelfHu: false,
      };
    }
    const reason =
      rec.type === 'hu'
        ? `直接胡牌（${rec.huResult?.totalFan ?? 1}番）！`
        : rec.type === 'kong'
          ? '开杠立即得杠分，还能多摸一张补牌。'
          : rec.type === 'pong' && rec.tileKind >= 31
            ? '碰出箭牌直接 +2 番，并加速听牌！'
            : rec.type === 'pong'
              ? '碰牌可减少向听步数，加快成型。'
              : '吃牌能直接组成顺子，推进听牌进度。';
    return {
      shanten,
      progressLabel,
      message: `建议点「${rec.label}」：${reason}`,
      recommendedDiscardKind: null,
      recommendedClaimType: rec.type,
      recommendedClaimLabel: rec.label,
      recommendSelfHu: false,
    };
  }

  // 2. Playing discard turn advice
  if (state.phase === 'playing_discard' && state.currentSeat === seat) {
    const selfAct = chooseAiSelfAction(state, seat);
    if (selfAct?.type === 'hu') {
      return {
        shanten: -1,
        progressLabel: '已可胡牌！',
        message: '恭喜！当前已凑齐胡牌牌型，立刻点击「自摸胡」！',
        recommendedDiscardKind: null,
        recommendedClaimType: null,
        recommendedClaimLabel: null,
        recommendSelfHu: true,
      };
    }

    const tenpaiMap = findTenpaiDiscards(hand, melds);
    const tileId = chooseAiDiscard(state, seat);
    const recTile = hand.find((t) => t.id === tileId);
    if (recTile) {
      const k = recTile.kind;
      const waits = tenpaiMap.get(k);
      if (waits && waits.length > 0) {
        const waitNames = waits.slice(0, 4).map((w) => tileLabel(w.kind)).join(' / ');
        return {
          shanten: 0,
          progressLabel: '可立刻听牌',
          message: `打出「${tileLabel(k)}」立刻听牌！可听 ${waitNames}`,
          recommendedDiscardKind: k,
          recommendedClaimType: null,
          recommendedClaimLabel: null,
          recommendSelfHu: false,
        };
      }

      const copy = counts.slice();
      copy[k] -= 1;
      const ukeire = countUkeire(copy, melds.length, buildVisibleCounts(state));
      const reason =
        isHonor(k) && counts[k] === 1
          ? '孤张字牌无法组顺子，优先舍出'
          : isTerminal(k) && counts[k] === 1
            ? '边张老头牌成搭效率低，适合先打'
            : `打出后保留最多有效进张（约 ${ukeire} 张可推进）`;

      return {
        shanten,
        progressLabel,
        message: `建议打「${tileLabel(k)}」：${reason}`,
        recommendedDiscardKind: k,
        recommendedClaimType: null,
        recommendedClaimLabel: null,
        recommendSelfHu: false,
      };
    }
  }

  return {
    shanten,
    progressLabel,
    message:
      shanten === 0
        ? '已听牌，耐心等胡或自摸！'
        : '观察对手出牌，优先保留连张与对子。',
    recommendedDiscardKind: null,
    recommendedClaimType: null,
    recommendedClaimLabel: null,
    recommendSelfHu: false,
  };
}
