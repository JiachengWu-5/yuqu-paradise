import { describe, expect, it } from 'vitest';
import { Survival, inSweep } from '../src/games/survivor/game';
import { restoreSurvival, snapshot, validSurvival } from '../src/games/survivor/checkpoint';
import {
  ALT,
  ALT_LEVEL,
  COUNT,
  MASTERY,
  PASSIVE,
  PRIMARY_LEVEL,
  WILD_HEAL,
  arsenal,
  availableChoices,
  bookFor,
  combos,
  draft,
  linked,
  linksOf,
  mate,
  owned,
  passives,
  weaponSlots,
} from '../src/games/survivor/loadout';
import { castWeapon } from '../src/games/survivor/weapons';
import { FIELD_LIMIT } from '../src/games/survivor/field';
import {
  cageSpot,
  collectSupplies,
  dropAt,
  freeBird,
  giftFor,
  homeTeam,
  rescueHint,
  rescueSkill,
  supplies,
} from '../src/games/survivor/rescue';
import { birdArts } from '../src/games/birds/skills';
import { habitats } from '../src/games/birds/species';

function range(w = 0, leader = 1) {
  const g = new Survival(leader, 1, 360, undefined, undefined, w);
  g.enemies = [];
  g.spawnIn = 50;
  g.captainIn = 40;
  g.immune = 20;
  g.randomState = 13579;
  return g;
}
function upgrade(g: Survival) {
  g.xp = g.need;
  g.update(0.02, 0, 0);
  expect(g.stage).toBe('choice');
  expect(new Set(g.options.map((t) => t.id)).size).toBe(3);
}
function targets(g: Survival) {
  for (let i = 0; i < 12; i++) {
    const t = g.spawn(1);
    t.x = 60 * Math.cos((Math.PI * i) / 6);
    t.y = 60 * Math.sin((Math.PI * i) / 6);
    t.hp = t.max = 30000;
    t.speed = 2;
  }
}

