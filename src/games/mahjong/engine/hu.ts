import { ORPHAN_KINDS, isHonor, isTerminalOrHonor, tileSuit, toCounts } from './tiles';
import type {
  FanItem,
  HuContext,
  HuResult,
  Meld,
  Tile,
  TileKind,
  WaitingInfo,
} from './types';

interface DecomposedMeld {
  kind: 'seq' | 'pung';
  base: TileKind;
}

interface Decomp {
  pair: TileKind;
  melds: DecomposedMeld[];
}

export interface MahjongFanMeta {
  readonly name: string;
  readonly fan: number;
  readonly desc: string;
}

export const MAHJONG_FAN_TABLE: readonly MahjongFanMeta[] = [
  { name: '十三幺', fan: 88, desc: '万筒条1/9 + 东南西北中发白，其中一张成对' },
  { name: '大三元', fan: 88, desc: '同时拥有中、發、白三组刻子或杠' },
  { name: '字一色', fan: 64, desc: '全部由东南西北中发白组成' },
  { name: '小三元', fan: 64, desc: '中發白两组刻子/杠 + 一组雀头对子' },
  { name: '天胡', fan: 32, desc: '庄家起手 14 张直接胡牌' },
  { name: '清一色', fan: 24, desc: '全部为同一花色序数牌（全万/全筒/全条）' },
  { name: '豪华七对', fan: 24, desc: '七小对且含 4 张同牌（每多一组 +8 番）' },
  { name: '地胡', fan: 24, desc: '闲家首轮直接胡牌' },
  { name: '七小对', fan: 16, desc: '7 组对子组成的门清特殊胡牌' },
  { name: '一条龙', fan: 16, desc: '同花色含 1~9 完整三组顺子' },
  { name: '混一色', fan: 12, desc: '单一花色序数牌 + 字牌组成' },
  { name: '碰碰胡', fan: 8, desc: '4 组面子全部为刻子或杠' },
  { name: '混幺九', fan: 8, desc: '全部由 1/9 老头牌或字牌组成' },
  { name: '杠上开花', fan: 8, desc: '开杠补牌直接自摸胡牌' },
  { name: '抢杠胡', fan: 8, desc: '他人加杠时恰好是自己的胡牌张' },
  { name: '海底捞月', fan: 8, desc: '牌墙最后一张自摸胡牌' },
  { name: '门前清', fan: 2, desc: '无吃、碰、明杠（暗杠允许）' },
  { name: '自摸', fan: 2, desc: '自己摸到胡牌张' },
  { name: '箭刻', fan: 2, desc: '每组中/發/白刻子或杠（非大小三元时计）' },
  { name: '暗杠 / 明杠', fan: 2, desc: '暗杠每组 +2 番，明杠/加杠每组 +1 番' },
  { name: '平胡', fan: 1, desc: '无其他更高番型时的基础胡牌' },
];

function isThirteenOrphans(counts: number[], meldCount: number): boolean {
  if (meldCount > 0) return false;
  let total = 0;
  let pairCount = 0;
  for (let i = 0; i < 34; i++) total += counts[i];
  if (total !== 14) return false;
  for (const k of ORPHAN_KINDS) {
    if (counts[k] === 0) return false;
    if (counts[k] === 2) pairCount++;
    else if (counts[k] > 2) return false;
  }
  return pairCount === 1;
}

function getSevenPairsQuads(counts: number[], meldCount: number): number {
  if (meldCount > 0) return -1;
  let pairs = 0;
  let quads = 0;
  let total = 0;
  for (let i = 0; i < 34; i++) {
    const c = counts[i];
    total += c;
    if (c === 0) continue;
    if (c === 2) pairs++;
    else if (c === 4) {
      pairs += 2;
      quads++;
    } else {
      return -1;
    }
  }
  return total === 14 && pairs === 7 ? quads : -1;
}

