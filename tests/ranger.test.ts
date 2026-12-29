import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bondedBird,
  bondIds,
  cardInfo,
  cardNames,
  speciesOf,
  empowered,
  heroes,
  keepsakes,
  plain,
  rivals,
  startingRelic,
  upgradeChanges,
  type Keepsake,
} from '../src/games/ranger/cards';
import {
  advance,
  cost,
  effective,
  intent,
  forecast,
  readRun,
  rivalHealth,
  saveRun,
  newJourney,
  deckStyle,
  depart,
  startRun,
  type Action,
  type Run,
} from '../src/games/ranger/engine';
import { speciesNames } from '../src/games/birds/species';

function fight(hero = 2) {
  return advance(startRun(hero, 'medium', 3246), { type: 'enter', i: 0 });
}
function hand(run: Run, ...birds: number[]) {
  run.battle!.hand = birds.map(plain);
  return run;
}
const play = (run: Run, i = 0) => advance(run, { type: 'play', i });
const end = (run: Run) => advance(run, { type: 'end' });
function storage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    setItem: (k: string, v: string) => store.set(k, v),
    getItem: (k: string) => store.get(k) ?? null,
    removeItem: (k: string) => store.delete(k),
  });
  return store;
}

// A deterministic player that checks the opponent's intent and chooses
// from the actual hand, paths, camp actions, gear and card rewards.
function choose(r: Run): Action {
  if (r.stage === 'grove') return { type: 'tune', i: r.hero % 3 };
  if (r.stage === 'path') return { type: 'enter', i: 0 };
  if (r.stage === 'reward') {
    const i = [4, 8, 11, 18, 13, 1, 23, 16, 3, 20, 21, 7, 0]
      .map((id) => r.rewards.findIndex((c) => c.bird === id))
      .find((i) => i >= 0);
    return { type: 'take', i: i ?? -1 };
  }
  if (r.stage === 'gear') {
    const order: Keepsake[] = ['pin', 'compass', 'glove', 'whistle', 'satchel', 'vest'];
    return { type: 'equip', i: order.map((k) => r.trinkets.indexOf(k)).find((i) => i >= 0) ?? 0 };
  }
  if (r.stage === 'camp') {
    const i = r.pack.findIndex((c) => !c.plus && [3, 4, 13, 11, 18, 1, 7].includes(c.bird));
    return r.hp > r.max * 0.7 && i >= 0 ? { type: 'train', i } : { type: 'rest' };
  }
  const b = r.battle!,
    opponent = intent(r);
  const need = opponent.hit * opponent.count - b.block;
  const values = b.hand.map((card) => {
    const c = cost(r, card),
      e = effective(r, card);
    if (c > b.energy) return -1;
    const hit = e.hit ? (e.hit + b.power + b.strength + (b.marks ? 3 : 0)) * (e.times ?? 1) : 0;
    const shield = Math.min(Math.max(need, 0), e.guard ?? 0) + (e.weaken && !b.weak ? 3 : 0);
    const boost =
      (e.power ? 90 : 0) + (e.focus ? 92 : 0) + (e.vigor ? 23 : 0) + (e.repeat && b.energy > 1 ? 20 : 0);
    return (
      ((hit >= b.hp + b.shield ? 700 : 0) +
        hit +
        shield * 1.86 +
        (e.thorns && need > 0 ? e.thorns : 0) +
        (e.draw ?? 0) * 1.16 +
        (e.heal ?? 0) * 1.38 +
        (e.mark ?? 0) * 1.83 +
        boost) /
      (c || 0.18)
    );
  });
  const best = Math.max(...values);
  return best >= 0 ? { type: 'play', i: values.indexOf(best) } : { type: 'end' };
}