describe('守林图谱', () => {
  it('每种被动对应两条路线，联动无重名、无重复且每种武器都有三种搭档', () => {
    expect(COUNT).toBe(24);
    expect(passives).toHaveLength(24);
    expect(new Set(arsenal.flatMap((a) => [a.main[0], a.alt[0]])).size).toBe(48);
    expect(new Set(combos.map((a) => a.name)).size).toBe(36);
    expect(new Set(combos.map((a) => [a.first, a.second].sort().join('/'))).size).toBe(36);
    for (let i = 0; i < COUNT; i++) {
      expect(arsenal.filter((a) => a.partner === i)).toHaveLength(1);
      const peers = linksOf(i).map((id) => mate(i, id));
      expect(new Set([...peers, i]).size).toBe(4);
    }
  });

  it.each(arsenal.map((a, w) => [w, a.name] as const))(
    '%i · %s 两条路线都能按追踪进化、精通、造成伤害并续玩',
    (w) => {
      for (const recipe of [w, w + ALT]) {
        const g = range(w);
        g.track(recipe);
        for (let i = 0; i < 6; i++) {
          upgrade(g);
          if (i === 1) g.reroll();
          const copy = restoreSurvival(snapshot(g))!;
          expect(copy.focus).toBe(recipe);
          expect(copy.options).toEqual(g.options);
          g.choose(g.options[0].id);
        }
        expect(g.levels[w]).toBe(recipe === w ? PRIMARY_LEVEL : ALT_LEVEL);
        expect(g.passive(bookFor(recipe))).toBe(2);
        expect(g.focus).toBe(-1);
        expect(g.superCount).toBe(1);
        expect(g.level).toBe(7);
        for (let i = 0; i < 3; i++) {
          upgrade(g);
          const choices = availableChoices(g.levels, g.hp, g.mastery);
          expect(choices.some((t) => t.kind === 'evolve')).toBe(false);
          const perk = choices.find((t) => t.id === w + MASTERY)!;
          g.options = [perk, ...choices.filter((o) => o !== perk).slice(0, 2)];
          g.choose(perk.id);
          expect(g.mastery[w]).toBe(i + 1);
        }
        expect(availableChoices(g.levels, g.hp, g.mastery).some((o) => o.id === w + MASTERY)).toBe(false);
        targets(g);
        g.update(0.02, 0, 0);
        expect(g.repeats[w]).toBeGreaterThan(0);
        const copy = restoreSurvival(snapshot(g))!;
        for (let n = 0; n < 95; n++) {
          g.update(0.02, 0, 0);
          copy.update(0.02, 0, 0);
        }
        expect(g.damage[w]).toBeGreaterThan(0);
        expect(validSurvival(snapshot(g))).toBe(true);
        expect(snapshot(copy)).toEqual(snapshot(g));
      }
    },
  );
  it('两条路线都已就绪时并列显示，合成其中一条才会锁定另一条', () => {
    const g = range(2);
    g.levels[2] = 4;
    g.levels[PASSIVE + 2] = 2;
    g.levels[PASSIVE + 10] = 2;
    g.level = 8;
    upgrade(g);
    expect(g.options.slice(0, 2).map((o) => o.title)).toEqual(['百鸟朝凤', '雁行穿云']);
    g.reroll();
    g.choose(ALT + 2);
    expect(g.companion(0).y).toBeCloseTo(-g.companion(1).y);
    expect(g.companion(0).x).toBeCloseTo(g.companion(1).x);
    expect(validSurvival(snapshot(g))).toBe(true);
    expect(availableChoices(g.levels, g.hp, g.mastery).filter((o) => o.kind === 'evolve')).toEqual([]);
  });

  it('短局 4 格，坚守局按时加两格和刷新，满位仍能强化并且不会白送新武器', () => {
    const g = range();
    for (const w of [0, 1, 2, 3]) g.levels[w] = 1;
    g.level = 4;
    g.track(7);
    expect(g.focus).toBe(-1);
    for (const time of [179.99, 269.99]) {
      g.time = time;
      const last = g.limit;
      g.update(0.02, 0, 0);
      expect(g.limit).toBe(last + 1);
      expect(weaponSlots(180, g.time)).toBe(4);
      expect(g.rerolls).toBe(g.limit - 1);
      g.track(last);
      upgrade(g);
      expect(g.options[0].id).toBe(last);
      g.choose(last);
      expect(owned(g.levels)).toHaveLength(g.limit);
      const opts = availableChoices(g.levels, g.hp, g.mastery, g.limit);
      expect(opts.filter((o) => o.type === '新武器')).toEqual([]);
    }
  });

  it('原版已经集齐的局面仍有多种实用选择', () => {
    const g = range();
    for (const w of [0, 1, 2, 3]) g.levels[w] = 5;
    for (let i = 0; i < 6; i++) g.levels[i + PASSIVE] = 2;
    const items = availableChoices(g.levels, 100, g.mastery, 6);
    expect(items.filter((o) => o.kind === 'weapon')).toHaveLength(20);
    expect(items.filter((o) => o.kind === 'passive')).toHaveLength(18);
    expect(items.filter((o) => o.kind === 'mastery')).toHaveLength(4);
    expect(draft(g.levels, 100, g.random, [], g.mastery, -1, 6)).toHaveLength(3);
  });
  it('合拍武器不仅点亮图谱，确实改变攻击、连锁、解网与反击', () => {
    const g = range(1);
    targets(g);
    g.levels[12] = 1;
    expect(linked(g.levels, COUNT + 1)).toBe(true);
    g.traps = [{ x: 0, y: 0, radius: 20, life: 0.01 }];
    g.cd.fill(5);
    g.immune = 0;
    g.update(0.02, 0, 0);
    expect(g.bolts.some((b) => b.weapon === 12)).toBe(true);
    expect(g.damage[1]).toBeGreaterThan(0);
    g.traps = [
      { x: 0, y: 0, radius: 20, life: 1 },
      { x: 400, y: 0, radius: 20, life: 1 },
    ];
    castWeapon(g, 1, ALT_LEVEL);
    expect(g.traps.map((t) => t.x)).toEqual([400]);
    g.levels[3] = 1;
    g.levels[5] = 1;
    castWeapon(g, 3, 1);
    expect(g.enemies.some((t) => t.ice > 0)).toBe(true);
    const total = g.damage[3];
    castWeapon(g, 3, 1);
    expect(g.damage[3]).toBe(total * 3);
  });
  it('各组联动都能同场触发，弹体和场地有界', () => {
    for (const { first, second } of combos) {
      const g = range(first);
      g.levels[second] = 2;
      g.levels[first] = 2;
      g.level = 4;
      targets(g);
      for (let i = 0; i < 160; i++) g.update(0.02, 0, 0);
      expect(g.fields.length).toBeLessThanOrEqual(FIELD_LIMIT);
      expect(g.bolts.length).toBeLessThanOrEqual(160);
      expect(validSurvival(snapshot(g)), arsenal[first].name + arsenal[second].name).toBe(true);
    }
  });
});

