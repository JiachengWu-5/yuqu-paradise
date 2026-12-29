import { ARENA_ROWS, SLOT_COUNT, cellOf, deployedIds, readFormation, type Layout } from './board';
import {
  battlePoints,
  banners,
  links,
  capacity,
  coreIndex,
  commandBonus,
  commandTier,
  COLS,
  flock,
  jobs,
  strength,
  maxHealth,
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
  recoilX: number;
  recoilY: number;
  cast: number;
  strikes: number;
  clock: number;
};
export type StrikeKind = 'talon' | 'arrow' | 'magic' | 'enemy' | 'shield' | 'heal' | 'pact' | 'finisher';
export type Flash = {
  id: number;
  kind: StrikeKind;
  source: number;
  target: number;
  camp: number;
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
export type Commander = {
  slot: number;
  camp: number;
  tier: number;
  energy: number;
  auto: boolean;
  used: number;
  glow: number;
};
export type Charge = { count: number; goal: number; casts: number; flash: number; gain: number };
export type Arena = {
  layout: Layout;
  flight: Charge;
  stack: Charge;
  core: Commander | null;
  serial: number;
  shake: number;
  impact: number;
  invoking: boolean;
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
    recoilX: 0,
    recoilY: 0,
    cast: 0,
    strikes: 0,
    clock: 0,
  };
}
export function makeArena(s: Rookery): Arena {
  const units: Fighter[] = [];
  const different = synergy(s);
  const bond = different.map((n) => Math.floor(n / 2)),
    relic = (i: number) => Number(s.relics.includes(i));
  const layout = readFormation(s);
  for (const i of deployedIds(s)) {
    const t = s.slots[i];
    if (!t) continue;
    const b = flock[t.bird],
      job = jobs[b.job],
      p = strength(t.bird, t.rank);
    const cell = cellOf(i);
    const group = layout.piles.find((p) => p.includes(i));
    const spread = group ? (group.indexOf(i) - (group.length - 1) / 2) * 0.56 : 0;
    const edge = group ? (group.length - 1) * 0.28 : 0;
    const x = Math.max(edge, Math.min(COLS - 1 - edge, cell % COLS)) + spread;
    const a = basic(i, x, 2 + Math.floor(cell / COLS), maxHealth(b.job, p));
    a.bird = t.bird;
    a.name = b.name;
    a.role = b.job;
    a.rank = t.rank;
    a.ward = a.max * (0.18 * bond[0] + 0.22 * relic(0));
    a.power = job.power * p * (1 + 0.16 * bond[2] + 0.18 * relic(4));
    a.delay = job.delay / (1 + 0.17 * bond[3] + 0.2 * relic(8));
    if (group) a.power *= 1 + 0.08 * (group.length - 1);
    if (layout.members.includes(i)) {
      const large = layout.tier > 1;
      if (layout.kind === 'vee') a.power *= large ? 1.18 : 1.1;
      if (layout.kind === 'line') a.delay /= large ? 1.2 : 1.12;
      if (layout.kind === 'file') a.ward += a.max * (large ? 0.32 : 0.18);
    }
    a.range = job.reach;
    a.speed = b.job === 1 ? 3.9 : 1.92;
    a.clock = relic(1) * 2;
    units.push(a);
  }
  const r = s.round,
    boss = r % 4 === 0;
  const wave = Math.min(12, 2 + Math.ceil(r * 0.59) + Number(s.difficulty === 2 && r >= 8));
  const sizes = [3, 2, 4, 1, 5, 0, 6, 10, 9, 11, 8, 12];
  const late = Math.max(0, r - 5) / 7;
  const scale =
    (0.63 + r * 0.101 + Math.max(r - 5, 0) * 0.088) *
    [0.76, 1 + late * 0.23, 1.24 + late * 0.435][s.difficulty];
  // Give each side time to fire off the first combo before the wave ends.
  // Mid-run convoys get a little extra armor, independent of the player's build.
  const endurance = r < 3 ? 1.57 : boss && r < 12 ? 1.96 : 1.74;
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
      i + SLOT_COUNT,
      pos % COLS,
      1 - Math.floor(pos / COLS),
      Math.ceil([152, 123, 223, 122, 386][role] * scale * endurance),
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
  const slot = coreIndex(s);
  const camp = slot < 0 ? -1 : flock[s.slots[slot]!.bird].habitat;
  return {
    layout,
    flight: { count: 0, goal: layout.kind === 'file' ? 4 : 6, casts: 0, flash: 0, gain: 0 },
    stack: { count: 0, goal: 3, casts: 0, flash: 0, gain: 0 },
    serial: 0,
    shake: 0,
    impact: 0,
    invoking: false,
    core:
      slot < 0
        ? null
        : {
            slot,
            camp,
            tier: commandTier(different[camp]),
            energy: 60,
            auto: s.autoCore ?? true,
            used: 0,
            glow: 0,
          },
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
function ray(
  g: Arena,
  a: Fighter,
  b: Fighter,
  tag: string,
  color: string,
  big = false,
  bonus = false,
  kind: StrikeKind = 'pact',
) {
  const ttl = bonus ? 0.96 : big ? 0.8 : 0.62;
  const camp = g.invoking && g.core ? g.core.camp : a.bird < 0 ? -1 : flock[a.bird].habitat;
  g.effects.push({
    id: ++g.serial,
    source: a.key,
    target: b.key,
    kind: g.invoking && kind !== 'heal' ? 'finisher' : kind,
    camp,
    x: a.x,
    y: a.y,
    tx: b.x,
    ty: b.y,
    tag,
    color,
    ttl,
    duration: ttl,
    big,
    bonus,
  });
  if (g.effects.length > 56) g.effects.shift();
}
function hit(g: Arena, a: Fighter, b: Fighter, amount: number, special = false) {
  if (b.hp <= 0) return;
  const damage = Math.max(1, Math.round(amount)),
    shield = Math.min(b.ward, damage);
  b.ward -= shield;
  b.hp = Math.max(0, b.hp - damage + shield);
  b.flash = special ? 0.25 : 0.16;
  const amountBack = special ? 14 : 8;
  const distance = Math.max(0.2, dist(a, b));
  b.recoilX = ((b.x - a.x) / distance) * amountBack;
  b.recoilY = ((b.y - a.y) / distance) * amountBack;
  const bonus = !b.hp && b.bird === -1;
  if (bonus) {
    g.kills++;
    g.shake = Math.max(g.shake, b.role === 4 ? 0.24 : 0.105);
  }
  if (a.bird >= 0 && special) g.impact = Math.max(g.impact, 0.12);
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
  const kind: StrikeKind = !hpDamage
    ? 'shield'
    : a.bird < 0
      ? 'enemy'
      : a.role <= 1
        ? 'talon'
        : a.role === 2
          ? 'arrow'
          : 'magic';
  ray(
    g,
    a,
    b,
    bonus ? '+' + battlePoints(1) : !hpDamage ? '格挡' : '−' + hpDamage,
    tint,
    special,
    bonus,
    kind,
  );
  g.hits++;
}
function heal(g: Arena, a: Fighter, b: Fighter, n: number) {
  if (b.hp <= 0) return;
  const recovery = Math.min(Math.round(n), b.max - b.hp);
  if (recovery > 0) {
    b.hp += recovery;
    ray(g, a, b, '+' + Math.round(recovery), '#7df0a0', false, false, 'heal');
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
// The HUD and combat loop must agree on who can act. A bird stacked under
// a formation leader cannot count as the last remaining wing.
export function relayState(g: Arena, channel: 'flight' | 'stack') {
  const flight = channel === 'flight',
    p = g.layout;
  const leader = g.units.find((t) => t.key === (flight ? p.leader : p.stackLead));
  const keys = flight ? p.members : p.group;
  const standing = g.units.filter((t) => t.hp > 0 && keys.includes(t.key));
  const support = standing.filter(
    (t) => t !== leader && (!flight || !leader || cellOf(t.key) !== cellOf(leader.key)),
  );
  const lost = !leader || leader.hp <= 0 || !support.length;
  const frozen = !lost && (leader.stun > 0 || !support.some((t) => t.stun <= 0));
  return { leader, standing, status: lost ? '失联' : frozen ? '冰封' : '' };
}
// Only basic attacks build these charges. Follow-up arrows, skills and
// damage ticks cannot recursively charge themselves.
function teamwork(g: Arena, a: Fighter, b: Fighter, foes: Fighter[]) {
  const line = g.layout;
  const charge = (meter: Charge) => {
    if (++meter.count < meter.goal) return false;
    meter.count = 0;
    meter.casts++;
    meter.flash = 0.86;
    meter.gain = 0;
    if (g.core && captain(g)!.hp > 0) {
      meter.gain = Math.floor(Math.min(8, 100 - g.core.energy));
      g.core.energy = Math.min(100, g.core.energy + 8);
    }
    return true;
  };
  const track = (who: Fighter, ratio: number) => {
    const alive = foes.filter((t) => t.hp > 0);
    if (!alive.length) return;
    const target = b.hp > 0 ? b : weakest(alive);
    hit(g, who, target, who.power * ratio, true);
  };
  if (line.members.includes(a.key)) {
    const { leader, standing: wing, status } = relayState(g, 'flight');
    if (leader && !status && charge(g.flight)) {
      const large = line.tier === 2;
      switch (line.kind) {
        case 'vee':
          // One arrow per occupied wing square, independent of stack height.
          for (const cell of line.cells.slice(1)) {
            const bird = wing.find((t) => cellOf(t.key) === cell && t.stun <= 0);
            if (bird) track(bird, 0.56);
          }
          break;
        case 'line':
          for (const t of wing) {
            t.haste = Math.max(t.haste, large ? 1.02 : 0.78);
            ray(g, leader, t, '↑', '#e9ff95', false, false, 'pact');
          }
          break;
        case 'file':
          for (const t of wing) {
            const extra = Math.max(0, Math.min(t.max * 0.48 - t.ward, t.max * (large ? 0.1 : 0.075)));
            t.ward += extra;
            if (extra > 0) ray(g, leader, t, '盾 +' + Math.ceil(extra), '#85e6ff', false, false, 'pact');
          }
          break;
      }
    }
  }
  if (line.group.includes(a.key)) {
    const { leader: chief, standing, status } = relayState(g, 'stack');
    if (chief && !status && charge(g.stack)) {
      for (const t of standing) if (t.stun <= 0) track(t, t === chief ? 0.72 : 0.42);
      g.shake = Math.max(g.shake, 0.086);
    }
  }
}
function strike(g: Arena, a: Fighter, b: Fighter, foes: Fighter[], friends: Fighter[]) {
  const p = a.power,
    enemy = a.bird === -1;
  a.strikes++;
  if (g.core?.slot === a.key) g.core.energy = Math.min(100, g.core.energy + 8);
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
  teamwork(g, a, b, foes);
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
export const captain = (g: Arena) => g.core && g.units.find((t) => t.key === g.core!.slot);
export function canCommand(g: Arena) {
  const a = captain(g);
  return !!(
    g.core &&
    a &&
    a.hp > 0 &&
    a.stun <= 0 &&
    g.core.energy >= 100 &&
    !g.finished &&
    g.units.some((t) => t.bird < 0 && t.hp > 0)
  );
}

export function command(g: Arena) {
  if (!canCommand(g)) return false;
  const c = g.core!;
  const a = captain(g)!;
  const allies = g.units.filter((t) => t.bird >= 0 && t.hp > 0);
  const foes = g.units.filter((t) => t.bird < 0 && t.hp > 0);
  const tier = c.tier;
  const power = 18 * strength(a.bird, a.rank) * (1 + commandBonus(tier * 2) / 100);
  c.energy = 0;
  c.used++;
  c.glow = 1.22;
  g.invoking = true;
  g.shake = 0.21;
  g.casts++;
  a.cast = 0.7;
  const aura = (t: Fighter, text: string) => ray(g, a, t, text, links[c.camp][2], true, false, 'pact');
  const guard = (t: Fighter, n: number) => {
    t.ward += Math.round(n);
    aura(t, '盾 +' + Math.round(n));
  };
  switch (c.camp) {
    case 0:
      for (const t of allies) guard(t, power * 1.38);
      for (const t of foes) {
        t.y = Math.max(0, t.y - 0.55);
        t.stun = Math.max(t.stun, 0.42);
        hit(g, a, t, power * 0.55, true);
      }
      break;
    case 1: {
      const low = weakest(allies);
      for (const t of allies) {
        t.stun = 0;
        heal(g, a, t, power * 1.7);
      }
      guard(low, power * 2.45);
      break;
    }
    case 2: {
      const mark = foes.reduce((x, y) => (x.hp > y.hp ? x : y));
      for (const t of foes) {
        if (dist(t, mark) <= 1.72) hit(g, a, t, power * (t === mark ? 4.1 : 1.3), true);
      }
      break;
    }
    case 3:
      for (const t of allies) {
        t.haste = Math.max(t.haste, 1.25 + 0.35 * tier + 0.28 * (a.rank - 1));
        t.clock = Math.max(2, t.clock + 1);
        t.cd = Math.min(0.12, t.cd);
        aura(t, '和鸣');
      }
      hit(g, a, weakest(foes), power * 1.2, true);
      break;
    case 4:
      for (const t of foes) {
        t.stun = Math.max(t.stun, 0.92 + 0.16 * tier);
        hit(g, a, t, power * 0.92, true);
      }
      break;
    case 5:
      for (let i = 0; i < 4 + tier; i++) {
        const living = foes.filter((t) => t.hp > 0);
        if (!living.length) break;
        hit(g, a, weakest(living), power * 0.84, true);
      }
      break;
  }
  g.invoking = false;
  return true;
}

export function stepArena(g: Arena, dt: number) {
  g.flight.flash = Math.max(0, g.flight.flash - dt);
  g.stack.flash = Math.max(0, g.stack.flash - dt);
  g.shake = Math.max(0, g.shake - dt);
  g.impact = Math.max(0, g.impact - dt);
  if (g.core) g.core.glow = Math.max(0, g.core.glow - dt);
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
  if (g.core) {
    const a = captain(g)!;
    if (a.hp > 0) {
      g.core.energy = Math.min(100, g.core.energy + (12 + g.core.tier * 1.6 + (a.rank - 1) * 1.5) * dt);
      if (g.core.auto && g.core.energy >= 100) command(g);
    }
  }
  g.announce -= dt;
  for (let i = 0; i < g.bond.length; i++) {
    if (g.bond[i] < 2 || g.time < g.next[i] || g.announce > 0.32) continue;
    g.next[i] = g.time + (g.bond[i] >= 3 ? 3.5 : 6);
    g.banner = banners[i][1];
    g.announce = 1.15;
    g.casts++;
    const ace =
      friends.find((t) => t.key === g.core?.slot && g.core.camp === i) ??
      friends.filter((t) => flock[t.bird].habitat === i).sort((a, b) => b.power - a.power)[0] ??
      friends[0];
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
    a.x = Math.min(COLS - 1, Math.max(0, a.x));
    a.y = Math.min(ARENA_ROWS - 1, Math.max(0, a.y));
  }
}
export function emptyMessage(s: Rookery) {
  return s.slots.some(Boolean)
    ? '请将候补拖到下方三排'
    : '先选一只核心，或在商店查看并招募小鸟，上阵上限 ' + capacity(s) + ' 只';
}
