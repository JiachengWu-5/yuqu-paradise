import { birdArts } from '../birds/skills';
import { findHabitat, habitats } from '../birds/species';
export const rookeryKey = 'yuqu.rookery.1';
import {
  BENCH,
  COLS,
  FIELD,
  SLOT_COUNT,
  bench,
  contiguous,
  designations,
  deployedIds,
  fieldSlots,
  isBench,
  onField,
  packSlots,
  trackRoles,
} from './board';
import { parseJson, readRaw } from '../../platform/save';
export { BENCH, COLS, FIELD } from './board';
export const ROUNDS = 12;
export const jobs = [
  { name: '重卫', hp: 168, power: 15, reach: 1.23, delay: 1, effect: '嘲讽邻敌并为自己加盾', icon: '盾' },
  { name: '游隼', hp: 96, power: 22, reach: 1.36, delay: 0.81, effect: '绕后突击，追击残血', icon: '袭' },
  { name: '羽射', hp: 84, power: 20, reach: 3.6, delay: 1, effect: '向同一目标连射三次', icon: '射' },
  { name: '鸣疗', hp: 94, power: 12, reach: 3.4, delay: 1, effect: '治疗生命比例最低的队友', icon: '疗' },
  { name: '霜咒', hp: 80, power: 25, reach: 3.2, delay: 1.35, effect: '冻结目标并波及周围', icon: '霜' },
  {
    name: '领唱',
    hp: 106,
    power: 15,
    reach: 2.45,
    delay: 0.99,
    effect: '全队加速并回复少量生命',
    icon: '奏',
  },
] as const;
export const links = [
  ['涟漪', '开战获得护盾', '#5cdceb'],
  ['绿荫', '每秒恢复生命', '#89dd88'],
  ['山岚', '额外攻击力', '#ffaf79'],
  ['雨歌', '额外攻速', '#e5a2ee'],
  ['潮音', '施技时群体伤害', '#7bbdff'],
  ['长风', '每三击额外追击', '#ffda75'],
] as const;
// Two different recruits sign the lesser pact, four unlock a battlefield ability.
// Six makes the ability recur every 3.5 seconds instead of every six.
export const banners = [
  ['碧波盟', '沧浪壁垒', '潮墙推敌，友方获得生命上限 15% 的盾'],
  ['春林盟', '春归万物', '复活一只阵亡伙伴，若无阵亡则群体治疗'],
  ['丹枫盟', '赤羽燎原', '天火轰击体力最高的三名敌人'],
  ['繁花盟', '万翼齐鸣', '全队立即发动一次绝技'],
  ['听潮盟', '极寒风暴', '冻结敌群 1.5 秒，寒潮造成群体伤害'],
  ['逐风盟', '万箭穿云', '集火最弱敌人，余箭自动追击下一个'],
] as const;
export const bannerText = (count: number) =>
  count >= 6 ? '大盟约⁺' : count >= 4 ? '大盟约' : count >= 2 ? '小盟约' : '未缔约';
// The core is a particular piece, not every copy of a species. Its habitat
// supplies the command; the normal 2/4/6 pacts remain available to mixed flocks.
export const commands = [
  { name: '潮汐守望', effect: '全队加盾，水浪击退敌群', starter: 0 },
  { name: '春风回响', effect: '全队回血并解除控制，伤势最重者获得护盾', starter: 2 },
  { name: '落日爆羽', effect: '重击最强敌人，火羽溅射周围', starter: 5 },
  { name: '百鸟和鸣', effect: '全队加速并提前发动下一次绝技', starter: 16 },
  { name: '霜海凝时', effect: '冰封全场，对每个敌人造成伤害', starter: 19 },
  { name: '疾风连斩', effect: '连续追击残血，击退后转向下一人', starter: 7 },
] as const;