describe('道具和救援', () => {
  it('9 种道具不占格子也不占升级机会，过期失效，磁铁和炸弹不会顺带吸掉道具', () => {
    expect(supplies).toHaveLength(9);
    for (let i = 0; i < supplies.length; i++) {
      const g = range(0);
      g.hp = 31;
      g.immune = 0;
      g.slow = 1;
      g.cage = { bird: 14, x: 90, y: 0 };
      const t = g.spawn(1, 128);
      g.traps.push({ x: 90, y: 90, life: 1, radius: 36 });
      g.pickups.push({ x: 300, y: 0, xp: 3, kind: 0, target: false });
      g.drops = [
        { x: 0, y: 0, left: 2, item: i },
        { x: 90, y: 0, left: 2, item: 6 },
        { x: 0, y: 0, left: 0.01, item: 6 },
      ];
      collectSupplies(g, 0.02);
      expect(g.lootCount).toBe(1);
      expect(g.drops.some((d) => d.x === 90 && d.item === 6)).toBe(true);
      expect(owned(g.levels)).toEqual([0]);
      expect(g.level).toBe(1);
      expect(g.stage).toBe('playing');
      if (i !== 6) expect(g.double).toBe(0);
      switch (i) {
        case 0:
          expect(g.pickups[0].target).toBe(true);
          break;
        case 1:
          expect(t.hp).toBeLessThanOrEqual(0);
          expect(g.traps).toEqual([]);
          break;
        case 2:
          expect(g.freeze).toBe(4);
          break;
        case 3:
          expect([g.shield, g.immune]).toEqual([26, 2]);
          break;
        case 4:
          expect([g.haste, g.extra]).toEqual([7, 7]);
          break;
        case 5:
          expect(g.rescued).toEqual([14]);
          break;
        case 6:
          expect(g.double).toBe(9);
          g.hurt(t, 100);
          expect(g.score).toBe(22);
          break;
        case 7:
          expect(g.boost).toBe(6);
          expect(g.bolts.length).toBeGreaterThan(0);
          break;
        case 8:
          expect([g.hp, g.slow]).toEqual([63, 0]);
          break;
      }
    }
  });

  it('同地掉落会错开放置，开笼支援符合 72 种实际鸟技', () => {
    const g = range();
    for (let i = 0; i < 4; i++) dropAt(g, { x: 80, y: 0 }, i);
    g.drops.forEach((d, i) =>
      g.drops.slice(i + 1).forEach((t) => expect(Math.hypot(t.x - d.x, t.y - d.y)).toBeGreaterThan(45)),
    );
    for (const b of birdArts) {
      const run = range(0, (b.id + 1) % 72);
      freeBird(run, b.id);
      expect(run.rescued).toEqual([b.id]);
      expect(run.team[1]).toBe(b.id);
      expect(rescueSkill(b.id)).not.toContain('undefined');
      expect(run.drops[0].item).toBe(giftFor(b.id));
      expect(validSurvival(snapshot(run))).toBe(true);
    }
  });

  it('新鸟笼会让开先掉落的道具，不额外消耗随机序列', () => {
    const g = range();
    const state = g.randomState;
    expect(cageSpot(g, 0)).toEqual({ x: 145, y: 0 });
    g.drops = [
      { x: 145, y: 0, item: 1, left: 14 },
      { x: 119, y: 68, item: 2, left: 4 },
    ];
    const cage = cageSpot(g, 0);
    for (const d of g.drops) expect(Math.hypot(cage.x - d.x, cage.y - d.y)).toBeGreaterThanOrEqual(76);
    expect(g.randomState).toBe(state);
  });

  it('救援起手僚鸟会把它调到前排，至多十只僚鸟互不重复，续玩时次序一致', () => {
    const g = range(2, birdArts.find((b) => b.base === 10)!.id);
    const bird = g.team[4];
    freeBird(g, bird);
    expect(g.companion(0).id).toBe(bird);
    g.levels[2] = PRIMARY_LEVEL;
    g.levels[PASSIVE + 2] = 2;
    g.level = 7;
    const ids = Array.from({ length: g.birdCount }, (_, i) => g.companion(i).id);
    expect(ids).toHaveLength(10);
    expect(new Set([g.leader, ...ids]).size).toBe(11);
    expect(restoreSurvival(snapshot(g))?.team).toEqual(g.team);
  });

  it('同栖息地首对只合击一次，队长计入，八哥会模仿上一只夜鹭，集齐三鸟另有彩蛋', () => {
    for (let area = 0; area < habitats.length; area++) {
      const [leader, second, third] = habitats[area].birds.slice(-3);
      const g = range(0, leader);
      const calls: number[] = [];
      g.event = (k, n) => {
        if (k === 'secret') calls.push(n);
      };
      expect(rescueHint(g, second)).toContain('合击');
      freeBird(g, second);
      expect(g.rescueCombo?.birds).toEqual([leader, second]);
      expect(rescueHint(g, third)).not.toContain('合击');
      freeBird(g, third);
      expect(calls).toEqual([area]);
      expect(homeTeam(g, area)).toHaveLength(3);
    }
    const g = range(0, 6);
    freeBird(g, 0);
    g.freeze = 0;
    freeBird(g, 2);
    expect(g.freeze).toBeGreaterThan(0);
    expect(g.banner).toContain('模仿夜鹭');
    const saved = restoreSurvival(snapshot(g))!;
    expect(rescueHint(saved, 1)).toContain('老友重逢');
    freeBird(saved, 1);
    expect(saved.rescueCombo?.birds).toEqual([0, 1, 2]);
    const flights = saved.effects.filter((e) => e.kind === 'flock');
    expect(flights).toHaveLength(3);
    expect(new Set(flights.map((e) => e.y)).size).toBe(3);
    expect(saved.banner).toContain('三鸟合击');
    expect(saved.score).toBe(3 * 180 + 1888);
    expect(saved.haste).toBeGreaterThan(0);
    expect(homeTeam(saved, 6)).toHaveLength(3);
    for (let i = 0; i < 82; i++) saved.update(1 / 30, 0, 0);
    expect(saved.rescueCombo).toBeNull();
  });
});

