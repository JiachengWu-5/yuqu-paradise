import {
  battlePoints,
  banners,
  links,
  capacity,
  COLS,
  FIELD,
  flock,
  jobs,
  strength,
  synergy,
  type Rookery,
} from './game';
export type Fighter = {
  facing: number;
  ax: number;
  ay: number;
  key: number;
  bird: number;
  role: number;
  rank: number;
  name: string;
  row: number;
  x: number;
  y: number;
  hp: number;
  max: number;
  ward: number;
  power: number;
  range: number;
  speed: number;
  delay: number;
  cd: number;
  stun: number;
  haste: number;
  taunt: number;
  flash: number;
  cast: number;
  strikes: number;
  clock: number;
};
export type Flash = {
  x: number;
  y: number;
  tx: number;
  ty: number;
  tag: string;
  color: string;
  ttl: number;
  duration: number;
  big: boolean;
  bonus: boolean;
};
export type Arena = {
  units: Fighter[];
  time: number;
  effects: Flash[];
  bond: number[];
  finished: 'won' | 'lost' | '';
  kills: number;
  relics: number[];
  hits: number;
  casts: number;
  pulse: number;
  banner: string;
  announce: number;
  next: number[];
};
export const enemies = [
  ['网手', '优先接近前排，发动重击'],
  ['远射', '射程较远，狙击后排'],
  ['重甲', '体力高，能嘲讽附近鸟类'],
  ['突袭', '开战绕后，攻击远程棋子'],
  ['掠夺车', '每四击发动全场冲击'],
] as const;
export const enemyPlan = (r: number) =>
  r % 4 === 0
    ? '掠夺车 · 群伤'
    : r % 4 === 1
      ? '网手 · 正面压制'
      : r % 4 === 2
        ? '远射 · 后排狙击'
        : '突袭 · 注意侧翼';