export const sigils = [
  ['春水', '开战时全队加 22% 护盾'],
  ['余响', '首次绝技提前两击'],
  ['养精', '胜利时恢复一点营地耐久'],
  ['丰年', '每回合多收 3 枚羽币'],
  ['飞刃', '所有棋子攻击加 18%'],
  ['群栖', '上阵上限 +1，最高 9'],
  ['寒露', '技能命中时目标额外眩晕 0.5 秒'],
  ['沐光', '战斗中每秒恢复 2% 生命'],
  ['流风', '全队攻速提升 20%'],
] as const;
export const flock = birdArts.map((art) => {
  const habitat = findHabitat(art.id);
  const index = habitats[habitat].birds.indexOf(art.id);
  const job = (index + habitat) % 6;
  const cost = index <= 4 ? 1 : index <= 8 ? 2 : index <= 10 ? 3 : 4;
  // Each species has a role, a habitat and a second skill determined by its flight technique.
  return {
    ...art,
    habitat,
    job,
    cost,
    bonus: art.base,
    desc:
      jobs[job].effect +
      '，' +
      [
        '额外定身',
        '自身急速',
        '回响再伤',
        '突击增伤',
        '穿透后排',
        '冰封邻敌',
        '获得护盾',
        '击退敌人',
        '全队蓄能',
        '两侧飞羽',
        '鼓舞最弱队友',
        '斩杀残血',
      ][art.base],
  };
});
export type Token = { bird: number; rank: number };
export type Rookery = {
  seed: number;
  level: number;
  xp: number;
  gold: number;
  hp: number;
  round: number;
  victories: number;
  points?: number;
  difficulty: number;
  focus: number;
  core?: number;
  flight?: number;
  stackCore?: number;
  autoCore?: boolean;
  slots: (Token | null)[];
  shop: number[];
  lock: boolean;
  relics: number[];
  offers: number[];
};
export type Save = Rookery;
export const promotionBonus = (rank: number) => (rank === 3 ? 350 : rank === 2 ? 100 : 0);
export const battlePoints = (kills: number, won = false) => 35 * kills + (won ? 500 : 0);
export const totalPoints = (s: Rookery) => s.points ?? s.victories * 500;
export const rankFactor = (r: number) => [0, 1, 1.85, 3.25][r];
export const strength = (bird: number, rank: number) =>
  rankFactor(rank) * (1 + 0.22 * (flock[bird].cost - 1));
export const maxHealth = (job: number, scale: number) => Math.round(jobs[job].hp * scale * 1.8);
export const capacity = (s: Rookery) => Math.min(9, s.level + (s.relics.includes(5) ? 1 : 0));
export const deployed = (s: Rookery) => deployedIds(s).map((i) => s.slots[i]!);
export const xpCost = (level: number) => 4 + (level - 3) * 2;
export const price = (t: Token) => flock[t.bird].cost * [0, 1, 3, 8][t.rank];
export const interest = (s: Rookery) => Math.min(4, Math.floor(s.gold / 5));
export const earn = (s: Rookery) => 6 + interest(s) + (s.relics.includes(3) ? 3 : 0);
export function synergy(s: Rookery) {
  const ids = [...new Set(deployed(s).map((t) => t.bird))];
  return habitats.map((_, i) => ids.filter((id) => flock[id].habitat === i).length);
}
export function coreIndex(s: Rookery, preferredCamp = -1) {
  if (s.core != null && onField(s.core) && s.slots[s.core]) return s.core;
  // Also upgrades 3.6.0 saves, without changing pieces or the shop.
  let best = -1,
    score = -1;
  for (const at of fieldSlots) {
    const t = s.slots[at];
    if (!t) continue;
    const weight = t.rank * 10 + flock[t.bird].cost + (flock[t.bird].habitat === preferredCamp ? 100 : 0);
    if (weight > score) {
      score = weight;
      best = at;
    }
  }
  return best;
}
function track(s: Rookery) {
  const refs = trackRoles(s);
  refs[0] = s.slots[coreIndex(s)];
  return refs;
}
function reposition(s: Rookery, refs: (Token | null | undefined)[]) {
  packSlots(s, refs);
  s.core = coreIndex(s, refs[0] ? flock[refs[0].bird].habitat : -1);
}
export function appoint(s: Rookery, at: number) {
  if (s.offers.length || outcome(s) || !onField(at) || !s.slots[at]) return false;
  s.core = at;
  s.focus = -1;
  return true;
}
export const commandTier = (different: number) => Math.min(3, Math.floor(different / 2));
export const commandBonus = (different: number) => [0, 15, 35, 55][commandTier(different)];