describe('后半程增援', () => {
  it('横网预警锁定方向、有安全带，能存档、能躲避、也能用炸弹清除', () => {
    const g = range();
    g.time = 253;
    g.flankAt = g.eliteIn = g.reviewAt = 300;
    g.pressure = 0.81;
    g.immune = 0;
    g.update(0.02, 0, 0);
    expect(g.sweep?.lanes).toBe(2);
    expect(inSweep(g.sweep!, g)).toBe(true);
    const dodge = restoreSurvival(snapshot(g))!;
    const defuse = restoreSurvival(snapshot(g))!;
    defuse.drops = [{ x: 0, y: 0, item: 1, left: 1 }];
    defuse.update(0.02, 0, 0);
    expect(defuse.sweep).toBeNull();
    for (let i = 0; i < 68; i++) {
      g.update(0.02, 0, 0);
      dodge.update(0.02, i < 24 ? 1 : 0, 0);
    }
    expect(g.hp).toBeLessThan(100);
    expect(dodge.hp).toBe(100);
    expect(dodge.sweep).toBeNull();
    expect(dodge.score).toBeGreaterThanOrEqual(120);
  });
  it('加时中选到超武的冲击波可直接完成结算，不会重新进入战斗或重复加分', () => {
    const g = range();
    g.time = 361;
    g.bossMade = true;
    const boss = g.spawn(4, 80);
    boss.hp = 1;
    g.levels[0] = 4;
    g.levels[PASSIVE] = 2;
    g.level = 7;
    g.stage = 'choice';
    g.options = draft(g.levels, 100, g.random);
    g.choose(0);
    expect(g.stage).toBe('win');
    const score = g.score;
    expect(score).toBeGreaterThan(3000);
    g.update(0.02, 0, 0);
    expect(g.score).toBe(score);
    expect(restoreSurvival(snapshot(g))).toBeNull();
  });
  it('只按清场情况强化新敌人，残血时降低强度，不给场上的敌人回血', () => {
    const g = range();
    g.time = 310;
    g.flankAt = 350;
    g.eliteIn = 360;
    g.seedId = 100;
    g.kills = 95;
    g.pressure = 0.5;
    g.cd.fill(200);
    const original = g.spawn(1, 210);
    const hp = original.hp;
    g.update(0.02, 0, 0);
    expect(g.pressure).toBeGreaterThan(0.5);
    const strong = g.spawn(5, 222);
    g.hp = 18;
    g.reviewAt = 0;
    g.update(0.02, 0, 0);
    expect(g.pressure).toBeLessThan(0.5);
    expect(g.spawn(5, 222).hp).toBeLessThan(strong.hp);
    expect(original.hp).toBe(hp);
  });
});

