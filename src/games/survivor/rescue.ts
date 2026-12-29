import { TAU } from '../arcade/core';
import { birdArts } from '../birds/skills';
import { findHabitat, habitats } from '../birds/species';
import { at, inRange } from './field';
import type { Pt, Survival } from './game';
import { castWeapon } from './weapons';
import { whistleAttack } from './special';
import { owned } from './loadout';

export const supplies = [
  ['磁铁', '吸回全场经验和补血包', '#6bedd7'],
  ['炸弹', '清扫小怪和捕网，重创精英与首领', '#ff9a72'],
  ['冰钟', '冻结战场 4 秒，捕网也会停住', '#8ce7ff'],
  ['护盾', '补 26 护盾，获得 2 秒无敌', '#9bbfff'],
  ['急速羽', '武器加速 7 秒，弹体额外穿透', '#ffde78'],
  ['救援哨', '立刻开笼，没有鸟笼就叫来新伙伴', '#ffe8aa'],
  ['双星', '接下来 9 秒，击退得分翻倍', '#ffc1df'],
  ['回响铃', '立即齐射全部武器，增伤 6 秒', '#d4b0ff'],
  ['浆果', '恢复 32 体力并解除捕网减速', '#ffa1ab'],
] as const;
export const MAX_DROPS = 8;
export type Drop = Pt & { item: number; left: number };
export const giftFor = (id: number) => [2, 4, 7, 1, 0, 3, 8, 6][(id * 5 + Math.floor(id / 8)) % 8];
const aid = [
  '全场凝时',
  '全队加速',
  '复唱全部武器',
  '旋刃突袭',
  '提升穿透',
  '冰雾冻结',
  '补 12 护盾',
  '近身震荡',
  '吸回经验',
  '环射羽箭',
  '重置武器冷却',
  '连锁雷击',
];
export function rescueSkill(id: number) {
  const a = birdArts[id];
  const extra = a.accent
    ? {
        frost: '全场凝时',
        haste: '急速齐射',
        guard: '短暂无敌',
        piercing: '额外穿透',
        wings: '羽箭支援',
        blast: '闪电重击',
        wave: '近身声波',
        pulse: '全场震荡',
        spark: '闪电连击',
        focus: '临时增伤',
        rain: '扇形箭雨',
        relay: '重置武器冷却',
      }[a.accent]
    : '';
  return (id === 2 ? '复唱武器并模仿上一位伙伴' : aid[a.base]) + (extra ? ' ＋ ' + extra : '');
}

export const meetings = [
  ['荷塘封波', '冻结全场 4 秒，震碎捕网'],
  ['林园大合唱', '复唱全部武器，吸回经验'],
  ['枫林守望', '护盾充满，立刻恢复 20 体力'],
  ['虹羽漫天', '十二道彩羽连续穿透，增伤 6 秒'],
  ['潮汐接力', '双重潮汐击退敌群，掀翻捕网'],
  ['旷野疾驰', '召来群隼列阵，武器加速 7 秒'],
  ['老友重逢', '凝时、加速、全武器齐射，额外得 1,888 分'],
] as const;
const territory = birdArts.map(({ id }) => findHabitat(id));
export function homeTeam(g: Survival, area: number) {
  return [g.leader, ...g.rescued].filter((id) => (area === 6 ? id < 3 : territory[id] === area));
}
export function rescueHint(g: Survival, id: number) {
  const area = territory[id];
  const combo = id < 3 && homeTeam(g, 6).length === 2 ? 6 : homeTeam(g, area).length === 1 ? area : -1;
  const action = combo >= 0 ? '合击「' + meetings[combo][0] + '」' : rescueSkill(id);
  return '救出' + birdArts[id].name + ' · ' + action;
}

