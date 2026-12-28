import { afterEach, describe, it, expect, vi } from 'vitest';
import {
  advance,
  expedition,
  saveRun,
  readRun,
  forecast,
  playable,
  cost,
  type Run,
} from '../src/games/ranger/engine';
import { empowered, cardInfo, plain, speciesOf, upgradeChanges } from '../src/games/ranger/cards';
import { network, stories, eventOptions, resolveStory, readBook } from '../src/games/ranger/trail';
import { techniques } from '../src/games/ranger/techniques';
import { relicCardPreview } from '../src/games/ranger/Relics';
function storage() {
  const items = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => items.get(k),
    setItem: (k: string, v: string) => items.set(k, v),
    removeItem: (k: string) => items.delete(k),
  });
}
afterEach(() => vi.unstubAllGlobals());
function path(d: Run['difficulty'] = 'medium') {
  const r = expedition(0, d, 3246);
  r.route!.event = -1;
  return advance(r, { type: 'skip' });
}
function fight(id: number, hand: number[], d: Run['difficulty'] = 'medium') {
  const r = path(d);
  const t = r.route!;
  if ([4, 7, 8].includes(id)) {
    t.step = [4, 7, 8].indexOf(id) * 5 + 4;
    t.track = Array(t.step).fill(0);
    r.choices = [{ id, elite: false }];
  } else r.choices[0].id = id;
  const s = advance(r, { type: 'enter', i: 0 });
  const b = s.battle!;
  b.hp = b.max = 100;
  b.intent = 0;
  b.energy = 9;
  b.shield = 0;
  b.hand = hand.map(plain);
  b.deck = Array.from({ length: 8 }, () => plain(3));
  b.attack = 0;
  return s;
}
const play = (r: Run, i = 0, target?: number) => advance(r, { type: 'play', i, target });
const end = (r: Run) => advance(r, { type: 'end' });
describe('羽林远征 · 分支与存档', () => {
  it('counts actual low-health triggers even after two healthy plays, then resets', () => {
    let s = fight(0, [12, 12, 12, 12, 12]);
    s.hero = 25;
    s.gear = [];
    s.hp = s.max;
    s = play(play(s));
    expect(s.battle!.x!.captainTriggers).toBe(0);
    s.hp = 10;
    s = play(play(play(s)));
    expect(s.battle!.x!.captainTriggers).toBe(2);
    expect(s.hp).toBe(16);
    expect(end(s).battle!.x!.captainTriggers).toBe(0);
  });

  it('keeps new effects upgradeable and separates status and guest cards', () => {
    expect(techniques.length).toBe(25);
    for (let n = 150; n < 168; n++) {
      expect(speciesOf(n)).toBeLessThan(72);
      expect(upgradeChanges(n).length).toBeGreaterThan(0);
      expect(cardInfo(plain(n)).cost).toBeGreaterThanOrEqual(0);
    }
  });
  it('keeps the map connected with two camps and rejects inaccessible paths', () => {
    expect(network[3]).toEqual(['camp', 'camp']);
    const r = path();
    expect(r.shop).toHaveLength(0);
    const e = advance(r, { type: 'enter', i: 1 });
    expect(e.route!.event).toBeGreaterThanOrEqual(0);
    expect(advance(e, { type: 'enter', i: 0 })).toBe(e);
    expect(advance(r, { type: 'enter', i: 3 })).toBe(r);
    const g = path();
    g.route!.step = 1;
    g.route!.track = [0];
    expect(advance(g, { type: 'enter', i: 2 })).toBe(g);
  });
  it.each(['easy', 'medium', 'hard'] as const)('starts %s with the right funds and shop', (d) => {
    const r = path(d);
    expect(r.gold).toBe({ easy: 60, medium: 45, hard: 30 }[d] + 25);
    expect(!!r.shop.length).toBe(d === 'easy');
  });
  it('persists the market, refreshes only once and increases master release cost', () => {
    storage();
    const r = path('hard');
    r.gold = 200;
    r.route!.track = [0, 0];
    r.route!.step = 2;
    r.choices.push(r.choices[0]);
    const a = advance(r, { type: 'enter', i: 1 });
    expect(a.route!.market).toBe(true);
    const b = advance(a, { type: 'buy', slot: 6, target: 2 }),
      c = advance(b, { type: 'refresh' });
    expect(c.gold).toBe(155);
    expect(c.shop[6].price).toBe(45);
    expect(advance(c, { type: 'refresh' })).toBe(c);
    saveRun(c);
    expect(readRun()).toEqual(c);
    expect(advance(c, { type: 'leave' }).route!.step).toBe(3);
  });
  it('all 18 regular events have an affordable legal choice at one life, no gold', () => {
    for (let n = 0; n < 18; n++) {
      const r = path();
      r.hp = 1;
      r.gold = 0;
      r.route!.event = n;
      expect(
        stories[n].slice(2).some((_, i) => {
          const opts = eventOptions(r, i);
          return (
            !opts.disabled &&
            resolveStory(
              structuredClone(r),
              i,
              opts.list.slice(0, opts.k === 120 ? 2 : 1).map((o) => o.j),
            )
          );
        }),
        stories[n][0],
      ).toBe(true);
    }
  });
  it('archives discoveries only when committed, never while previewing', () => {
    storage();
    const r = path();
    r.route!.bush = 2;
    const next = advance(r, { type: 'bush' });
    expect(readBook()).toEqual([]);
    expect(r.route!.bush).toBe(2);
    saveRun(next);
    expect(readBook()).toContain(8);
    expect(next.gold).toBe(r.gold + 15);
  });
  it('restores exhausted cards exactly once and rejects damaged piles', () => {
    storage();
    const r = fight(1, [153, 154, 3, 4, 5]);
    r.battle!.deck = [];
    r.pack = r.battle!.hand.slice();
    const s = play(play(r), 0, 1);
    expect(s.battle!.x!.nest.map((c) => c.bird)).toEqual([153, 3]);
    saveRun(s);
    expect(readRun()).toEqual(s);
    const a = end(s);
    saveRun(a);
    expect(readRun()).toEqual(a);
    expect(a.battle!.hand.every((c) => ![153, 3].includes(c.bird))).toBe(true);
    a.battle!.x!.nest.pop();
    saveRun(a);
    expect(readRun()).toBeNull();
  });
});
describe('羽林远征 · 头目与鸟牌', () => {
  it('counts six plays, not individual hits, and summons a cage at half life', () => {
    const r = fight(4, [4, 4, 4, 4, 4, 4]);
    let next = r;
    for (let i = 0; i < 6; i++) next = play(next);
    expect(next.battle!.shield).toBe(10);
    expect(next.battle!.attack).toBe(2);
    expect(next.battle!.x!.durability).toBe(20);
    expect(r.battle!.x!.hits).toEqual([]);
    expect(next.battle!.x!.hits).toEqual([3, 3, 3]);
  });
  it('interrupts charge at 26, otherwise the next round deals 36', () => {
    const r = end(fight(7, [3]));
    expect(forecast(r).title).toBe('闪光蓄力');
    expect(forecast(end(r)).total).toBe(36);
    r.battle!.hand = [3, 3, 9].map(plain);
    r.battle!.energy = 3;
    const a = play(play(r));
    expect(a.battle!.x!.progress).toBe(20);
    const s = play(a);
    expect(forecast(end(s)).title).toBe('眩晕');
  });
  it('adds three nets once and changes the final attack pattern', () => {
    const r = fight(8, [3, 165, 165]);
    r.battle!.hp = 70;
    const s = play(r);
    expect(s.battle!.x!.phase).toBe(2);
    expect(forecast(s).count).toBe(3);
    expect(s.battle!.deck.filter((c) => c.bird === 168)).toHaveLength(3);
    const a = play(play(s));
    expect(a.battle!.x!.phase).toBe(3);
    expect(a.battle!.attack).toBe(4);
  });
  it('keeps beginner bosses free of counter mechanics', () => {
    expect(forecast(end(fight(7, [3], 'easy'))).title).not.toBe('闪光蓄力');
    expect(play(fight(6, [4], 'easy')).hp).toBe(66);
  });
  it('saves the bird, grants a temporary aid and switches back to the main target', () => {
    const r = fight(0, [3, 3]);
    const a = play(play(advance(r, { type: 'aim' })));
    expect(a.battle!.x!.aim).toBe(false);
    expect(a.battle!.hp).toBe(100);
    expect(a.battle!.weak).toBe(1);
    expect(a.battle!.hand[0].temporary).toBe(true);
    expect(a.gold).toBe(r.gold + 20);
    expect(a.pack).toEqual(r.pack);
  });
  it('separates single-hit caps, reflected hits and piercing attacks', () => {
    expect(play(fight(3, [11])).battle!.hp).toBe(88);
    expect(play(fight(3, [165])).battle!.hp).toBe(78);
    const r = fight(6, [4, 7]);
    const a = play(r);
    expect(a.hp).toBe(r.hp - 6);
    expect(play(a).hp).toBe(a.hp);
  });
  it('applies stances only after the entry card and refunds on exit', () => {
    const r = fight(0, [150, 3, 151, 152]);
    const a = play(r);
    expect(a.battle!.hp).toBe(90);
    expect(forecast(a).total).toBe(14);
    const b = play(play(a));
    expect(b.battle!.hp).toBe(75);
    expect(b.battle!.x!.stance).toBe(2);
    const c = play(b);
    expect(c.battle!.energy).toBe(b.battle!.energy + 1);
    expect(c.battle!.hp).toBe(66);
  });
  it('burns statuses, clears poison, and rewards night heron this round', () => {
    const r = fight(1, [156, 168, 169, 158]);
    expect(forecast(r).poison).toBe(3);
    const a = play(r);
    expect(a.battle!.x!.nest).toHaveLength(2);
    expect(forecast(a).poison).toBe(0);
    expect(play(a).battle!.weak).toBe(1);
    expect(play(a).battle!.energy).toBe(a.battle!.energy);
  });
  it('keeps targeted actions atomic and never silently discards another card', () => {
    const r = fight(1, [161, 3, 4]);
    expect(play(r)).toBe(r);
    expect(play(r, 0, 0)).toBe(r);
    expect(play(r, 0, 2).battle!.discard[0].bird).toBe(4);
    expect(play(r, 0, 2).battle!.power).toBe(2);
  });
  it('retains charged cards, pays next-turn debt and enforces silence', () => {
    const r = fight(0, [166, 167, 3, 162, 163]);
    const a = play(play(r));
    expect(playable(a, a.battle!.hand[0])).toBe(false);
    const b = end(a);
    expect(b.battle!.energy).toBe(2);
    expect(b.battle!.hand[0].held).toBe(1);
    expect(b.battle!.shield).toBe(9); // snare 3 + cage 6
    expect(play(b).battle!.x!.hits).toEqual([22 - 9]);
  });
  it('charges noise only once and probes on status draws', () => {
    const r = fight(0, [157, 8, 3]);
    r.battle!.deck.push(plain(169));
    r.battle!.x!.noise = true;
    expect(cost(r, r.battle!.hand[0])).toBe(1);
    const s = play(play(r));
    expect(cost(s, s.battle!.hand[0])).toBe(1);
    expect(s.battle!.block).toBe(4);
  });
  it('previews recruited and empowered card info for relics', () => {
    const r = expedition(0, 'medium', 3246);
    expect(relicCardPreview(r, 'lens')).toBeNull();
    const own = relicCardPreview(r, 'moon');
    expect(own).not.toBeNull();
    expect(own!.recruits).toBe(false);
    expect(own!.ownedCount).toBeGreaterThan(0);
    expect(own!.cost).toBeGreaterThanOrEqual(0);
    const upgraded = { bird: own!.bird, plus: true };
    r.pack = [upgraded];
    const actual = empowered(upgraded, [...r.gear, 'moon']);
    expect(relicCardPreview(r, 'moon')).toMatchObject({ name: actual.name, desc: actual.desc, cost: actual.cost });
    r.pack.push(plain(own!.bird));
    expect(relicCardPreview(r, 'moon')!.desc).toContain(own!.desc);
    const recruit = relicCardPreview(r, 'tail');
    expect(recruit).not.toBeNull();
    expect(recruit!.recruits).toBe(true);
    expect(recruit!.ownedCount).toBe(0);
    expect(recruit!.kindLabel).toBe('攻击');
    expect(recruit!.desc.length).toBeGreaterThan(0);
  });
});