// Optional opening, priced exactly like the ordinary one-coin shop offers.
// Filling the initial shop from the chosen camp is only possible on an empty start.
export function hireStarter(s: Rookery, camp: number) {
  if (s.round !== 1 || s.slots.some(Boolean) || s.offers.length || s.gold < 1 || !commands[camp]) return -1;
  const id = commands[camp].starter;
  s.shop[0] = id;
  const at = buy(s, 0);
  if (at < 0) return -1;
  appoint(s, at);
  s.lock = false;
  deal(s, 'camp');
  // At least one new species, so the lesser pact can always be reached.
  const ally = flock.filter((b) => b.habitat === camp && b.id !== id && b.cost === 1);
  s.shop[0] = ally[Math.floor(random(s) * ally.length)].id;
  return at;
}

function random(s: Rookery) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}
const pick = (s: Rookery, pool: number[]) => pool[Math.floor(random(s) * pool.length)];
export function focusOf(s: Rookery) {
  if (s.focus >= 0) return s.focus;
  const core = s.slots[coreIndex(s)];
  if (core) return flock[core.bird].habitat;
  const count = synergy(s);
  const most = Math.max(...count);
  const owned = [...deployed(s), ...s.slots.slice(FIELD, FIELD + BENCH).filter((t): t is Token => !!t)];
  const first = owned.find((t) => count[flock[t.bird].habitat] === most);
  return first ? flock[first.bird].habitat : flock[s.shop.find((id) => id >= 0) ?? 0].habitat;
}
export const maxCost = (s: Rookery) => (s.level < 4 ? 2 : s.level < 6 ? 3 : 4);
export type DrawMode = 'camp' | 'random' | 'first';
function deal(s: Rookery, mode: DrawMode = 'camp') {
  const chosen = focusOf(s);
  const pool = flock.filter((a) => a.cost <= maxCost(s)).map((a) => a.id);
  const camp = pool.filter((id) => flock[id].habitat === chosen);
  const owned = s.slots.flatMap((t) => (t && t.rank < 3 && flock[t.bird].habitat === chosen ? [t.bird] : []));
  // Completely uniform draw for the random button. Never apply the merge preference to it.
  if (mode === 'random') {
    s.shop = Array.from({ length: 5 }, () => pick(s, pool));
    return;
  }
  if (mode === 'first') {
    const first = [0, 2, 3].map((job) =>
      pick(
        s,
        pool.filter((id) => flock[id].job === job && flock[id].cost === 1),
      ),
    );
    const a = pick(s, first);
    s.shop = [
      ...first,
      pick(
        s,
        pool.filter((id) => flock[id].habitat === flock[a].habitat && id !== a),
      ),
      a,
    ];
    return;
  }
  s.shop = [
    pick(s, camp),
    pick(s, camp),
    pick(s, owned.length ? owned : camp),
    pick(s, random(s) < 0.5 ? camp : pool),
    pick(s, pool),
  ];
}
export function startRookery(difficulty = 1, seed = Math.floor(Math.random() * 0x100000000)): Rookery {
  const s: Rookery = {
    seed,
    level: 3,
    xp: 0,
    gold: 8,
    hp: 6,
    round: 1,
    victories: 0,
    difficulty,
    focus: -1,
    core: -1,
    flight: -1,
    stackCore: -1,
    autoCore: true,
    slots: Array(SLOT_COUNT).fill(null),
    shop: [],
    lock: false,
    relics: [],
    offers: [],
  };
  deal(s, 'first');
  return s;
}
export function canRefresh(s: Rookery, mode: 'camp' | 'random' = 'camp') {
  const cost = mode === 'camp' ? 2 : 1;
  return s.gold >= cost && !s.offers.length && (s.slots.some(Boolean) || s.gold - cost >= maxCost(s));
}
export function refresh(s: Rookery, mode: 'camp' | 'random' = 'camp') {
  if (!canRefresh(s, mode)) return false;
  s.gold -= mode === 'camp' ? 2 : 1;
  s.lock = false;
  deal(s, mode);
  return true;
}
function gainXp(s: Rookery, xp: number) {
  s.xp += xp;
  while (s.level < 8 && s.xp >= xpCost(s.level)) {
    s.xp -= xpCost(s.level);
    s.level++;
  }
  if (s.level === 8) s.xp = 0;
}
export function train(s: Rookery) {
  if (s.gold < 4 || s.level >= 8 || s.offers.length || (!s.slots.some(Boolean) && s.gold < 8)) return false;
  s.gold -= 4;
  gainXp(s, 4);
  return true;
}
export function matches(s: Rookery, id: number, rank = 1) {
  return s.slots.flatMap((t, j) => (t?.bird === id && t.rank === rank ? [j] : []));
}
export function canBuy(s: Rookery, index: number) {
  const id = s.shop[index];
  return (
    !!flock[id] &&
    !s.offers.length &&
    s.gold >= flock[id].cost &&
    (matches(s, id).length >= 2 || bench.some((k) => !s.slots[k]) || deployed(s).length < capacity(s))
  );
}
export function buy(s: Rookery, index: number) {
  if (!canBuy(s, index)) return -1;
  const id = s.shop[index],
    def = flock[id];
  const refs = track(s);
  const prior = s.slots.slice();
  const merged = new Set<Token>();
  s.gold -= def.cost;
  s.shop[index] = -1;
  let at = -1,
    rank = 1;
  // A third copy merges before checking bench space. A role assigned to either
  // input follows the promoted bird, even in a second promotion on the same buy.
  while (rank < 3) {
    const found = matches(s, id, rank);
    if (found.length < 2) break;
    const kept = found.sort((a, b) => Number(isBench(a)) - Number(isBench(b))).slice(0, 2);
    if (at < 0 || (isBench(at) && kept.some(onField))) at = kept[0];
    for (const i of kept) {
      merged.add(s.slots[i]!);
      s.slots[i] = null;
    }
    rank++;
  }
  const carries = refs.find((t) => t && merged.has(t));
  if (carries) {
    const where = prior.indexOf(carries);
    if (onField(where)) at = where;
  }
  if (at < 0) {
    if (deployed(s).length < capacity(s)) {
      const middle = [3, 2, 4, 1, 5, 0, 6];
      const rows = def.job >= 2 ? [2, 1, 0] : [0, 1, 2];
      const normal = rows.flatMap((r) => middle.map((i) => i + r * COLS));
      // Give the very first recruits a visible flight path. A manually moved
      // leader is never moved back to complete a preset.
      const opening = deployed(s).length === 0 ? [3] : s.slots[3] ? [9, 11, 15, 19] : [];
      at = [...opening, ...normal].find((i) => !s.slots[i])!;
    } else at = bench.find((i) => !s.slots[i])!;
  }
  s.points = totalPoints(s) + promotionBonus(rank);
  const added = { bird: id, rank };
  s.slots[at] = added;
  reposition(
    s,
    refs.map((t) => (t && merged.has(t) ? added : t)),
  );
  return s.slots.indexOf(added);
}
export function swap(s: Rookery, a: number, b: number) {
  if (!s.slots[a] || s.offers.length || a === b || !Number.isInteger(b) || b < 0 || b >= s.slots.length)
    return false;
  if (!s.slots[b] && b >= FIELD + BENCH) return false;
  if (onField(b) && isBench(a) && !s.slots[b] && deployed(s).length >= capacity(s)) return false;
  const refs = track(s);
  [s.slots[a], s.slots[b]] = [s.slots[b], s.slots[a]];
  reposition(s, refs);
  return true;
}
export function sell(s: Rookery, i: number) {
  const t = s.slots[i];
  if (!t || s.offers.length || s.slots.filter(Boolean).length === 1) return false;
  const refs = track(s);
  s.gold += price(t);
  s.slots[i] = null;
  reposition(s, refs);
  return true;
}
export function claim(s: Rookery, i: number) {
  if (!s.offers.includes(i)) return false;
  s.relics.push(i);
  s.offers = [];
  return true;
}
export const outcome = (s: Rookery) => (s.hp <= 0 ? 'lost' : s.round > ROUNDS ? 'won' : '');
export function settleRound(s: Rookery, won: boolean, kills = 0) {
  if (outcome(s) || s.offers.length) return;
  s.points = totalPoints(s) + battlePoints(kills, won);
  if (won) {
    s.victories++;
    if (s.relics.includes(2)) s.hp = Math.min(6, s.hp + 1);
  } else s.hp -= s.round % 4 === 0 ? 3 : 2;
  if (!won && s.round === ROUNDS) s.hp = 0;
  s.round++;
  if (outcome(s)) return;
  s.gold += earn(s) + (won ? 1 : 0);
  gainXp(s, 2);
  if (!s.lock || s.shop.every((id) => id < 0)) deal(s);
  s.lock = false;
  if ((s.round - 1) % 3 === 0) {
    while (s.offers.length < 3)
      s.offers.push(
        pick(
          s,
          sigils.map((_, i) => i).filter((i) => !s.offers.includes(i) && !s.relics.includes(i)),
        ),
      );
  }
}
function validCurrent(v: unknown): v is Rookery {
  try {
    const s = v as Rookery;
    const ok = (x: number, min: number, max: number) => Number.isInteger(x) && x >= min && x <= max;
    return (
      !!s &&
      (s.points == null || ok(s.points, 0, 1000000)) &&
      ok(s.round, 1, ROUNDS) &&
      ok(s.seed, 0, 0xffffffff) &&
      ok(s.difficulty, 0, 2) &&
      ok(s.focus, -1, 5) &&
      ok(s.victories, 0, s.round - 1) &&
      ok(s.hp, 1, 6) &&
      ok(s.gold, 0, 999) &&
      ok(s.level, 3, 8) &&
      ok(s.xp, 0, xpCost(s.level) - 1) &&
      typeof s.lock === 'boolean' &&
      Array.isArray(s.shop) &&
      s.shop.length === 5 &&
      s.shop.every((i) => ok(i, -1, 71)) &&
      Array.isArray(s.relics) &&
      Array.isArray(s.offers) &&
      [0, 3].includes(s.offers.length) &&
      s.relics.length <= 3 &&
      s.relics.length + Number(s.offers.length > 0) === Math.floor((s.round - 1) / 3) &&
      [...s.relics, ...s.offers].every((t, i, a) => ok(t, 0, 8) && a.indexOf(t) === i) &&
      Array.isArray(s.slots) &&
      s.slots.length === SLOT_COUNT &&
      contiguous(s.slots) &&
      designations.every((k) => {
        const i = s[k];
        return i === undefined || i === -1 || (onField(i) && !!s.slots[i]);
      }) &&
      (s.autoCore === undefined || typeof s.autoCore === 'boolean') &&
      s.slots.every((t) => t === null || (t && ok(t.bird, 0, 71) && ok(t.rank, 1, 3))) &&
      deployed(s).length <= capacity(s)
    );
  } catch {
    return false;
  }
}
// 3.6.0 used two rows of six with six reserve slots. Leave the original
// front/back rows and all bench positions intact and insert an empty middle row.
export function decodeRookery(v: unknown): Rookery | null {
  let candidate = v;
  if (v && typeof v === 'object' && 'slots' in v && Array.isArray(v.slots) && v.slots.length === 18) {
    const old = v as Rookery;
    const migrate = (i: number) => (i >= 12 ? FIELD + i - 12 : i < 6 ? i : i - 6 + 2 * COLS);
    const slots = Array(SLOT_COUNT).fill(null);
    old.slots.forEach((t, i) => {
      slots[migrate(i)] = t;
    });
    const upgraded = { ...old, slots };
    for (const k of designations) {
      const i = old[k];
      if (i == null || i === -1) continue;
      if (!Number.isInteger(i) || i < 0 || i >= 12) return null;
      upgraded[k] = migrate(i);
    }
    candidate = upgraded;
  }
  if (!validCurrent(candidate)) return null;
  return { ...candidate, core: coreIndex(candidate), autoCore: candidate.autoCore ?? true };
}
export const validRookery = (v: unknown) => !!decodeRookery(v);
export const restoreRookery = () => decodeRookery(parseJson(readRaw(rookeryKey)));

// Use the real merge and auto-placement rules for the shop preview. A shortfall
// affects the purchase button, not the ability to read the card.
export function offerPreview(s: Rookery, index: number) {
  const id = s.shop[index],
    card = flock[id];
  if (!card || s.offers.length) return null;
  const next = { ...s, slots: [...s.slots], shop: [...s.shop], gold: Math.max(card.cost, s.gold) };
  const at = buy(next, index);
  return {
    at,
    rank: at >= 0 ? next.slots[at]!.rank : 1,
    before: synergy(s)[card.habitat],
    after: synergy(next)[card.habitat],
    missing: Math.max(0, card.cost - s.gold),
    left: s.gold - card.cost,
    core: at >= 0 && next.core === at,
  };
}
