import { describe, expect, it } from 'vitest';
import {
  COLS,
  FIELD,
  BENCH,
  SLOT_COUNT,
  ARENA_ROWS,
  layerAt,
  cellOf,
  pileAt,
  deployedIds,
  movePile,
  readFormation,
  arrange,
  canStack,
  stackBird,
  splitBird,
  setRole,
  copyTeam,
  shapes,
} from '../src/games/rookery/board';
import {
  type Rookery,
  appoint,
  buy,
  capacity,
  decodeRookery,
  deployed,
  offerPreview,
  sell,
  startRookery,
  swap,
  synergy,
  validRookery,
} from '../src/games/rookery/game';
import { combatLabels } from '../src/games/rookery/combatLabels';
import { captain, makeArena, stepArena, relayState, type Flash } from '../src/games/rookery/battle';

function team(n = 7) {
  const s = startRookery(1, 33);
  s.level = Math.max(n, 3);
  for (let i = 0; i < n; i++) s.slots[i] = { bird: [0, 2, 1, 7, 16, 5, 3, 23][i], rank: 1 };
  appoint(s, 0);
  return s;
}
const roster = (s: Rookery) => s.slots.flatMap((t) => (t ? [t.bird + ':' + t.rank] : [])).sort();

describe('百鸟布阵 · 组阵和同格叠层', () => {
  it('旧版 6×2 保留前后相对位置、候补、商店和阵营锁，新版写入后不重复迁移', () => {
    const old = startRookery(1, 12);
    old.slots = Array(18).fill(null);
    delete old.flight;
    delete old.stackCore;
    delete old.core;
    delete old.autoCore;
    old.slots[2] = { bird: 3, rank: 2 };
    old.slots[8] = { bird: 2, rank: 1 };
    old.slots[9] = { bird: 2, rank: 1 };
    old.slots[17] = { bird: 21, rank: 1 };
    old.gold = 5;
    old.focus = 4;
    old.lock = true;
    const raw = JSON.stringify(old);
    const s = decodeRookery(old)!;
    expect(COLS).toBe(7);
    expect(FIELD).toBe(21);
    expect(s.slots).toHaveLength(SLOT_COUNT);
    expect(s.slots[2]).toEqual(old.slots[2]);
    expect(s.slots[16]).toEqual(old.slots[8]);
    expect(s.slots[17]).toEqual(old.slots[9]);
    expect(s.slots[FIELD + BENCH - 1]).toEqual(old.slots[17]);
    expect(s).toMatchObject({ focus: 4, gold: 5, lock: true, shop: old.shop, core: 2, autoCore: true });
    expect(decodeRookery(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(JSON.stringify(old)).toEqual(raw);
    expect(decodeRookery({ ...old, core: 14 })).toBeNull();
  });
  it.each(shapes)('一键布置 %s 并验证加强阵与领飞效果，保留角色和每只棋子', (kind) => {
    const s = team();
    const before = roster(s);
    expect(arrange(s, kind, 2)).toBe(true);
    const p = readFormation(s);
    expect(p.kind).toBe(kind);
    expect(p.cells).toHaveLength(kind === 'file' ? 3 : 5);
    expect(s.slots[p.leader]?.bird).toBe(1);
    expect(s.slots[s.core!]?.bird).toBe(0);
    expect(p.tier).toBe(2);
    expect(roster(s)).toEqual(before);
    const baseline = copyTeam(s);
    setRole(baseline, 'flight', deployedIds(s).find((i) => !p.members.includes(i))!);
    const g = makeArena(s);
    const leader = g.units.find((t) => t.key === p.leader)!;
    const plain = makeArena(baseline).units.find((t) => t.key === p.leader)!;
    if (kind === 'file') expect(leader.ward).toBeGreaterThan(plain.ward);
    if (kind === 'line') expect(leader.delay).toBeLessThan(plain.delay);
    if (kind === 'vee') expect(leader.power).toBeGreaterThan(plain.power);
    for (let k = 0; k < 360 && !g.flight.casts; k++) stepArena(g, 1 / 60);
    expect(g.flight.casts).toBeGreaterThan(0);
    expect(g.flight.flash).toBeGreaterThan(0);
  });
  it('同格留守能齐射但补不了阵翼，冰封和失联状态与战斗一致', () => {
    const s = team(4);
    stackBird(s, 3, 0);
    arrange(s, 'vee', 0);
    const a = makeArena(s);
    const wings = a.units.filter((t) => t.bird >= 0 && cellOf(t.key) !== cellOf(a.layout.leader));
    expect(wings).toHaveLength(2);
    expect(relayState(a, 'flight').status).toBe('');
    for (const t of wings) t.stun = 1;
    expect(relayState(a, 'flight').status).toBe('冰封');
    for (const t of wings) t.hp = 0;
    expect(relayState(a, 'flight').status).toBe('失联');
    expect(relayState(a, 'stack').status).toBe('');
    const follower = a.units.find((t) => a.layout.group.includes(t.key) && t.key !== a.layout.stackLead)!;
    follower.stun = 0.5;
    expect(relayState(a, 'stack').status).toBe('冰封');
    follower.hp = 0;
    expect(relayState(a, 'stack').status).toBe('失联');
  });
  it('同一目标的齐射合并伤害，得分优先，格挡不会重叠，弹道保留', () => {
    const hit: Flash = {
      id: 1,
      kind: 'arrow',
      source: 0,
      target: 3,
      camp: 1,
      x: 1,
      y: 1,
      tx: 2,
      ty: 2,
      tag: '−16',
      color: 'red',
      ttl: 0.6,
      duration: 0.62,
      big: false,
      bonus: false,
    };
    const hits = [
      hit,
      { ...hit, id: 2, tag: '−20' },
      { ...hit, id: 3, tag: '格挡', target: 5 },
      { ...hit, id: 4, tag: '格挡', target: 5 },
      { ...hit, id: 5, bonus: true, tag: '+35', target: 6 },
    ];
    const result = combatLabels(hits);
    expect(result.map((f) => f.tag)).toEqual(['+35', '格挡', '−36']);
    expect(new Set(result.map((f) => [f.tx, f.ty].join())).size).toBe(3);
    expect(hits.map((f) => f.tag)).toEqual(['−16', '−20', '格挡', '格挡', '+35']);
  });
  it('不能左右绕边、同格虚算阵型，候补不参与', () => {
    const s = team(3);
    expect(movePile(s, 1, 6)).toBe(true);
    expect(movePile(s, 2, 8)).toBe(true);
    setRole(s, 'flight', 0);
    expect(readFormation(s).tier).toBe(0);
    expect(stackBird(s, 8, 0)).toBeGreaterThan(0);
    expect(stackBird(s, 6, 0)).toBeGreaterThan(0);
    expect(readFormation(s).tier).toBe(0);
    expect(arrange(s, 'vee')).toBe(false);
    expect(arrange(s, 'file')).toBe(false);
    expect(setRole(s, 'stackCore', FIELD)).toBe(false);
    expect(canStack(s, FIELD, 0)).toBe(false);
    expect(deployed(s)).toHaveLength(capacity(s));
    const extra = { bird: 22, rank: 1 };
    s.slots[FIELD] = extra;
    expect(swap(s, FIELD, 2)).toBe(false);
    expect(s.slots[FIELD]).toBe(extra);
  });
  it('核心各司其职，所有叠放鸟参战。换位、拆开和卖掉底层时身份跟随棋子', () => {
    const s = team();
    const before = roster(s),
      count = synergy(s);
    setRole(s, 'flight', 1);
    setRole(s, 'stackCore', 5);
    const chief = s.slots[5]!;
    stackBird(s, 5, 1);
    stackBird(s, 6, 1);
    expect(stackBird(s, 0, 1)).toBe(-1);
    expect(pileAt(s, 1)).toHaveLength(3);
    expect(s.slots[s.stackCore!]).toBe(chief);
    expect(arrange(s, 'vee', 1)).toBe(true);
    expect(roster(s)).toEqual(before);
    expect(synergy(s)).toEqual(count);
    const p = readFormation(s);
    expect(p.kind).toBe('vee');
    expect(p.group).toHaveLength(3);
    expect(p.members).toHaveLength(7);
    expect([s.core, s.stackCore, s.flight].every((k, i, list) => list.indexOf(k) === i)).toBe(true);
    expect(validRookery(s)).toBe(true);
    const first = cellOf(s.stackCore!);
    expect(movePile(s, first, 18)).toBe(true);
    expect(s.slots[s.stackCore!]).toBe(chief);
    expect(pileAt(s, 18)).toHaveLength(3);
    expect(sell(s, 18)).toBe(true);
    expect(pileAt(s, 18)).toHaveLength(2);
    expect(s.stackCore).toBe(18);
    expect(s.slots[s.stackCore!]).toBe(chief);
    const to = splitBird(s, s.stackCore!);
    expect(s.slots[to]).toBe(chief);
    expect(s.stackCore).toBe(to);
    expect(readFormation(s).group).toHaveLength(0);
    expect(validRookery(s)).toBe(true);
  });
  it('场上叠层与候补参与合成，一次预览无副作用，继承多种核心职责', () => {
    const s = team(3);
    stackBird(s, 2, 1);
    const top = layerAt(1, 1);
    s.slots[FIELD] = { ...s.slots[top]! };
    appoint(s, top);
    setRole(s, 'stackCore', top);
    setRole(s, 'flight', top);
    s.shop[0] = s.slots[top]!.bird;
    const old = structuredClone(s);
    expect(offerPreview(s, 0)).toMatchObject({ rank: 2, core: true, at: top });
    expect(s).toEqual(old);
    expect(buy(s, 0)).toBe(top);
    expect(s.slots[top]!.rank).toBe(2);
    expect([s.flight, s.stackCore, s.core]).toEqual([top, top, top]);
    expect(validRookery(s)).toBe(true);
    expect(makeArena(s).units.find((t) => t.key === top)?.rank).toBe(2);
    expect(swap(s, top, FIELD)).toBe(true);
    expect(s.stackCore).toBe(-1);
    expect(s.core).not.toBe(top);
    expect(validRookery(s)).toBe(true);
  });
  it('双核心在同一战斗触发，额外飞羽不会递归刷层，生命、伤害与坐标合法', () => {
    const s = team();
    s.round = 12;
    s.victories = 10;
    s.relics = [1, 6, 8];
    stackBird(s, 6, 2);
    stackBird(s, 5, 2);
    setRole(s, 'stackCore', layerAt(2, 1));
    arrange(s, 'vee', 2);
    const g = makeArena(s);
    expect(new Set(g.units.map((t) => t.key)).size).toBe(g.units.length);
    expect(g.units.filter((t) => t.bird >= 0)).toHaveLength(7);
    expect(captain(g)?.bird).toBe(0);
    for (let i = 0; i < 2500 && !g.finished; i++) stepArena(g, 1 / 60);
    expect(g.finished).toBeTruthy();
    expect(g.stack.casts).toBeGreaterThan(0);
    expect(g.flight.casts).toBeGreaterThan(0);
    expect(g.stack.casts * 3).toBeLessThanOrEqual(
      g.units.filter((t) => g.layout.group.includes(t.key)).reduce((n, t) => n + t.strikes, 0),
    );
    expect(
      g.units.every(
        (t) => t.hp >= 0 && t.hp <= t.max && t.x >= 0 && t.x < COLS && t.y >= 0 && t.y < ARENA_ROWS,
      ),
    ).toBe(true);
  });
  it('无底层的悬空棋子、越层棋子、错误核心和超员存档被拒绝', () => {
    const s = team(3);
    expect(validRookery({ ...s, stackCore: FIELD + 1 })).toBe(false);
    expect(validRookery({ ...s, flight: FIELD - 1 })).toBe(false);
    expect(validRookery({ ...s, slots: [...s.slots, null] })).toBe(false);
    s.slots[layerAt(0, 2)] = s.slots[1];
    s.slots[1] = null;
    expect(validRookery(s)).toBe(false);
    s.slots[layerAt(0, 1)] = { bird: 11, rank: 1 };
    expect(validRookery(s)).toBe(false);
  });
});