describe('羽林远征', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('applies leader abilities and upgrades all skill cards', () => {
    for (let i = 72; i < 150; i++) expect(upgradeChanges(i).length).toBeGreaterThan(0);
    const guard = play(play(hand(fight(0), 72, 72)));
    expect(guard.battle!.thorns).toBe(24);
    const song = play(play(play(hand(fight(1), 12, 12, 12))));
    expect(song.battle!.energy).toBe(4);
    const mimic = play(play(hand(fight(2), 3, 2)));
    expect(mimic.battle!.energy).toBe(2);
    expect(mimic.battle!.hand).toHaveLength(1);
    expect(mimic.battle!.max - mimic.battle!.hp).toBe(34); // 3 × 10 plus the echo relic mark on the second copy
  });
  it('pairs 36 unique captains with their own starting card and relic', () => {
    expect(heroes).toHaveLength(36);
    expect(new Set(heroes.map((h) => h.passive)).size).toBe(36);
    for (const [id, h] of heroes.entries()) {
      expect(h.name).toBe(speciesNames[id]);
      expect(h.deck).toHaveLength(10);
      expect(h.deck).toContain(id);
      expect(bondedBird(startingRelic(id))).toBe(id);
    }
  });
  it('distinguishes opening dives, accelerating hits, weakness and shield breaking', () => {
    const dive = hand(fight(3), 3, 3);
    dive.battle!.shield = 9;
    expect(play(dive).battle).toMatchObject({ shield: 0, hp: 36 });
    expect(play(play(dive)).battle!.hp).toBe(22);
    expect(play(hand(fight(4), 4)).battle!.hp).toBe(51 - 3 - 5 - 7 - 9);
    const owl = play(hand(fight(5), 5, 4));
    expect(play(owl).battle!.hp).toBe(51 - 21 - 8);
    const hoopoe = hand(fight(7), 7);
    hoopoe.battle!.shield = 8;
    expect(play(hoopoe).battle).toMatchObject({ shield: 0, hp: 51 - 14 - 4 - 8 });
  });
  it('turns healing into guard, preserves shield bash armor and triggers the kite mid-attack', () => {
    expect(play(hand(fight(6), 6)).battle!.block).toBe(19);
    const bash = play(hand(fight(10), 6, 3));
    expect(play(bash).battle).toMatchObject({ block: 13, hp: 28 });
    const kite = hand(fight(11), 4);
    kite.battle!.hp = 27;
    expect(play(kite).battle!.hp).toBe(27 - 3 - 10 - 10);
  });
  it('doubles only once per turn and counts actual draws, including the hand limit', () => {
    const magpie = play(hand(fight(8), 12, 14, 3));
    expect(magpie.battle!.double).toBe(true);
    expect(play(magpie).battle).toMatchObject({ hp: 41, double: false });
    const swallow = hand(fight(9), 24, 3, 3, 3, 3, 3, 3);
    expect(play(swallow).battle!.hp).toBe(47);
    swallow.battle!.deck = [];
    expect(play(swallow).battle!.hp).toBe(51);
  });
  it('keeps 150 base and enhanced costs through recruitment, spending and refunds', () => {
    expect(cardNames).toHaveLength(150);
    expect(new Set(cardNames).size).toBe(150);
    const r = fight(5);
    r.gear = [];
    for (let id = 0; id < 150; id++)
      for (const plus of [false, true]) {
        const card = { bird: id, plus },
          info = cardInfo(card);
        expect(info.name.startsWith(speciesNames[speciesOf(id)])).toBe(true);
        const taken = advance({ ...r, stage: 'reward', rewards: [card] }, { type: 'take', i: 0 }).pack.at(
          -1,
        )!;
        expect(taken).toEqual(card);
        expect(cost(r, taken)).toBe(info.cost);
        r.battle!.hand = [taken];
        r.battle!.energy = info.cost;
        expect(play(r).battle!.energy).toBe(effective(r, taken).focus ?? 0);
        if (info.cost) {
          r.battle!.energy--;
          expect(play(r)).toBe(r);
        }
      }
  });
  it('offers fresh opening relics and saves the identical options before equipping', () => {
    storage();
    // Same seed makes sure the previous-offer exclusion actually does the work.
    const a = newJourney(0, 'easy', 1),
      b = newJourney(0, 'easy', 1);
    expect(a.stage).toBe('opening');
    expect(new Set([...a.trinkets, ...b.trinkets])).toHaveLength(6);
    saveRun(a);
    expect(readRun()).toEqual(a);
    for (let i = 0; i < 3; i++) {
      const route = advance(a, { type: 'equip', i });
      expect(route.stage).toBe('path');
      expect(route.gear).toHaveLength(2);
      expect(route.pack.some((c) => c.bird === bondedBird(a.trinkets[i]))).toBe(true);
    }
    expect(depart(1, 'hard', 78)).toEqual(depart(1, 'hard', 78));
  });
  it('saves the rare heron opening and requires resolving its gift instead of ordinary gear', () => {
    storage();
    const rare = newJourney(0, 'easy', 35);
    expect(rare.route?.event).toBe(24);
    expect(saveRun(rare)).toBe(true);
    const loaded = readRun()!;
    expect(loaded).toEqual(rare);
    expect(advance(loaded, { type: 'equip', i: 0 })).toBe(loaded);
    const next = advance(loaded, { type: 'story', i: 1 });
    expect(next.stage).toBe('path');
    expect(next.route?.event).toBe(-1);
    expect(next.gold).toBe(loaded.gold + 50);
    expect(next.trinkets).toEqual([]);
  });
  it('rewards both thick flock and thin deck specializations', () => {
    const large = startRun(14, 'easy', 1),
      thin = startRun(25, 'easy', 1);
    large.pack.push(...large.pack.slice(0, 8));
    thin.pack = thin.pack.slice(0, 5);
    expect(deckStyle(large)).toMatchObject({ draw: 1, focus: 1, strength: 4 });
    expect(deckStyle(thin)).toMatchObject({ strength: 6, guard: 3 });
    expect(advance(large, { type: 'enter', i: 0 }).battle!.hand).toHaveLength(6);
    expect(advance(thin, { type: 'enter', i: 0 }).battle).toMatchObject({ strength: 6, block: 3 });
  });
  it('can skip every optional gift without adding a card, and shop only between fights', () => {
    storage();
    let r = depart(0, 'medium', 361);
    const pack = r.pack;
    r = advance(r, { type: 'skip' });
    expect(r.gold).toBe(85);
    expect(advance(r, { type: 'skip' })).toBe(r);
    expect(r.pack).toEqual(pack);
    for (const slot of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const before = { ...r, hp: 20 };
      const item = r.shop[slot];
      const next = advance(before, { type: 'buy', slot, target: 0 });
      expect(next.gold).toBe(85 - item.price);
      expect(next.shop[slot].sold).toBe(true);
      expect(item.sold).toBe(false);
      expect(advance(next, { type: 'buy', slot, target: 0 })).toBe(next);
      const poor = { ...before, gold: item.price - 1 };
      expect(advance(poor, { type: 'buy', slot, target: 0 })).toBe(poor);
      if (item.type === 'card') expect(next.pack.at(-1)).toEqual(item.card);
      if (item.type === 'relic') expect(next.gear.at(-1)).toBe(item.id);
      if (item.type === 'heal') expect(next.hp).toBe(32);
      if (item.type === 'train') expect(next.pack[0].plus).toBe(true);
      if (item.type === 'remove') expect(next.pack).toEqual(pack.slice(1));
      saveRun(next);
      expect(readRun()).toEqual(next);
    }
    const battle = advance(r, { type: 'enter', i: 0 });
    expect(advance(battle, { type: 'buy', slot: 1 })).toBe(battle);
    battle.battle!.hp = 1;
    const reward = play(hand(battle, 3));
    expect(reward.gold).toBe(115);
    const gear = advance(reward, { type: 'take', i: -1 });
    const grove = advance(gear, { type: 'skip' });
    expect(grove.gold).toBe(140);
    const next = advance(grove, { type: 'skip' });
    expect(next.gold).toBe(165);
    expect(next.pack).toEqual(pack);
    expect(next.stage).toBe('path');
  });
  it('restores saves made before the shop and grove expansion', () => {
    const store = storage();
    const old = startRun(0, 'easy', 9);
    store.set(
      'qingyi.ranger.v1',
      JSON.stringify({ ...old, gold: undefined, shop: undefined, grove: undefined, chorus: [0, 0, 0] }),
    );
    expect(readRun()).toEqual(old);
  });
  it('has 72 bird cards with distinct upgraded effects or reduced cost', () => {
    expect(speciesNames).toHaveLength(72);
    for (const plus of [false, true]) {
      const effects = speciesNames.map((_, bird) => {
        const { cost, desc } = cardInfo({ bird, plus });
        return cost + ' ' + desc;
      });
      expect(new Set(effects).size).toBe(72);
    }
    speciesNames.forEach((name, bird) => {
      const normal = cardInfo(plain(bird)),
        up = cardInfo({ bird, plus: true });
      expect(normal.name).toBe(name);
      expect(normal.desc.length).toBeGreaterThan(0);
      expect(up.cost < normal.cost || JSON.stringify(normal.effect) !== JSON.stringify(up.effect)).toBe(true);
    });
  });
  it('lets the night heron guard and weaken with its counter bonus once per round', () => {
    const r = hand(fight(0), 0, 0);
    r.hp -= 6;
    const one = play(r),
      two = play(one);
    expect(r.battle!.block).toBe(0);
    expect(one.battle).toMatchObject({ block: 7, thorns: 8, weak: 1, energy: 2 });
    expect(two.battle).toMatchObject({ block: 14, thorns: 8, weak: 2, energy: 1 });
    expect(two.hp).toBe(r.hp);
    const next = end(two);
    expect(next.battle!.weak).toBe(intent(two).hit ? 1 : 2);
    expect(next.battle!.block).toBe(0);
  });
  it('spends a single bulbul mark without a blanket damage boost and repeats the last non-myna card without recursion', () => {
    const r = hand(fight(6), 1, 4, 2, 2);
    r.gear = ['echo'];
    const song = play(r),
      hit = play(song);
    expect(song.battle!.energy).toBe(2);
    expect(song.battle!.power).toBe(0);
    expect(song.battle!.hand).toHaveLength(4);
    expect(hit.battle!.hp).toBe(r.battle!.hp - 13);
    expect(cost(hit, plain(2))).toBe(1);
    const echo = play(hit);
    expect(echo.battle!.energy).toBe(0);
    expect(echo.battle!.hp).toBe(hit.battle!.hp - 9);
    expect(cost(echo, plain(2))).toBe(1);
    expect(effective(echo, plain(2))).toEqual({ ...cardInfo(plain(4)).effect, mark: 2 });
    expect(echo.battle!.marks).toBe(2);
    expect(echo.signals).toEqual([{ id: 'echo', text: '标记 +2' }]);
    expect(echo.battle!.prior?.bird).toBe(4);
  });
  it('opens with a myna for the myna captain, falls back to defense and excludes played cards from the draw pile', () => {
    const r = fight();
    expect(r.battle!.hand[0].bird).toBe(2);
    const echo = play(r);
    expect(echo.battle).toMatchObject({ block: 5, energy: 2, prior: null });
    expect(echo.battle!.hand).toHaveLength(5);
    const s = hand(fight(), 1);
    s.battle!.deck = [];
    s.battle!.discard = [];
    const used = play(s);
    expect(used.battle!.hand).toHaveLength(0);
    expect(used.battle!.used).toEqual([plain(1)]);
    expect(end(used).battle!.hand).toEqual([plain(1)]);
  });
  it('repeats only the next card and rejects unaffordable or invalid inputs without mutation', () => {
    const r = hand(fight(), 17, 3, 11);
    const next = play(play(r));
    expect(next.battle!.hp).toBe(r.battle!.hp - 20);
    expect(next.battle!.double).toBe(false);
    expect(play(next)).toBe(next);
    expect(play(r, 20)).toBe(r);
    expect(advance(r, { type: 'remove', i: 0 })).toBe(r);
    expect(r.battle!.hand.length).toBe(3);
  });
  it('offers three upgraded rewards on an elite win, then allows skipping for recovery', () => {
    const r = advance(startRun(0, 'easy', 456), { type: 'enter', i: 1 });
    r.hp -= 15;
    r.battle!.hp = 1;
    const w = play(hand(r, 3));
    expect(w.stage).toBe('reward');
    expect(w.rewards).toHaveLength(3);
    expect(w.rewards.every((c) => c.plus)).toBe(true);
    expect(w.eliteWins).toBe(1);
    expect(advance(w, { type: 'take', i: -1 }).hp).toBe(w.hp + 5);
    expect(advance(w, { type: 'take', i: 1 }).pack).toHaveLength(11);
  });
  it.each(heroes.map((_, i) => i))(
    'lets hero %i complete all nine encounters while resuming at every step',
    (hero) => {
      storage();
      let r = startRun(hero, 'easy', 1526814);
      const bosses: number[] = [];
      for (let step = 0; step < 800 && r.stage !== 'lost' && r.stage !== 'won'; step++) {
        expect(saveRun(r)).toBe(true);
        const loaded = readRun();
        expect(loaded).toEqual(r);
        if (r.stage === 'path' && r.choices.length === 1) bosses.push(r.choices[0].id);
        const act = choose(r);
        const next = advance(r, act);
        expect(next).not.toBe(r);
        expect(advance(loaded!, act)).toEqual(next);
        if (next.stage === 'fight') {
          expect(next.battle!.hand.length).toBeLessThanOrEqual(7);
          expect(next.battle!.energy).toBeGreaterThanOrEqual(0);
        }
        r = next;
      }
      expect(r.stage, heroes[hero].name).toBe('won');
      expect(bosses).toEqual([4, 7, 8]);
      expect(r.wins).toBe(9);
      expect(r.gear).toHaveLength(4); // starter, first rescue, two regional bosses
      expect(r.gear[0]).toBe(startingRelic(hero));
      expect(bondedBird(r.gear[1])).not.toBeNull();
      expect(r.gear.slice(2).every((id) => bondedBird(id) === null)).toBe(true);
      saveRun(r);
      expect(readRun()).toBeNull();
    },
  );
  it('compares both costs and numerical effects for every bird', () => {
    expect(upgradeChanges(2)).toEqual(['费用 1 → 0']);
    expect(upgradeChanges(0)).toEqual(['护盾 7 → 10']);
    expect(upgradeChanges(1)).toEqual(['抽牌 1 → 2', '标记 1 → 2']);
    for (let i = 0; i < speciesNames.length; i++)
      expect(upgradeChanges(i, bondIds).length).toBeGreaterThan(0);
  });
  it('offers a matching companion, recruits missing partners once, then goes to camp after an elite', () => {
    storage();
    let r = startRun(6, 'medium', 2431);
    r.wins = 1;
    r = advance(r, { type: 'enter', i: 1 });
    r.battle!.hp = 1;
    const b = r.battle!;
    b.deck.push(...b.hand.splice(0));
    b.hand.push(
      ...b.deck.splice(
        b.deck.findIndex((c) => c.bird === 3),
        1,
      ),
    );
    const reward = play(r);
    for (const take of [-1, 0, 1, 2]) {
      const gear = advance(reward, { type: 'take', i: take });
      expect(gear.stage).toBe('gear');
      expect(gear.trinkets).toHaveLength(3);
      expect(gear.trinkets.every((k) => bondIds.some((id) => id === k) && !gear.gear.includes(k))).toBe(true);
      expect(gear.pack.some((c) => c.bird === bondedBird(gear.trinkets[0]))).toBe(true);
      saveRun(gear);
      expect(readRun()).toEqual(gear);
      for (const [i, key] of gear.trinkets.entries()) {
        const camp = advance(gear, { type: 'equip', i });
        expect(camp.stage).toBe('camp');
        expect(camp.pack.filter((c) => c.bird === bondedBird(key))).toHaveLength(
          Math.max(1, gear.pack.filter((c) => c.bird === bondedBird(key)).length),
        );
        expect(camp.gear.at(-1)).toBe(key);
        saveRun(camp);
        expect(readRun()).toEqual(camp);
        expect(advance(camp, { type: 'equip', i })).toBe(camp);
      }
    }
  });
  it('applies every bird relic in combat and keeps a unique set across all elite routes', () => {
    expect(Object.keys(keepsakes)).toHaveLength(48);
    expect(bondIds).toHaveLength(36);
    for (const id of bondIds) {
      const bird = bondedBird(id)!;
      const r = hand(fight(), bird);
      r.gear = [id];
      r.battle!.prior = plain(0);
      if (id !== 'echo')
        expect(empowered(plain(bird), [id]).effect).not.toEqual(cardInfo(plain(bird)).effect);
      expect(play(r).signals.some((s) => s.id === id)).toBe(true);
    }
    let r = startRun(1, 'easy', 345678);
    for (let i = 1; i <= 9; i++) {
      r = advance(r, { type: 'enter', i: r.choices.length - 1 });
      r.battle!.hp = 1;
      r = play(hand(r, 3));
      if (r.stage === 'reward') r = advance(r, { type: 'take', i: -1 });
      if (i === 9) break;
      expect(r.stage).toBe('gear');
      expect(new Set(r.trinkets).size).toBe(3);
      r = advance(r, { type: 'equip', i: 0 });
      if (r.stage === 'grove') r = advance(r, { type: 'tune', i: 1 });
      if (r.stage === 'camp') r = advance(r, { type: 'rest' });
    }
    expect(new Set(r.gear).size).toBe(9);
    expect(r.stage).toBe('won');
  });
  it('keeps incoming damage, multi-hit, weak, defense and fatal prediction equal to resolution', () => {
    for (const [id, enemy] of rivals.entries())
      for (let idx = 0; idx < enemy.pattern.length; idx++)
        for (const weak of [0, 1])
          for (const block of [0, 4, 80]) {
            const r = fight();
            r.hp = 8;
            Object.assign(r.battle!, { id, intent: idx, weak, block, thorns: 4 });
            const m = forecast(r);
            const next = end(r);
            expect(next.hp).toBe(Math.max(0, r.hp - m.damage));
            expect(m.stopped + m.damage).toBe(m.hit * m.count);
            expect(next.stage === 'lost').toBe(m.lethal);
            expect(next.battle!.hp).toBe(r.battle!.hp - m.counter);
            if (!m.lethal) expect(next.battle!.shield).toBe(m.block);
          }
  });

  it('turns the full built-up shield into a single counter only after surviving an attack', () => {
    const start = hand(fight(0), 0, 6);
    start.chorus = [2, 0, 0];
    Object.assign(start.battle!, { id: 1, intent: 0, max: 300, hp: 300 });
    const saved = play(start);
    const pair = play(saved);
    expect(forecast(saved)).toMatchObject({ damage: 0, counter: 18 });
    expect(forecast(pair)).toMatchObject({ damage: 0, counter: 38 });
    expect(end(pair).battle).toMatchObject({ hp: 262, watching: false, block: 0 });
    const preparing = { ...pair, battle: { ...pair.battle!, id: 0, intent: 1 } };
    expect(forecast(preparing).counter).toBe(0);
    const lethal = { ...pair, hp: 1, battle: { ...pair.battle!, attack: 120 } };
    expect(forecast(lethal).counter).toBe(0);
    expect(end(lethal).stage).toBe('lost');
  });
  it('chains a bulbul refrain with a first x5 myna echo, and resets both on the next turn', () => {
    const r = hand(fight(2), 1, 4, 2, 2);
    r.chorus = [0, 1, 3];
    Object.assign(r.battle!, { id: 0, intent: 1, max: 1000, hp: 1000 });
    const a = play(r),
      b = play(a),
      c = play(b),
      d = play(c);
    expect(a.battle!.hand).toHaveLength(5);
    expect(a.battle!.energy).toBe(3);
    expect(b.battle!.hp - c.battle!.hp).toBe(5 * 9 + 8 * 4);
    expect(c.harmony[1]).toContain('×5');
    expect(c.harmony[2]).toContain('3 连唱');
    expect(c.battle!.power).toBe(1);
    expect(d.harmony).toEqual([]);
    expect(c.battle!.hp - d.battle!.hp).toBe(3 * 4 + 2 * 4);
    expect(end(d).battle).toMatchObject({ singing: false, echoed: false, power: 0 });
    expect(advance(b, { type: 'play', i: 0 })).toEqual(c);
    expect(r.battle!.echoed).toBe(false);
  });
  it('persists a clearing, recruits an absent partner and applies exactly one permanent upgrade', () => {
    storage();
    const r = fight();
    r.battle!.hp = 1;
    const scene = advance(advance(play(hand(r, 3)), { type: 'take', i: -1 }), { type: 'equip', i: 0 });
    expect(scene.stage).toBe('grove');
    saveRun(scene);
    expect(readRun()).toEqual(scene);
    expect(new Set(scene.grove).size).toBe(3);
    scene.grove = [0, 1, 2];
    scene.pack.push(plain(0));
    const base = advance(scene, { type: 'tune', i: 2 });
    expect(base.stage).toBe('path');
    expect(base.pack.find((c) => c.bird === 2)?.plus).toBe(true);
    expect(base.chorus.slice(0, 3)).toEqual([0, 0, 1]);
    expect(advance(base, { type: 'tune', i: 0 })).toBe(base);
    const other = advance({ ...scene, pack: scene.pack.filter((c) => c.bird !== 1) }, { type: 'tune', i: 1 });
    expect(other.pack.at(-1)).toEqual({ bird: 1, plus: true });
    const senior = advance(
      { ...scene, hp: 30, pack: scene.pack.map((c) => ({ ...c, plus: true })) },
      { type: 'tune', i: 0 },
    );
    expect(senior.hp).toBe(36);
    expect(scene.chorus.every((n) => n === 0)).toBe(true);
    expect(advance(scene, { type: 'tune', i: 3 })).toBe(scene);
    expect(advance(scene, { type: 'tune', i: -1 })).toBe(scene);
  });
  it('locks displayed stats on entry, uses the previous result on the next path and leaves the old patrol weak', () => {
    const first = fight(3);
    first.battle!.hp = 1;
    const pathFrom = (r: Run) =>
      advance(advance(advance(play(hand(r, 3)), { type: 'take', i: -1 }), { type: 'equip', i: 0 }), {
        type: 'tune',
        i: 2,
      });
    const healthy = pathFrom(first);
    const worn = pathFrom({ ...first, hp: 8 });
    expect(healthy.pressure).toBeGreaterThan(worn.pressure);
    const options = healthy.choices;
    expect(rivalHealth(healthy, options[1])).toBeGreaterThan(rivalHealth(worn, options[1]));
    const start = advance(healthy, { type: 'enter', i: 1 });
    expect(start.battle!.max).toBe(rivalHealth(healthy, options[1]));
    const stronger = play(hand(start, 1, 2));
    expect(stronger.battle!.max).toBe(start.battle!.max);
    expect(intent(stronger)).toEqual(intent(start));
    const old = { ...healthy, wins: 6, pressure: 3 };
    expect(rivalHealth(old, { id: first.battle!.id, elite: false })).toBe(51);
    const attack = { ...start, battle: { ...start.battle!, id: 0, intent: 0 } };
    expect(intent({ ...attack, battle: { ...attack.battle, round: 2 } }).hit).toBeGreaterThan(
      intent(attack).hit,
    );
  });
  it('keeps v3.0 runs intact and binds each starting partner once', () => {
    const store = storage();
    for (const [slot, hero] of [3, 0, 2, 0, 1, 2].entries()) {
      const old = fight(hero);
      store.set(
        'qingyi.ranger.v1',
        JSON.stringify({
          ...old,
          hero: slot,
          roster: undefined,
          gear: ['pin'],
          signals: undefined,
          chorus: undefined,
          pressure: undefined,
          firstFoe: undefined,
          harmony: undefined,
        }),
      );
      const resumed = readRun()!;
      expect(resumed.hero).toBe(hero);
      expect(resumed.battle).toEqual(old.battle);
      expect(resumed.gear).toEqual([startingRelic(hero), 'pin']);
      expect(resumed.signals).toEqual([]);
      saveRun(resumed);
      expect(readRun()).toEqual(resumed);
    }
  });
  it('rejects broken saves including unseen cards and impossible counters', () => {
    const store = storage();
    store.set('qingyi.ranger.v1', '[');
    expect(readRun()).toBeNull();
    const mutations: ((r: Run) => void)[] = [
      (r) => (r.chorus[1] = 4),
      (r) => (r.chorus[0] = -1),
      (r) => (r.pressure = 4),
      (r) => (r.firstFoe = -3),
      (r) => (r.battle!.deck[0].bird = 150),
      (r) => r.battle!.discard.push(plain(-1)),
      (r) => r.battle!.used.push(plain(1)),
      (r) => (r.battle!.energy = -1),
      (r) => (r.battle!.intent = 42),
      (r) => (r.pack[0].plus = 'true' as unknown as boolean),
      (r) => (r.seed = 0),
      (r) => (r.hp = r.max + 1),
      (r) => (r.choices = []),
    ];
    for (const mutate of mutations) {
      const r = fight();
      mutate(r);
      saveRun(r);
      expect(readRun()).toBeNull();
    }
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw new Error('no quota');
      },
    });
    expect(saveRun(fight())).toBe(false);
  });
});
