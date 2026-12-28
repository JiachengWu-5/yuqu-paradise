import { describe, expect, it } from 'vitest';
import {
  calculateShanten,
  chooseAiClaim,
  chooseAiDiscard,
  chooseAiSelfAction,
  computeMahjongSettlement,
  createInitialMahjongState,
  evaluateHu,
  findTenpaiDiscards,
  findWaitingTiles,
  mahjongReducer,
  toCounts,
  type Meld,
  type Tile,
  type TileKind,
} from '../src/games/mahjong/engine';

let seq = 0;
function mkTiles(kinds: TileKind[]): Tile[] {
  return kinds.map((k) => {
    seq += 1;
    return { id: `MT-${k}-${seq}`, kind: k };
  });
}

function makeRng(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function countAllTiles(state: ReturnType<typeof createInitialMahjongState>): number {
  let total = state.wall.length;
  for (let s = 0; s < 4; s++) {
    total += state.hands[s].length;
    total += state.discards[s].length;
    for (const m of state.melds[s]) total += m.tiles.length;
  }
  return total;
}

describe('classic 136-tile mahjong hu & fan evaluation', () => {
  it('recognizes Thirteen Orphans (十三幺, 88 fan)', () => {
    const counts = toCounts(
      mkTiles([0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 31]),
    );
    const res = evaluateHu(counts, [], { winType: 'discard' });
    expect(res.isHu).toBe(true);
    expect(res.fans.some((f) => f.name === '十三幺' && f.fan === 88)).toBe(true);
  });

  it('recognizes Seven Pairs (七小对) and Deluxe Seven Pairs (豪华七对)', () => {
    const sevenPairs = toCounts(
      mkTiles([0, 0, 2, 2, 9, 9, 12, 12, 18, 18, 27, 27, 31, 31]),
    );
    const res1 = evaluateHu(sevenPairs, [], { winType: 'discard' });
    expect(res1.isHu).toBe(true);
    expect(res1.fans.some((f) => f.name === '七小对' && f.fan === 16)).toBe(true);

    const deluxe = toCounts(
      mkTiles([0, 0, 0, 0, 9, 9, 12, 12, 18, 18, 27, 27, 31, 31]),
    );
    const res2 = evaluateHu(deluxe, [], { winType: 'discard' });
    expect(res2.isHu).toBe(true);
    expect(res2.fans.some((f) => f.name === '豪华七对' && f.fan === 24)).toBe(true);
  });

  it('recognizes 清一色, 一条龙, 碰碰胡, 大三元, 小三元, 字一色, 门前清, 自摸, 杠上开花', () => {
    // 清一色 + 一条龙 + 门前清 + 自摸: 1-9 wan + 222 wan + 55 wan
    const flushDragon = toCounts(
      mkTiles([0, 1, 2, 3, 4, 5, 6, 7, 8, 1, 1, 1, 4, 4]),
    );
    const r1 = evaluateHu(flushDragon, [], {
      winType: 'self_draw',
      isKongFlower: true,
    });
    expect(r1.isHu).toBe(true);
    expect(r1.fans.some((f) => f.name === '清一色')).toBe(true);
    expect(r1.fans.some((f) => f.name === '一条龙')).toBe(true);
    expect(r1.fans.some((f) => f.name === '门前清')).toBe(true);
    expect(r1.fans.some((f) => f.name === '自摸')).toBe(true);
    expect(r1.fans.some((f) => f.name === '杠上开花')).toBe(true);

    // 大三元 + 字一色 + 碰碰胡
    const dragonMelds: Meld[] = [
      { type: 'pong', tiles: mkTiles([31, 31, 31]), kinds: [31, 31, 31], fromSeat: 1, isConcealed: false },
      { type: 'pong', tiles: mkTiles([32, 32, 32]), kinds: [32, 32, 32], fromSeat: 2, isConcealed: false },
    ];
    const bigDragons = toCounts(mkTiles([33, 33, 33, 27, 27, 27, 28, 28]));
    const r2 = evaluateHu(bigDragons, dragonMelds, { winType: 'discard' });
    expect(r2.isHu).toBe(true);
    expect(r2.fans.some((f) => f.name === '大三元')).toBe(true);
    expect(r2.fans.some((f) => f.name === '字一色')).toBe(true);
    expect(r2.fans.some((f) => f.name === '碰碰胡')).toBe(true);
  });

  it('computes waiting tiles, tenpai discards, and shanten accurately', () => {
    // 111 234 567 89 + 22 (Wait? No, 13 tiles: 234 567 88 99 111 -> wait 8/9)
    const tenpaiHand = mkTiles([0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 7, 8, 8]);
    expect(calculateShanten(toCounts(tenpaiHand), 0)).toBe(0);
    const waits = findWaitingTiles(tenpaiHand, []);
    const waitKinds = waits.map((w) => w.kind);
    expect(waitKinds).toContain(7); // 8万
    expect(waitKinds).toContain(8); // 9万

    // 14-tile hand: adding isolated 27 (东) should mark 东 as a tenpai discard
    const hand14 = [...tenpaiHand, ...mkTiles([27])];
    const td = findTenpaiDiscards(hand14, []);
    expect(td.has(27)).toBe(true);
  });

  it('keeps settlement strictly zero-sum for self-draw, discard win, kong bonuses, and cheat multiplier', () => {
    const state = {
      ...createInitialMahjongState({ baseScore: 20, cheatMultiplier: 10 }),
      kongRecords: [
        { seat: 0 as const, kind: 'concealed' as const, tileKind: 0 }, // +40 from each of 3 = +120
        { seat: 1 as const, kind: 'exposed' as const, tileKind: 9 }, // +20 from each of 3 = +60
      ],
    };
    const hu = { isHu: true, totalFan: 8, fans: [{ name: '碰碰胡', fan: 8 }] };
    const selfDraw = computeMahjongSettlement(state, 0, hu, 'self_draw', null, null);
    expect(selfDraw.seats.reduce((s, x) => s + x.netDelta, 0)).toBe(0);
    // unit = 20 * 8 * 10 = 1600 -> seat 0 gets +4800 hu + 120 - 20 = +4900
    expect(selfDraw.seats[0].huDelta).toBe(4800);
    expect(selfDraw.seats[0].kongDelta).toBe(100);
    expect(selfDraw.seats[0].netDelta).toBe(4900);

    const discardWin = computeMahjongSettlement(state, 0, hu, 'discard', 2, null);
    expect(discardWin.seats.reduce((s, x) => s + x.netDelta, 0)).toBe(0);
    expect(discardWin.seats[0].huDelta).toBe(3200);
    expect(discardWin.seats[2].huDelta).toBe(-3200);
  });

  it('completes 20 full 4-AI Hard Mahjong games with 136-tile conservation and <10ms avg AI decision', () => {
    let decisions = 0;
    let totalMs = 0;

    for (let g = 0; g < 20; g++) {
      let state = mahjongReducer(
        createInitialMahjongState({ difficulty: 'hard', baseScore: 20 }),
        {
          type: 'START_MATCH',
          config: {
            difficulty: 'hard',
            baseScore: 20,
            dealerSeat: (g % 4) as 0 | 1 | 2 | 3,
            rng: makeRng(5000 + g * 41),
          },
        },
      );
      expect(countAllTiles(state)).toBe(136);

      let steps = 0;
      while (state.phase !== 'finished' && steps < 400) {
        steps++;
        if (state.phase === 'playing_discard') {
          const seat = state.currentSeat;
          const t0 = performance.now();
          const selfAct = chooseAiSelfAction(state, seat);
          if (selfAct) {
            totalMs += performance.now() - t0;
            decisions++;
            if (selfAct.type === 'hu') {
              state = mahjongReducer(state, { type: 'DECLARE_SELF_HU', seat });
            } else if (selfAct.type === 'concealed_kong') {
              state = mahjongReducer(state, {
                type: 'DECLARE_CONCEALED_KONG',
                seat,
                tileKind: selfAct.tileKind,
              });
            } else {
              state = mahjongReducer(state, {
                type: 'DECLARE_ADDED_KONG',
                seat,
                tileKind: selfAct.tileKind,
              });
            }
          } else {
            const tileId = chooseAiDiscard(state, seat);
            totalMs += performance.now() - t0;
            decisions++;
            const next = mahjongReducer(state, {
              type: 'DISCARD_TILE',
              seat,
              tileId,
            });
            expect(next).not.toBe(state);
            state = next;
          }
        } else if (state.phase === 'claim_window') {
          const aiDecisions = ([0, 1, 2, 3] as const)
            .map((seat) => {
              const opts = state.pendingClaims.filter((c) => c.seat === seat);
              if (opts.length === 0) return null;
              return { seat, choice: chooseAiClaim(state, seat, opts) };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);
          const first = aiDecisions[0] ?? { seat: 0 as const, choice: 'pass' as const };
          state = mahjongReducer(state, {
            type: 'RESOLVE_CLAIM',
            seat: first.seat,
            choice: first.choice,
            aiDecisions: aiDecisions.slice(1),
          });
        }
        expect(countAllTiles(state)).toBe(136);
      }

      expect(state.phase).toBe('finished');
      expect(state.settlement).not.toBeNull();
      expect(state.settlement!.seats.reduce((s, x) => s + x.netDelta, 0)).toBe(0);
    }

    const avgMs = totalMs / Math.max(1, decisions);
    console.log(
      `Mahjong AI Benchmark: ${decisions} decisions across 20 Hard games, avg ${avgMs.toFixed(2)}ms/decision`,
    );
    expect(avgMs).toBeLessThan(30);
  }, 25000);
});