function extractMelds(
  counts: number[],
  needed: number,
  acc: DecomposedMeld[],
  out: DecomposedMeld[][],
  maxResults: number,
): void {
  if (out.length >= maxResults) return;
  if (needed === 0) {
    out.push(acc.slice());
    return;
  }

  let first = -1;
  for (let i = 0; i < 34; i++) {
    if (counts[i] > 0) {
      first = i;
      break;
    }
  }
  if (first === -1) return;

  // Option 1: Pung
  if (counts[first] >= 3) {
    counts[first] -= 3;
    acc.push({ kind: 'pung', base: first });
    extractMelds(counts, needed - 1, acc, out, maxResults);
    acc.pop();
    counts[first] += 3;
  }

  // Option 2: Sequence (only for numbered suits 0..26, index within suit <= 6)
  if (
    first <= 26 &&
    first % 9 <= 6 &&
    counts[first + 1] > 0 &&
    counts[first + 2] > 0
  ) {
    counts[first] -= 1;
    counts[first + 1] -= 1;
    counts[first + 2] -= 1;
    acc.push({ kind: 'seq', base: first });
    extractMelds(counts, needed - 1, acc, out, maxResults);
    acc.pop();
    counts[first] += 1;
    counts[first + 1] += 1;
    counts[first + 2] += 1;
  }
}

function getAllStandardDecomps(
  concealedCounts: number[],
  openMeldCount: number,
): Decomp[] {
  const neededMelds = 4 - openMeldCount;
  if (neededMelds < 0) return [];
  const total = concealedCounts.reduce((a, b) => a + b, 0);
  if (total !== neededMelds * 3 + 2) return [];

  const copy = concealedCounts.slice();
  const decomps: Decomp[] = [];

  for (let pair = 0; pair < 34; pair++) {
    if (copy[pair] < 2) continue;
    copy[pair] -= 2;
    const found: DecomposedMeld[][] = [];
    extractMelds(copy, neededMelds, [], found, 6);
    for (const m of found) {
      decomps.push({ pair, melds: m });
    }
    copy[pair] += 2;
  }
  return decomps;
}

export function canHuQuick(counts: number[], meldCount: number): boolean {
  if (isThirteenOrphans(counts, meldCount)) return true;
  if (getSevenPairsQuads(counts, meldCount) >= 0) return true;
  const needed = 4 - meldCount;
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== needed * 3 + 2) return false;

  const copy = counts.slice();
  for (let p = 0; p < 34; p++) {
    if (copy[p] < 2) continue;
    copy[p] -= 2;
    const found: DecomposedMeld[][] = [];
    extractMelds(copy, needed, [], found, 1);
    copy[p] += 2;
    if (found.length > 0) return true;
  }
  return false;
}

function computeSuitFlags(
  concealedCounts: number[],
  melds: Meld[],
): {
  hasHonor: boolean;
  numberSuits: Set<string>;
  allTerminalOrHonor: boolean;
} {
  let hasHonor = false;
  let allTerminalOrHonor = true;
  const numberSuits = new Set<string>();

  const checkKind = (k: TileKind) => {
    if (isHonor(k)) hasHonor = true;
    else numberSuits.add(tileSuit(k));
    if (!isTerminalOrHonor(k)) allTerminalOrHonor = false;
  };

  for (let k = 0; k < 34; k++) {
    if (concealedCounts[k] > 0) checkKind(k);
  }
  for (const m of melds) {
    for (const k of m.kinds) checkKind(k);
  }
  return { hasHonor, numberSuits, allTerminalOrHonor };
}