// Keep the bird's name and gift visible even if a supply was dropped first.
export function cageSpot(g: Survival, theta: number) {
  let best = at(g, theta, 145);
  let clearance = -1;
  for (let i = 0; i < 18; i++) {
    const turn = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / 18);
    const p = at(g, theta + turn, 145);
    const space = Math.min(...g.drops.map((d) => Math.hypot(d.x - p.x, d.y - p.y)));
    if (space >= 76) return p;
    if (space > clearance) {
      best = p;
      clearance = space;
    }
  }
  return best;
}
export function dropAt(g: Survival, p: Pt, item: number) {
  if (g.drops.length >= MAX_DROPS) g.drops.shift();
  const theta = Math.atan2(p.y - g.y, p.x - g.x);
  const range = Math.min(164, Math.max(60, Math.hypot(p.y - g.y, p.x - g.x)));
  let spot = at(g, theta, range);
  for (let i = 1; i <= 15; i++) {
    if (g.drops.every((t) => !inRange(t, spot, 57)) && (!g.cage || !inRange(g.cage, spot, 76))) break;
    spot = at(g, theta + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.63, i <= 9 ? range : range > 115 ? 72 : 151);
  }
  g.drops.push({ ...spot, item, left: 14 });
  g.shine('ring', spot, 29, supplies[item][2], 0.37);
}

export function onDefeat(g: Survival, p: Pt, elite: boolean) {
  if (!elite && g.time < g.dropAt) return;
  const first = g.dropAt === 7;
  const item = first ? 0 : g.hp < 34 && g.random() < 0.52 ? 8 : Math.floor(g.random() * supplies.length);
  dropAt(g, p, item);
  if (g.time >= g.dropAt) g.dropAt = g.time + 12 + 5 * g.random();
}

function chorus(g: Survival) {
  for (const w of owned(g.levels)) castWeapon(g, w, g.levels[w], true);
}
function breakNets(g: Survival) {
  for (const trap of g.traps) g.shine('burst', trap, trap.radius, '#ffd088', 0.36);
  g.traps = [];
  g.sweep = null;
  g.slow = 0;
}

function meeting(g: Survival, area: number, birds: number[], show = true) {
  switch (area) {
    case 0:
      g.freeze = Math.max(4, g.freeze);
      breakNets(g);
      break;
    case 1:
      chorus(g);
      g.pickups.forEach((t) => (t.target = true));
      break;
    case 2:
      g.shield = 45;
      g.hp = Math.min(100, g.hp + 20);
      break;
    case 3:
      g.boost = Math.max(6, g.boost);
      for (let i = 0; i < 12; i++) g.dart((i * TAU) / 12, 35 + g.level * 3, 6, 6);
      break;
    case 4:
      breakNets(g);
      castWeapon(g, 1, 5);
      break;
    case 5:
      castWeapon(g, 8, 5);
      g.haste = Math.max(7, g.haste);
      break;
    case 6:
      g.freeze = Math.max(4, g.freeze);
      g.haste = Math.max(8, g.haste);
      chorus(g);
      g.score += 1888;
      break;
  }
  // A rescue can complete a habitat pair and the special trio at once.
  // Apply both powers, but give the trio its own unobstructed fly-by.
  if (!show) return;
  const [name, action] = meetings[area];
  g.rescueCombo = { area, birds, until: g.time + 2.65 };
  g.speak(name + ' · ' + (area === 6 ? '三鸟合击 +1,888' : action), 3.05);
  g.event('secret', area);
  const facing = g.px < 0 ? -1 : 1;
  birds.forEach((id, i) => {
    const lead = i === 1 ? 50 : 0;
    const y = g.y - 72 - i * 48;
    const start = { x: g.x + (lead - 222) * facing, y };
    const end = { x: g.x + (lead + 198) * facing, y: y - 35 };
    g.shine('flock', start, 57, birdArts[id].color, 1.34, String(id), end);
  });
}