function basic(key: number, x: number, y: number, hp: number): Fighter {
  return {
    key,
    x,
    y,
    facing: 1,
    ax: 0,
    ay: 0,
    role: 0,
    bird: -1,
    rank: 1,
    name: '',
    row: 0,
    hp,
    max: hp,
    ward: 0,
    power: 12,
    range: 1.25,
    speed: 1.75,
    delay: 0.92,
    cd: 0.08 + (key % 3) * 0.043,
    stun: 0,
    haste: 0,
    taunt: 0,
    flash: 0,
    cast: 0,
    strikes: 0,
    clock: 0,
  };
}
export function makeArena(s: Rookery): Arena {
  const units: Fighter[] = [];
  const bond = synergy(s).map((n) => Math.floor(n / 2)),
    relic = (i: number) => Number(s.relics.includes(i));
  for (let i = 0; i < FIELD; i++) {
    const t = s.slots[i];
    if (!t) continue;
    const b = flock[t.bird],
      job = jobs[b.job],
      p = strength(t.bird, t.rank);
    const a = basic(i, i % COLS, 2 + Math.floor(i / COLS), Math.round(job.hp * p * 1.39));
    a.bird = t.bird;
    a.name = b.name;
    a.role = b.job;
    a.rank = t.rank;
    a.ward = a.max * (0.18 * bond[0] + 0.22 * relic(0));
    a.power = job.power * p * (1 + 0.16 * bond[2] + 0.18 * relic(4));
    a.delay = job.delay / (1 + 0.17 * bond[3] + 0.2 * relic(8));
    a.range = job.reach;
    a.speed = b.job === 1 ? 3.9 : 1.92;
    a.clock = relic(1) * 2;
    units.push(a);
  }
  const r = s.round,
    boss = r % 4 === 0;
  const wave = Math.min(12, 2 + Math.ceil(r * 0.59) + Number(s.difficulty === 2 && r >= 8));
  const sizes = [2, 3, 1, 4, 0, 5, 8, 9, 7, 10, 6, 11];
  const late = Math.max(0, r - 5) / 7;
  const scale =
    (0.63 + r * 0.101 + Math.max(r - 5, 0) * 0.088) *
    [0.76, 1 + late * 0.23, 1.24 + late * 0.435][s.difficulty];
  for (let i = 0; i < wave; i++) {
    const pos = sizes[i],
      role =
        boss && i === 0
          ? 4
          : r % 4 === 3 && i < 2
            ? 3
            : r % 4 === 2 && i >= wave - 2
              ? 1
              : i === 1 && r >= 3
                ? 2
                : i % 3 === 2
                  ? 1
                  : 0;
    const a = basic(
      i + FIELD,
      pos % COLS,
      1 - Math.floor(pos / COLS),
      Math.ceil([152, 123, 223, 122, 386][role] * scale),
    );
    a.name = enemies[role][0];
    a.role = role;
    a.row = role + 2;
    a.power = [14, 18, 12, 16, 25][role] * scale;
    a.range = [1.18, 3.5, 1.1, 1.28, 2.8][role];
    a.delay = [0.96, 1.25, 1.1, 0.88, 1.12][role];
    if (role === 3) a.speed = 3.5;
    if (r >= 8 && s.difficulty >= 1 && i === wave - 1) {
      a.role = 3;
      a.row = 5;
      a.speed = 3.5;
      a.name = '迂回突袭';
      a.range = 1.25;
      a.ward = 0.18 * a.max;
    }
    units.push(a);
  }
  return {
    units,
    time: 0,
    bond,
    finished: '',
    effects: [],
    relics: s.relics,
    kills: 0,
    hits: 0,
    casts: 0,
    pulse: 0,
    announce: 0,
    banner: '',
    next: bond.map((_, i) => 1.25 + i * 0.17),
  };
}
const dist = (a: Fighter, b: Fighter) => Math.hypot(a.x - b.x, a.y - b.y);
function ray(g: Arena, a: Fighter, b: Fighter, tag: string, color: string, big = false, bonus = false) {
  const ttl = bonus ? 0.74 : big ? 0.64 : 0.36;
  g.effects.push({ x: a.x, y: a.y, tx: b.x, ty: b.y, tag, color, ttl, duration: ttl, big, bonus });
  if (g.effects.length > 56) g.effects.shift();
}
function hit(g: Arena, a: Fighter, b: Fighter, amount: number, special = false) {
  if (b.hp <= 0) return;
  const damage = Math.max(1, Math.round(amount)),
    shield = Math.min(b.ward, damage);
  b.ward -= shield;
  b.hp = Math.max(0, b.hp - damage + shield);
  b.flash = 0.17;
  const bonus = !b.hp && b.bird === -1;
  if (bonus) g.kills++;
  if (special && a.bird >= 0 && g.relics.includes(6)) b.stun = Math.max(b.stun, 0.5);
  const hpDamage = Math.max(0, Math.round(damage - shield));
  const tint = bonus
    ? '#ffe17a'
    : !hpDamage
      ? '#98eaff'
      : b.bird === -1
        ? special
          ? '#ffd06c'
          : '#a5fff2'
        : '#ff9479';
  ray(g, a, b, bonus ? '+' + battlePoints(1) : !hpDamage ? '格挡' : '−' + hpDamage, tint, special, bonus);
  g.hits++;
}
function heal(g: Arena, a: Fighter, b: Fighter, n: number) {
  if (b.hp <= 0) return;
  const recovery = Math.min(Math.round(n), b.max - b.hp);
  if (recovery > 0) {
    b.hp += recovery;
    ray(g, a, b, '+' + recovery, '#7df0a0');
  }
}
function focus(a: Fighter, targets: Fighter[]) {
  const value = (t: Fighter) => {
    const d = dist(a, t);
    if (t.taunt > 0 && d <= 2.2) return -20 + d;
    if (a.strikes < 2 && ((a.bird >= 0 && a.role === 1) || (a.bird === -1 && a.role === 3)))
      return d + (t.bird === -1 ? t.y : -t.y) * 2.7;
    if (a.bird < 0 && a.role === 1 && d <= a.range) return -9 - t.y;
    return d;
  };
  return targets.reduce((best, t) => (value(t) < value(best) ? t : best));
}
const weakest = (all: Fighter[]) => all.reduce((best, t) => (t.hp / t.max < best.hp / best.max ? t : best));
function strike(g: Arena, a: Fighter, b: Fighter, foes: Fighter[], friends: Fighter[]) {
  const p = a.power,
    enemy = a.bird === -1;
  a.strikes++;
  a.clock++;
  a.cd = a.delay;
  const burst = a.clock >= (enemy && a.role === 4 ? 4 : 3);
  if (burst) {
    a.clock = 0;
    a.cast = 0.53;
  }
  if (enemy) {
    if (burst && a.role === 4) foes.forEach((v) => hit(g, a, v, p * 0.77, true));
    if (burst && a.role === 2) a.taunt = 1.5;
    hit(g, a, b, p * (burst ? 1.42 : 1));
    return;
  }
  const art = flock[a.bird];
  hit(g, a, b, p);
  if (g.bond[5] && a.strikes % 3 === 0) hit(g, a, b, p * 0.7 * g.bond[5]);
  if (!burst) return;
  g.casts++;
  const survivors = foes.filter((t) => t.hp > 0);
  const near = foes.filter((t) => dist(t, b) <= 1.55),
    other = foes.filter((t) => t !== b && t.hp > 0);
  switch (a.role) {
    case 0:
      a.ward += a.max * 0.18;
      a.taunt = 1.75;
      break;
    case 1:
      hit(g, a, weakest(survivors.length ? survivors : [b]), p * 1.6, true);
      break;
    case 2:
      for (let i = 0; i < 2; i++) hit(g, a, b, p * 0.85, true);
      break;
    case 3:
      heal(g, a, weakest(friends), p * 3.45);
      break;
    case 4:
      near.forEach((t) => {
        t.stun = Math.max(0.78, t.stun);
        hit(g, a, t, p * 0.85, true);
      });
      break;
    case 5:
      friends.forEach((t) => {
        t.haste = 1.55;
        heal(g, a, t, p * 0.5);
      });
      break;
  }
  switch (art.bonus) {
    case 0:
      b.stun = Math.max(1.25, b.stun);
      break;
    case 1:
      a.haste = 3;
      break;
    case 2:
      hit(g, a, b, p * 0.8, true);
      break;
    case 3:
      hit(g, a, b, p, true);
      break;
    case 4:
      if (other.length) hit(g, a, other.sort((u, v) => u.y - v.y)[0], p * 1.2, true);
      break;
    case 5:
      near.forEach((t) => (t.stun = Math.max(t.stun, 0.5)));
      break;
    case 6:
      a.ward += a.max * 0.15;
      break;
    case 7:
      b.y = Math.max(0, b.y - 0.7);
      b.stun = Math.max(b.stun, 0.32);
      break;
    case 8:
      friends.forEach((t) => {
        if (t !== a) t.clock += 0.45;
      });
      break;
    case 9:
      other.slice(0, 2).forEach((t) => hit(g, a, t, p * 0.65, true));
      break;
    case 10:
      weakest(friends).haste = 2.5;
      break;
    case 11:
      hit(g, a, b, p * (b.hp <= b.max * 0.38 ? 2.6 : 0.36), true);
      break;
  }
  if (g.bond[4]) foes.forEach((t) => hit(g, a, t, p * 0.15 * g.bond[4]));
}
export function stepArena(g: Arena, dt: number) {
  g.effects = g.effects.filter((f) => (f.ttl -= dt) > 0);
  if (g.finished) {
    for (const t of g.units) {
      t.flash = 0;
      t.cast = 0;
      t.cd = 0;
    }
    return;
  }
  g.time += dt;
  g.pulse += dt;
  const units = g.units.filter((t) => t.hp > 0);
  const friends = units.filter((t) => t.bird >= 0),
    enemies = units.filter((t) => t.bird === -1);
  if (!friends.length || !enemies.length || g.time >= 40) {
    g.finished = !enemies.length && friends.length ? 'won' : 'lost';
    return;
  }
  g.announce -= dt;
  for (let i = 0; i < g.bond.length; i++) {
    if (g.bond[i] < 2 || g.time < g.next[i] || g.announce > 0.32) continue;
    g.next[i] = g.time + (g.bond[i] >= 3 ? 3.5 : 6);
    g.banner = banners[i][1];
    g.announce = 1.15;
    g.casts++;
    const ace = friends.reduce((p, q) => (p.power > q.power ? p : q));
    const color = links[i][2];
    for (const t of friends) ray(g, ace, t, '✦', color, true);
    switch (i) {
      case 0:
        enemies.forEach((t) => {
          t.y = Math.max(0, t.y - 0.88);
          t.stun = 0.56;
        });
        friends.forEach((t) => (t.ward += t.max * 0.15));
        break;
      case 1: {
        const fallen = g.units.filter((t) => t.bird >= 0 && !t.hp).sort((a, b) => b.max - a.max)[0];
        if (fallen) {
          fallen.hp = Math.ceil(fallen.max * 0.68);
          ray(g, ace, fallen, '归队', color, true);
        } else friends.forEach((t) => heal(g, ace, t, 0.2 * t.max));
        break;
      }
      case 2:
        [...enemies]
          .sort((a, b) => b.hp - a.hp)
          .slice(0, 3)
          .forEach((t) => hit(g, ace, t, 2.5 * ace.power, true));
        break;
      case 3:
        friends.forEach((t) => {
          t.clock = 3;
          t.cd = 0;
          t.haste = 1;
        });
        break;
      case 4:
        enemies.forEach((t) => {
          t.stun = 1.5;
          hit(g, ace, t, ace.power * 0.82, true);
        });
        break;
      case 5:
        for (const t of friends) {
          const left = enemies.filter((u) => u.hp > 0);
          if (left.length) hit(g, t, weakest(left), 1.66 * t.power, true);
        }
        break;
    }
  }
  if (g.pulse >= 1) {
    g.pulse -= 1;
    const rate = 0.023 * g.bond[1] + (g.relics.includes(7) ? 0.02 : 0);
    if (rate) friends.forEach((t) => heal(g, t, t, t.max * rate));
  }
  for (const a of units) {
    a.flash = Math.max(0, a.flash - dt);
    a.cast -= dt;
    a.haste -= dt;
    a.taunt -= dt;
    a.stun -= dt;
    if (a.stun > 0 || a.hp <= 0) continue;
    const targets = (a.bird < 0 ? friends : enemies).filter((b) => b.hp > 0);
    if (!targets.length) continue;
    const target = focus(a, targets);
    a.cd -= dt * (a.haste > 0 ? 1.55 : 1);
    const d = dist(a, target);
    a.ax = (target.x - a.x) / Math.max(0.01, d);
    a.ay = (target.y - a.y) / Math.max(0.01, d);
    if (Math.abs(a.ax) > 0.18) a.facing = Math.sign(a.ax);
    if (d > a.range) {
      const k = Math.min(d - a.range + 0.05, a.speed * dt) / d;
      a.x += (target.x - a.x) * k;
      a.y += (target.y - a.y) * k;
    } else if (a.cd <= 0)
      strike(
        g,
        a,
        target,
        targets,
        (a.bird >= 0 ? friends : enemies).filter((b) => b.hp > 0),
      );
    for (const t of units) {
      if (a === t) continue;
      const len = dist(t, a);
      if (len < 0.73 && len > 0.00001) {
        const k = ((0.73 - len) * 0.18) / len;
        a.x += k * (a.x - t.x);
        a.y += k * (a.y - t.y);
      }
    }
    a.x = Math.min(5, Math.max(0, a.x));
    a.y = Math.min(3, Math.max(0, a.y));
  }
}
export function emptyMessage(s: Rookery) {
  return s.slots.some(Boolean)
    ? '请将候补放到下方两行'
    : '点商店中的小鸟招募，自动上阵至 ' + capacity(s) + ' 只';
}