function appendContextFans(
  fans: FanItem[],
  melds: Meld[],
  ctx: HuContext,
  isSpecialNoMenqing: boolean,
): void {
  const hasExposed = melds.some((m) => !m.isConcealed);
  const concealedKongs = melds.filter((m) => m.type === 'concealed_kong').length;
  const openKongs = melds.filter(
    (m) => m.type === 'exposed_kong' || m.type === 'added_kong',
  ).length;

  if (ctx.isHeavenly) fans.push({ name: '天胡', fan: 32 });
  if (ctx.isEarthly) fans.push({ name: '地胡', fan: 24 });
  if (ctx.isKongFlower) fans.push({ name: '杠上开花', fan: 8 });
  if (ctx.winType === 'rob_kong') fans.push({ name: '抢杠胡', fan: 8 });
  if (ctx.isSeaBottom) fans.push({ name: '海底捞月', fan: 8 });
  if (!hasExposed && !isSpecialNoMenqing && !ctx.isHeavenly) {
    fans.push({ name: '门前清', fan: 2 });
  }
  if (ctx.winType === 'self_draw' && !ctx.isHeavenly) {
    fans.push({ name: '自摸', fan: 2 });
  }
  if (concealedKongs > 0) {
    fans.push({
      name: concealedKongs > 1 ? `暗杠×${concealedKongs}` : '暗杠',
      fan: concealedKongs * 2,
    });
  }
  if (openKongs > 0) {
    fans.push({
      name: openKongs > 1 ? `明杠×${openKongs}` : '明杠',
      fan: openKongs,
    });
  }
}

function scoreStandardDecomp(
  decomp: Decomp,
  concealedCounts: number[],
  melds: Meld[],
  ctx: HuContext,
): HuResult {
  const fans: FanItem[] = [];
  const allMelds: DecomposedMeld[] = [
    ...decomp.melds,
    ...melds.map((m): DecomposedMeld => ({
      kind: m.type === 'chi' ? 'seq' : 'pung',
      base: Math.min(...m.kinds),
    })),
  ];

  const { hasHonor, numberSuits, allTerminalOrHonor } = computeSuitFlags(
    concealedCounts,
    melds,
  );

  // Dragon pungs/kongs count
  let dragonPungs = 0;
  for (const dm of allMelds) {
    if (dm.kind === 'pung' && dm.base >= 31 && dm.base <= 33) {
      dragonPungs++;
    }
  }
  const dragonPair = decomp.pair >= 31 && decomp.pair <= 33;

  if (dragonPungs === 3) {
    fans.push({ name: '大三元', fan: 88 });
  } else if (dragonPungs === 2 && dragonPair) {
    fans.push({ name: '小三元', fan: 64 });
  }

  // Suit patterns
  if (numberSuits.size === 0 && hasHonor) {
    fans.push({ name: '字一色', fan: 64 });
  } else if (numberSuits.size === 1 && !hasHonor) {
    fans.push({ name: '清一色', fan: 24 });
  } else if (numberSuits.size === 1 && hasHonor) {
    fans.push({ name: '混一色', fan: 12 });
  }

  // Pure straight (一条龙): 0,3,6 or 9,12,15 or 18,21,24
  for (const suitStart of [0, 9, 18]) {
    const has123 = allMelds.some((m) => m.kind === 'seq' && m.base === suitStart);
    const has456 = allMelds.some((m) => m.kind === 'seq' && m.base === suitStart + 3);
    const has789 = allMelds.some((m) => m.kind === 'seq' && m.base === suitStart + 6);
    if (has123 && has456 && has789) {
      fans.push({ name: '一条龙', fan: 16 });
      break;
    }
  }

  // All pungs (碰碰胡)
  if (allMelds.every((m) => m.kind === 'pung')) {
    fans.push({ name: '碰碰胡', fan: 8 });
  }

  // All terminals & honors (混幺九) — skip if already 字一色
  if (allTerminalOrHonor && numberSuits.size > 0) {
    fans.push({ name: '混幺九', fan: 8 });
  }

  // Dragon pungs (箭刻) when not 大/小三元
  if (dragonPungs > 0 && dragonPungs < 3 && !(dragonPungs === 2 && dragonPair)) {
    fans.push({
      name: dragonPungs > 1 ? `箭刻×${dragonPungs}` : '箭刻',
      fan: dragonPungs * 2,
    });
  }

  appendContextFans(fans, melds, ctx, false);

  if (fans.length === 0) {
    fans.push({ name: '平胡', fan: 1 });
  }

  const totalFan = fans.reduce((sum, f) => sum + f.fan, 0);
  return { isHu: true, totalFan, fans };
}