describe('旧版护林存档迁移', () => {
  it('接续六武器旧档、保留选项及随机流、能再次写入，满级档补足三选一', () => {
    const g = range(0, 1);
    const s = snapshot(g);
    const old = {
      ...s,
      version: 1,
      levels: [4, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0],
      cd: s.cd.slice(0, 6),
      stage: 'choice',
      options: [0, 4, 9],
      state: { ...s.state, level: 7 },
    };
    const restored = restoreSurvival(old)!;
    expect(restored.options.map((t) => t.title)).toEqual(['流星箭雨', '飞翎', '迅羽']);
    expect(restored.randomState).toBe(g.randomState);
    expect(validSurvival(snapshot(restored))).toBe(true);
    const full = restoreSurvival({
      ...old,
      levels: [5, 5, 5, 5, 0, 0, 2, 2, 2, 2, 2, 2],
      options: [12],
      state: { ...s.state, level: 33 },
    })!;
    expect(full.options[0].id).toBe(WILD_HEAL);
    expect(full.options).toHaveLength(3);
    expect(validSurvival(snapshot(full))).toBe(true);
    expect(restoreSurvival({ ...old, options: [3, 4, 12] })).toBeNull();
  });

  it('拒绝越界掉落、虚假精通、缺材料的超武和无效追踪', () => {
    const g = range();
    const s = snapshot(g);
    for (const data of [
      { ...s, drops: [{ x: 0, y: 0, item: 99, left: 1 }] },
      { ...s, mastery: Array(COUNT).fill(2) },
      { ...s, levels: [6, ...s.levels.slice(1)] },
      { ...s, state: { ...s.state, focus: 500 } },
      { ...s, fields: [{ kind: 'other' }] },
      { ...s, state: { ...s.state, pressure: 3 } },
      { ...s, repeats: Array(COUNT).fill(1) },
      { ...s, damage: Array(COUNT).fill(-1) },
    ])
      expect(restoreSurvival(data)).toBeNull();
  });
});