export function randomCage(g: Survival) {
  const pool = birdArts.filter((b) => b.id !== g.leader && !g.rescued.includes(b.id));
  if (!pool.length) return null;
  // Sometimes bring a friend of a rescued bird. Every species remains eligible.
  const missing = pool.filter((b) => b.id < 3);
  const last = g.rescued.at(-1);
  const nearby = last === undefined ? [] : pool.filter((b) => territory[b.id] === territory[last]);
  const group =
    missing.length === 1 && g.random() < 0.43
      ? missing
      : missing.length === 2 && g.random() < 0.14
        ? missing
        : nearby.length && g.random() < 0.22
          ? nearby
          : pool;
  return group[Math.floor(g.random() * group.length)].id;
}

export function freeBird(g: Survival, id: number) {
  const last = g.rescued.at(-1);
  g.cage = null;
  g.rescued.push(id);
  g.team = g.formTeam();
  g.shield = Math.min(45, g.shield + 5);
  g.call(id);
  let message = birdArts[id].name + ' · ' + rescueSkill(id);
  if (id === 2 && last !== undefined) {
    g.call(last);
    message = '八哥模仿' + birdArts[last].name + ' · ' + rescueSkill(last);
  }
  whistleAttack(g);
  g.score += 180;
  g.shine('text', { x: g.x, y: g.y - 36 }, 16, '#fff39e', 0.95, '救援 +180');
  g.pickups.forEach((p) => (p.target = true));
  dropAt(g, at(g, g.aim + 0.48, 76), giftFor(id));
  g.event('arrival', id);
  g.speak(message, 2.45);
  const area = territory[id];
  const pair = homeTeam(g, area);
  const trio = id < 3 && homeTeam(g, 6).length === 3;
  if (pair.length === 2) meeting(g, area, pair, !trio);
  if (trio) meeting(g, 6, [0, 1, 2]);
  else if (pair.length !== 2)
    g.shine('flock', g, 48, birdArts[id].color, 1.18, String(id), at(g, g.aim - 0.54, 189));
}

export function collectSupplies(g: Survival, dt: number) {
  if (!g.drops.length) return;
  // Resolve one batch. Loot spawned by explosions and rescues remains on the field.
  const taken: number[] = [];
  g.drops = g.drops.filter((t) => {
    t.left -= dt;
    if (t.left <= 0) return false;
    if (!inRange(g, t, 31 + 6 * g.passive(5))) return true;
    taken.push(t.item);
    return false;
  });
  for (const item of taken) {
    const [name, detail, color] = supplies[item];
    const bonus = g.passive(23);
    g.hp = Math.min(100, g.hp + bonus * 4);
    g.captainIn = Math.max(0, g.captainIn - bonus);
    g.lootCount++;
    g.speak(name + ' · ' + detail, 2.25);
    g.shine('ring', g, item === 1 ? 385 : 126, color, 0.5);
    g.event('loot', item);
    switch (item) {
      case 0:
        g.pickups.forEach((p) => (p.target = true));
        break;
      case 1:
        breakNets(g);
        g.shake = 0.47;
        for (const e of g.enemies) g.hurt(e, e.kind < 4 ? e.hp : 115 + 10 * g.level, 176);
        break;
      case 2:
        g.freeze = Math.max(g.freeze, 4);
        break;
      case 3:
        g.immune = Math.max(g.immune, 2);
        g.shield = Math.min(45, g.shield + 26);
        break;
      case 4:
        g.haste = Math.max(7, g.haste);
        g.extra = Math.max(7, g.extra);
        break;
      case 5: {
        const id = g.cage?.bird ?? randomCage(g);
        if (id !== null) freeBird(g, id);
        else chorus(g);
        break;
      }
      case 6:
        g.double = 9;
        break;
      case 7:
        g.boost = Math.max(6, g.boost);
        chorus(g);
        break;
      case 8:
        g.hp = Math.min(100, g.hp + 32);
        g.slow = 0;
        break;
    }
  }
}

export const habitatName = (area: number) => habitats[area]?.name ?? '夜鹭、红耳鹎、八哥';