export function evaluateHu(
  concealedCounts: number[],
  melds: Meld[],
  ctx: HuContext,
): HuResult {
  let best: HuResult = { isHu: false, totalFan: 0, fans: [] };

  // 1. Thirteen Orphans (十三幺)
  if (isThirteenOrphans(concealedCounts, melds.length)) {
    const fans: FanItem[] = [{ name: '十三幺', fan: 88 }];
    appendContextFans(fans, melds, ctx, true);
    return {
      isHu: true,
      totalFan: fans.reduce((s, f) => s + f.fan, 0),
      fans,
    };
  }

  // 2. Seven Pairs / Deluxe Seven Pairs (七小对 / 豪华七对)
  const quads = getSevenPairsQuads(concealedCounts, melds.length);
  if (quads >= 0) {
    const fans: FanItem[] = [];
    const { hasHonor, numberSuits, allTerminalOrHonor } = computeSuitFlags(
      concealedCounts,
      melds,
    );
    if (quads >= 1) {
      fans.push({
        name: quads > 1 ? `豪华七对×${quads}` : '豪华七对',
        fan: 24 + (quads - 1) * 8,
      });
    } else {
      fans.push({ name: '七小对', fan: 16 });
    }
    if (numberSuits.size === 0 && hasHonor) {
      fans.push({ name: '字一色', fan: 64 });
    } else if (numberSuits.size === 1 && !hasHonor) {
      fans.push({ name: '清一色', fan: 24 });
    } else if (numberSuits.size === 1 && hasHonor) {
      fans.push({ name: '混一色', fan: 12 });
    } else if (allTerminalOrHonor && numberSuits.size > 0) {
      fans.push({ name: '混幺九', fan: 8 });
    }
    appendContextFans(fans, melds, ctx, true);
    best = {
      isHu: true,
      totalFan: fans.reduce((s, f) => s + f.fan, 0),
      fans,
    };
  }

  // 3. Standard 4 melds + 1 pair decompositions
  const decomps = getAllStandardDecomps(concealedCounts, melds.length);
  for (const d of decomps) {
    const candidate = scoreStandardDecomp(d, concealedCounts, melds, ctx);
    if (candidate.totalFan > best.totalFan) {
      best = candidate;
    }
  }

  return best;
}

export function findWaitingTiles(hand: Tile[], melds: Meld[]): WaitingInfo[] {
  const counts = toCounts(hand);
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== (4 - melds.length) * 3 + 1) return [];

  const waits: WaitingInfo[] = [];
  for (let kind = 0; kind < 34; kind++) {
    if (counts[kind] >= 4) continue;
    counts[kind] += 1;
    if (canHuQuick(counts, melds.length)) {
      const res = evaluateHu(counts, melds, { winType: 'discard' });
      const top = res.fans[0];
      waits.push({
        kind,
        maxFan: res.totalFan,
        mainFanName: top ? top.name : '平胡',
      });
    }
    counts[kind] -= 1;
  }
  return waits;
}

export function findTenpaiDiscards(
  hand: Tile[],
  melds: Meld[],
): Map<TileKind, WaitingInfo[]> {
  const result = new Map<TileKind, WaitingInfo[]>();
  const counts = toCounts(hand);
  const total = counts.reduce((a, b) => a + b, 0);
  if (total !== (4 - melds.length) * 3 + 2) return result;

  for (let kind = 0; kind < 34; kind++) {
    if (counts[kind] === 0) continue;
    counts[kind] -= 1;
    const waits: WaitingInfo[] = [];
    for (let w = 0; w < 34; w++) {
      if (counts[w] >= 4) continue;
      counts[w] += 1;
      if (canHuQuick(counts, melds.length)) {
        const res = evaluateHu(counts, melds, { winType: 'discard' });
        waits.push({
          kind: w,
          maxFan: res.totalFan,
          mainFanName: res.fans[0]?.name ?? '平胡',
        });
      }
      counts[w] -= 1;
    }
    counts[kind] += 1;
    if (waits.length > 0) {
      result.set(kind, waits);
    }
  }
  return result;
}
