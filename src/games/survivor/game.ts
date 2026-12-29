import { TAU } from '../arcade/core';
import { birdArts } from '../birds/skills';
import {
  ALT_LEVEL,
  COUNT,
  PASSIVE,
  PRIMARY_LEVEL,
  arsenal,
  canTrack,
  combos,
  crossed,
  draft,
  linked,
  linksOf,
  openingFor,
  owned,
  routeName,
  weaponName,
  weaponSlots,
  type Selection,
} from './loadout';
import { advanceFields, castWeapon } from './weapons';
import { powers, type Field } from './field';
import { spike } from './special';
import { cageSpot, collectSupplies, freeBird, onDefeat, randomCage, rescueHint, type Drop } from './rescue';

export type Pt = { x: number; y: number };
export type Foe = Pt & {
  id: number;
  kind: number;
  hp: number;
  max: number;
  radius: number;
  speed: number;
  ice: number;
  flash: number;
  cd: number;
  orb: number;
  kx: number;
  ky: number;
};
export type Bolt = Pt & {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  age: number;
  life: number;
  power: number;
  radius: number;
  hits: number[];
  limit: number;
  type: number;
  weapon: number;
};
type Pickup = Pt & { xp: number; kind: number; target: boolean };
export type Shine = Pt & {
  tx: number;
  ty: number;
  radius: number;
  life: number;
  time: number;
  color: string;
  tag: string;
  kind: string;
};
export type Trap = Pt & { life: number; radius: number };
export type Sweep = Pt & { a: number; life: number; lanes: number; width: number };
export const sweepOffsets = [0, 128, -128];
export const sweepWarning = 1.32;
export function inSweep(t: Sweep, p: Pt) {
  const x = (p.x - t.x) * Math.cos(t.a) + (p.y - t.y) * Math.sin(t.a);
  return sweepOffsets.some((offset, i) => i < t.lanes && Math.abs(x - offset) <= t.width);
}
export type Signals =
  | 'hurt'
  | 'strike'
  | 'pop'
  | 'elite'
  | 'wing'
  | 'level'
  | 'super'
  | 'pick'
  | 'arrival'
  | 'link'
  | 'loot'
  | 'secret';
const d2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const timeLabel = (value: number) =>
  Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0');
const add = (p: Pt, a: number, r: number) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
const slots = () => Array<number>(COUNT).fill(0);

export class Survival {
  stage: 'playing' | 'choice' | 'win' | 'loss' = 'playing';
  enemies: Foe[] = [];
  bolts: Bolt[] = [];
  pickups: Pickup[] = [];
  effects: Shine[] = [];
  traps: Trap[] = [];
  fields: Field[] = [];
  drops: Drop[] = [];
  lootCount = 0;
  dropAt = 7;
  double = 0;
  pressure = 0;
  reviewAt = 5;
  priorKills = 0;
  priorSpawns = 0;
  flankAt = 0;
  nextSweep = 0;
  sweep: Sweep | null = null;
  hp = 100;
  shield = 0;
  immune = 0;
  slow = 0;
  score = 0;
  kills = 0;
  xp = 0;
  level = 1;
  time = 0;
  x = 0;
  y = 0;
  streak = 0;
  peak = 0;
  expiry = 0;
  freeze = 0;
  haste = 0;
  boost = 0;
  extra = 0;
  aim = 0;
  px = 0;
  py = -1;
  spawnIn = 0;
  captainIn = 5.2;
  healIn = 5;
  orbAngle = 0;
  swift = 0;
  seedId = 0;
  eliteIn = 25;
  netIn = 26;
  cageIn = 12;
  cage: (Pt & { bird: number }) | null = null;
  rescueCombo: { area: number; birds: number[]; until: number } | null = null;
  bossMade = false;
  bossDead = false;
  rescued: number[] = [];
  nextEcho = 0;
  banner = '';
  notice = 0;
  shake = 0;
  rerolls = 3;
  options: Selection[] = [];
  levels = Array<number>(COUNT * 2).fill(0);
  cd = slots();
  mastery = slots();
  repeats = slots();
  damage = slots();
  focus = -1;
  moving = false;
  opened: number;
  team: number[];
  art: (typeof birdArts)[number];
  random: () => number;
  randomState = 0;
  constructor(
    public leader: number,
    public difficulty = 1,
    public duration = 180,
    random?: () => number,
    public event: (kind: Signals, value: number) => void = () => {},
    startingWeapon = openingFor(leader),
  ) {
    this.flankAt = this.duration * 0.64;
    this.nextSweep = this.duration * 0.61;
    this.randomState = random ? 0 : Math.floor(Math.random() * 0x100000000);
    this.random =
      random ??
      (() => {
        this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
        return this.randomState / 0x100000000;
      });
    this.art = birdArts[leader];
    this.opened = arsenal[startingWeapon] ? startingWeapon : openingFor(leader);
    this.levels[this.opened] = 1;
    this.team = this.formTeam();
    this.speak(this.art.name + ' · ' + arsenal[this.opened].name + '出击');
    for (let n = 0; n < 5; n++) this.spawn(1, 128 + n * 26);
  }
  get limit() {
    return weaponSlots(this.duration, this.time);
  }
  get need() {
    return Math.round(10 + 4.5 * this.level + this.level * this.level * 0.213);
  }
  get progress() {
    return Math.min(1, this.time / this.duration);
  }
  passive(index: number) {
    return this.levels[PASSIVE + index];
  }
  get range() {
    return 1 + 0.18 * this.passive(1);
  }
  get superCount() {
    return owned(this.levels).filter((w) => this.levels[w] >= PRIMARY_LEVEL).length;
  }
  get speed() {
    return 139 * (this.slow > 0 ? 0.45 : 1) * (1 + 0.13 * this.passive(4));
  }
  get birdCount() {
    const lv = this.levels[2];
    return lv ? Math.min(5, lv) + 1 + Number(this.art.base === 10) + (lv === PRIMARY_LEVEL ? 3 : 0) : 0;
  }
  // Ten companions can accompany a full orbit. Rescues take the front spots
  // once, even if the species was already part of the starting formation.
  formTeam() {
    const reserve = Array.from({ length: 10 }, (_, i) => (this.leader + 11 + i * 7) % birdArts.length);
    return [...new Set([this.leader, ...this.rescued.slice().reverse(), ...reserve])].slice(0, 11);
  }
  get boss() {
    return this.enemies.find((t) => t.kind === 4 && t.hp > 0);
  }
  get factor() {
    return this.duration > 200 ? 1 + this.progress * 0.72 : 1;
  }
  get finished() {
    return this.stage === 'loss' || this.stage === 'win';
  }
  speak(text: string, duration = 1.65) {
    if (duration < 2 && this.notice > duration) return;
    this.banner = text;
    this.notice = duration;
  }
  shine(kind: string, p: Pt, radius: number, color: string, life: number, tag = '', dest: Pt = p) {
    if (this.effects.length >= 105) this.effects.shift();
    this.effects.push({ kind, x: p.x, y: p.y, tx: dest.x, ty: dest.y, radius, color, life, time: life, tag });
  }
  spawn(kind: number, distance = 298) {
    const a = this.random() * TAU;
    const pos = add(this, a, distance);
    const hpMult =
      (1 + this.progress * 3.5 + this.progress ** 3 * (5 + this.difficulty * 2.25)) *
      this.factor *
      [0.76, 1, 1.19][this.difficulty];
    // Tougher reinforcements never refill an enemy's health mid-fight.
    const surge = this.duration === 360 && this.difficulty > 0 ? 1.34 : 1;
    const threat = 1 + this.pressure * surge * (kind === 4 ? 1.94 : kind === 5 ? 1.16 : 0.48);
    const hp = Math.round([0, 11, 7, 17, 535, 104][kind] * hpMult * threat);
    const enemy: Foe = {
      ...pos,
      id: this.seedId++,
      kind,
      hp,
      max: hp,
      radius: [0, 11, 9, 15, 36, 24][kind],
      speed: [0, 47, 88, 39, 56, 61][kind] * (1 + this.progress * 0.66 + this.pressure * 0.13),
      ice: 0,
      flash: 0,
      cd: 0.5 + this.random() * 2,
      orb: 0,
      kx: 0,
      ky: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }
  hurt(e: Foe, power: number, push = 0, ice = 0, weapon = -1, forceCrit = false) {
    if (e.hp <= 0) return;
    const big = e.kind >= 4;
    const critical = forceCrit || (this.passive(8) > 0 && this.random() < 0.14 * this.passive(8));
    let n = power * (1 + 0.18 * this.passive(0)) * (this.boost > 0 ? 1.36 : 1);
    if (big) n *= (this.art.base === 11 ? 1.55 : 1) * (1 + 0.28 * this.passive(9));
    if (e.ice > 0 && this.levels[5] === PRIMARY_LEVEL) n *= 1.28;
    if (this.streak >= 10) n *= 1 + 0.14 * this.passive(6);
    if (this.passive(7) && d2(e, this) > 120 ** 2) n *= 1 + 0.25 * this.passive(7);
    if (this.mastery[weapon] >= 2) n *= 1.25;
    if (e.hp < 0.3 * e.max) n *= 1 + this.passive(13) * 0.4;
    if (this.moving) n *= 1 + this.passive(14) * 0.14;
    if (e.ice > 0 || this.freeze > 0) n *= 1 + this.passive(15) * 0.24;
    if (this.passive(17) && d2(e, this) < 100 ** 2) n *= 1 + this.passive(17) * 0.22;
    if (e.hp === e.max) n *= 1 + this.passive(18) * 0.4;
    if (this.passive(20)) n *= 1 + Math.min(10, this.rescued.length) * 0.02 * this.passive(20);
    n *= 1 + this.passive(22) * 0.25;
    if (critical) n *= 2;
    n = Math.max(1, Math.round(n));
    if (weapon >= 0) this.damage[weapon] += Math.min(e.hp, n);
    e.flash = 0.09;
    e.hp -= n;
    e.ice = Math.max(e.ice, ice * (big ? 0.35 : 1));
    if (push) {
      const k = (push * (big ? 0.22 : 1)) / Math.max(1, Math.sqrt(d2(e, this)));
      e.kx = (e.x - this.x) * k;
      e.ky = (e.y - this.y) * k;
    }
    if (big || this.effects.length < (critical ? 38 : 22))
      this.shine(
        'text',
        e,
        critical ? 15 : 11,
        critical ? '#ffb27a' : n >= 30 ? '#ffec87' : '#fff8e6',
        0.38,
        String(n) + (critical ? '!' : ''),
      );
    if (e.hp > 0) return;
    this.kills++;
    if (this.kills % 40 === 0) this.hp = Math.min(100, this.hp + this.passive(19) * 4);
    this.streak++;
    this.peak = Math.max(this.peak, this.streak);
    this.expiry = 2.4;
    const chain = this.streak % 10 === 0 ? Math.min(500, this.streak * 5) : 0;
    const gain = ((big ? 200 : 10) + Math.min(18, this.streak) + chain) * (this.double > 0 ? 2 : 1);
    this.score += gain;
    if (big || chain || this.streak <= 3)
      this.shine('text', { x: e.x, y: e.y - 21 }, big || chain ? 20 : 14, '#ffdb68', 0.72, '+' + gain);
    this.shine('burst', e, e.radius * 1.6, big ? '#fff585' : '#ffb654', big ? 0.44 : 0.25);
    this.event(big ? 'elite' : 'pop', this.streak);
    if (e.kind === 4) {
      this.bossDead = true;
      this.sweep = null;
      this.speak('指挥机已击落', 2.3);
      this.shake = 0.5;
    }
    if (big) {
      this.pickups.forEach((t) => (t.target = true));
      this.pickups.push({ x: e.x, y: e.y, xp: 0, kind: 1, target: true });
    }
    onDefeat(this, e, big);
    const newXp = big ? 25 : 3;
    if (this.pickups.length > 155) {
      const old = this.pickups.shift()!;
      this.pickups[0].xp += old.xp;
    }
    this.pickups.push({ x: e.x, y: e.y, xp: newXp, kind: 0, target: big });
  }
  private injured(amount: number) {
    if (this.immune > 0) return;
    this.immune = 0.81 + this.passive(12) * 0.3;
    const hit = Math.max(
      1,
      Math.round(amount * [0.72, 1, 1.3][this.difficulty] * (1 - 0.14 * this.passive(2))),
    );
    this.hp = Math.max(0, this.hp - Math.max(0, hit - this.shield));
    this.shield = Math.max(0, this.shield - hit);
    this.shake = 0.2;
    this.shine('text', this, 17, '#ffa685', 0.56, '−' + hit);
    this.event('hurt', hit);
    if (this.hp <= 0) this.stage = 'loss';
    else if (this.levels[12]) {
      spike(this, true);
      if (crossed(this.levels, 1)) castWeapon(this, 1, this.levels[1]);
    }
  }
  nearest(p: Pt, avoid?: number[], wounded = false) {
    let target: Foe | undefined,
      best = Infinity;
    for (const t of this.enemies) {
      if (t.hp <= 0 || avoid?.includes(t.id)) continue;
      const v = d2(p, t) + (wounded && t.hp === t.max ? 2e6 : 0);
      if (v < best) {
        target = t;
        best = v;
      }
    }
    return target;
  }
  strongest() {
    let strongest: Foe | undefined;
    for (const t of this.enemies) {
      if (t.hp > 0 && (!strongest || t.hp > strongest.hp)) strongest = t;
    }
    return strongest;
  }
  dart(a: number, amount: number, limit = 1, type = 0, origin: Pt = this, weapon = 0) {
    const speed = type === 4 ? 342 : type === 8 || type === 13 ? 286 : type === 9 || type === 10 ? 365 : 414;
    if (this.bolts.length > 158) this.bolts.shift();
    this.bolts.push({
      x: origin.x,
      y: origin.y,
      x0: origin.x,
      y0: origin.y,
      dx: Math.cos(a) * speed,
      dy: Math.sin(a) * speed,
      age: 0,
      life: type === 4 ? 1.18 : type === 9 || type === 10 ? 0.66 : 1.35,
      power: amount,
      radius: (type === 4 || type === 7 ? 8 : type === 13 ? 11 : type >= 8 ? 6 : 4) * this.range,
      hits: [],
      type,
      weapon,
      limit: limit + Number(this.art.base === 4) + Number(this.extra > 0) + this.passive(16),
    });
  }
  ring(p: Pt, r: number, amount: number, kind = 1, ice = kind === 5 ? 0.91 : 0) {
    this.shine('ring', p, r, arsenal[kind].color, 0.34);
    for (const t of this.enemies) {
      if (d2(p, t) < (r + t.radius) ** 2)
        this.hurt(t, amount, kind === 1 ? (this.art.base === 7 ? 255 : 136) : 40, ice, kind);
    }
  }
  chain(n: number, power: number, superior: boolean, origin?: Pt) {
    let p: Pt = origin ?? this;
    const avoid: number[] = [];
    for (let k = 0; k < n; k++) {
      const t = k === 0 && !origin ? (this.boss ?? this.nearest(p)) : this.nearest(p, avoid);
      if (!t) break;
      avoid.push(t.id);
      this.shine('arc', p, 2, '#e1c5ff', 0.25, '', t);
      const cold = linked(this.levels, 3);
      this.hurt(
        t,
        power * (cold && (t.ice > 0 || this.freeze > 0) ? 2 : 1),
        12,
        superior || cold ? 0.65 : 0,
        3,
      );
      p = t;
    }
    if (crossed(this.levels, 3) && p !== this) {
      for (const side of [-1, 1]) this.dart(this.aim + side, power * 0.46, 2, 8, p, 13);
    }
  }
  companion(i: number) {
    if (this.levels[2] === ALT_LEVEL) {
      const forward = this.aim;
      const rank = Math.floor(i / 2) + 1;
      const p = add(this, forward + (i % 2 ? 2.5 : -2.5), (24 + rank * 21) * this.range);
      return { ...p, a: forward, id: this.team[i + 1] };
    }
    const inner = this.levels[2] === PRIMARY_LEVEL && i % 2 === 1;
    const a = this.orbAngle * (inner ? -1 : 1) + (i * TAU) / this.birdCount;
    return { ...add(this, a, (inner ? 42 : 68) * this.range), a, id: this.team[i + 1] };
  }
  call(id: number) {
    const art = birdArts[id],
      base = art.base;
    const amount = 16 + this.level * 2;
    this.speak(art.name + ' · ' + art.skill);
    this.event('wing', id);
    if (base === 0) this.freeze = Math.max(this.freeze, 1.6);
    else if (base === 1) this.haste = Math.max(this.haste, 3);
    else if (base === 2)
      this.levels.slice(0, COUNT).forEach((lv, i) => {
        if (lv) castWeapon(this, i, lv, true);
      });
    else if (base === 3) castWeapon(this, 4, 4);
    else if (base === 4) this.extra = Math.max(this.extra, 4);
    else if (base === 5) castWeapon(this, 5, 3);
    else if (base === 6) this.shield = Math.min(45, this.shield + 12);
    else if (base === 7) this.ring(this, 153, amount * 1.5);
    else if (base === 8) this.pickups.forEach((k) => (k.target = true));
    else if (base === 9) for (let i = 0; i < 18; i++) this.dart((TAU * i) / 18, amount, 3);
    else if (base === 10) this.cd.fill(0);
    else this.chain(4, amount * 1.65, false);
    switch (art.accent) {
      case 'frost':
        this.freeze = Math.max(this.freeze, 1);
        break;
      case 'haste':
        this.haste = Math.max(this.haste, 2);
        break;
      case 'guard':
        this.immune = Math.max(this.immune, 1.25);
        break;
      case 'piercing':
        this.extra = Math.max(this.extra, 4);
        break;
      case 'wings':
        castWeapon(this, 0, 3);
        break;
      case 'blast':
        this.chain(1, amount * 4, false);
        break;
      case 'wave':
        this.ring(this, 149, amount * 0.65);
        break;
      case 'pulse':
        this.ring(this, 360, amount * 0.62);
        break;
      case 'spark':
        this.chain(6, amount, false);
        break;
      case 'focus':
        this.boost = Math.max(this.boost, 4);
        break;
      case 'rain':
        for (let i = 0; i < 7; i++) this.dart((i - 3) * 0.16 + this.aim, amount, 4);
        break;
      case 'relay':
        this.cd.fill(0);
        break;
    }
    this.shine('ring', this, 104, art.color, 0.45);
  }
  private updateAttacks(dt: number) {
    this.orbAngle += dt * (2.85 + this.levels[2] * 0.37);
    const rate = (this.haste > 0 ? 1.76 : 1) / (1 - 0.11 * this.passive(3));
    for (let i = 0; i < COUNT; i++) {
      const lv = this.levels[i];
      if (!lv) continue;
      if (this.repeats[i] > 0 && (this.repeats[i] -= dt) <= 0) {
        this.repeats[i] = 0;
        castWeapon(this, i, lv, true);
      }
      this.cd[i] = Math.max(-1, this.cd[i] - dt * rate);
      if (this.cd[i] <= 0 && this.enemies.length) {
        if (
          i === 1 &&
          lv !== ALT_LEVEL &&
          !this.enemies.some((t) => t.hp > 0 && d2(t, this) < ((73 + lv * 14) * this.range + t.radius) ** 2)
        )
          continue;
        const faster = (this.mastery[i] ? 0.85 : 1) * (1 + this.passive(22) * 0.1);
        this.cd[i] = arsenal[i].interval * (1 - (Math.min(lv, 5) - 1) * 0.067) * faster;
        castWeapon(this, i, lv);
        if (this.mastery[i] === 3) this.repeats[i] = 0.12;
        if (i !== 2 || lv >= PRIMARY_LEVEL) this.event('strike', i);
      }
    }
    advanceFields(this, dt);
    if (this.nextEcho > 0 && (this.nextEcho -= dt) <= 0) this.ring(this, 193 * this.range, 52);
    for (let i = 0; i < this.birdCount; i++) {
      const orb = this.companion(i);
      for (const e of this.enemies)
        if (e.orb <= 0 && d2(e, orb) < (e.radius + 17 * this.range) ** 2) {
          e.orb = 0.24;
          this.hurt(e, 15 * powers[Math.min(5, this.levels[2]) - 1], 72, 0, 2);
        }
    }
    for (const b of this.bolts) {
      b.age += dt;
      if (b.type === 4 && b.age > 0.56) {
        const a = Math.atan2(this.y - b.y, this.x - b.x);
        b.dx = 375 * Math.cos(a);
        b.dy = 375 * Math.sin(a);
        if (d2(b, this) < 144) {
          b.life = 0;
          if (this.levels[4] === 5) this.ring(this, 97, 12, 4);
          continue;
        }
      }
      if (b.type === 8 || b.type === 13) {
        const to = this.nearest(b, b.hits, true);
        if (to) {
          const a = Math.atan2(to.y - b.y, to.x - b.x);
          const speed = Math.min(510, 268 + 260 * b.age);
          b.dx = speed * Math.cos(a);
          b.dy = speed * Math.sin(a);
        }
      }
      b.x += dt * b.dx;
      b.y += dt * b.dy;
      for (const e of this.enemies) {
        if (e.hp <= 0 || d2(e, b) > (e.radius + b.radius) ** 2 || b.hits.includes(e.id)) continue;
        b.hits.push(e.id);
        this.hurt(e, b.power, 35, b.type === 10 ? 0.76 : 0, b.weapon);
        if (b.type === 13) this.ring(e, 73 * this.range, b.power * 0.62, 13);
        if ((b.type === 8 || b.type === 13) && linked(this.levels, 18))
          this.hurt(e, 0.55 * b.power, 0, 0, 18);
        if (b.hits.length >= b.limit) {
          b.life = 0;
          break;
        }
        if (b.type === 6 || b.type === 7) {
          const to = this.nearest(e, b.hits);
          if (to) {
            const a = Math.atan2(to.y - b.y, to.x - b.x);
            b.dx = 435 * Math.cos(a);
            b.dy = 435 * Math.sin(a);
          }
        }
      }
      if (b.type === 9 && b.age >= b.life && this.levels[19] === PRIMARY_LEVEL)
        this.ring(b, 56 * this.range, b.power * 0.52, 19);
    }
    this.bolts = this.bolts.filter((b) => b.age < b.life);
  }
  private moveEnemies(dt: number) {
    if (this.freeze > 0) return;
    if (this.sweep && (this.sweep.life -= dt) <= 0) {
      if (inSweep(this.sweep, this) && this.immune <= 0) {
        this.slow = 0.82;
        this.injured(16);
      } else {
        this.score += 120;
        this.shine('text', this, 15, '#beffb3', 0.65, '避网 +120');
      }
      this.sweep = null;
    }
    for (const t of this.traps) {
      t.life -= dt;
      if (t.life > 0) continue;
      this.shine('ring', t, t.radius, '#ff9563', 0.36);
      if (d2(t, this) < t.radius ** 2 && this.immune <= 0) {
        this.slow = 1.55;
        this.injured(12);
      }
    }
    this.traps = this.traps.filter((t) => t.life > 0);
    const lureNest = crossed(this.levels, 11);
    const lures = this.fields.filter((f) => f.kind === 'shade' || (lureNest && f.kind === 'nest'));
    for (const t of this.enemies) {
      t.orb -= dt;
      t.flash -= dt;
      t.ice -= dt;
      if (t.hp <= 0 || t.ice > 0) continue;
      const d = Math.sqrt(d2(t, this));
      const a = Math.atan2(this.y - t.y, this.x - t.x);
      if (d > 530) {
        Object.assign(t, add(this, a + ((t.id % 6) - 3) * 0.4, 338));
        continue;
      }
      let angle = a;
      if (t.kind <= 2) {
        let best = Infinity;
        for (const f of lures) {
          const dist = d2(t, f);
          if (
            dist < best &&
            dist < (f.kind === 'nest' ? 139 : f.radius * (f.form === PRIMARY_LEVEL ? 1.85 : 1.38)) ** 2
          ) {
            best = dist;
            angle = Math.atan2(f.y - t.y, f.x - t.x);
          }
        }
      }
      if (t.kind === 2) angle += 0.33 * Math.sin(4 * this.time + t.id);
      if (t.kind === 3 || t.kind === 4 || t.kind === 5) {
        if (d < (t.kind === 4 ? 96 : 142)) angle += Math.PI * 0.525;
        t.cd -= dt;
        if (t.cd < 0 && d < 330 && this.traps.length < 7) {
          t.cd = t.kind === 4 ? 1.85 : t.kind === 5 ? 2.75 : 4.6;
          this.traps.push({
            ...add(this, this.aim, t.kind === 4 ? 32 : 12),
            life: 1.2,
            radius: t.kind === 4 ? 66 : 43,
          });
          if (t.kind === 4)
            for (const off of [-1, 1])
              this.traps.push({ ...add(this, this.aim + off * 1.35, 104), life: 1.37, radius: 40 });
        }
      }
      t.x += (Math.cos(angle) * t.speed + t.kx) * dt;
      t.y += (Math.sin(angle) * t.speed + t.ky) * dt;
      t.kx *= Math.exp(-7 * dt);
      t.ky *= Math.exp(-7 * dt);
      if (d < t.radius + 10) {
        this.injured(t.kind === 4 ? 23 : t.kind === 2 ? 9 : 13);
        t.kx = -Math.cos(a) * 245;
        t.ky = -Math.sin(a) * 245;
      }
    }
  }
  private collect(dt: number) {
    const range = 98 * (1 + 0.45 * this.passive(5));
    for (const t of this.pickups) {
      const d = Math.sqrt(d2(t, this));
      if (d < range) t.target = true;
      if (!t.target) continue;
      if (d < 15 || d > 960) {
        if (t.kind === 1) this.hp = Math.min(100, this.hp + [18, 14, 10][this.difficulty]);
        this.xp += t.xp * ((this.art.base === 8 ? 1.22 : 1) + 0.14 * this.passive(10));
        this.score += t.xp;
        t.kind = -1;
        this.event('pick', t.xp);
      } else {
        const k = Math.min(1, (dt * (300 + d * 3.1)) / d);
        t.x += (this.x - t.x) * k;
        t.y += (this.y - t.y) * k;
      }
    }
    this.pickups = this.pickups.filter((t) => t.kind >= 0 && (t.target || d2(t, this) < 600 ** 2));
    collectSupplies(this, dt);
    if (this.cage && d2(this.cage, this) < (36 + this.passive(5) * 8) ** 2) freeBird(this, this.cage.bird);
    // A rescue or a bomb can defeat the boss on the same frame as a draft.
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }
  private adjustWaves() {
    if (this.time < this.reviewAt) return;
    const spawns = Math.max(1, this.seedId - this.priorSpawns);
    const cleared = (this.kills - this.priorKills) / spawns;
    this.priorKills = this.kills;
    this.priorSpawns = this.seedId;
    this.reviewAt = this.time + 5;
    const ceiling = Math.min(1, Math.max(0, (this.progress - 0.38) * 2.5)) * [0.64, 0.87, 1][this.difficulty];
    const trouble = this.hp + this.shield < 40 || this.enemies.length > 52;
    const change = trouble ? -0.34 : cleared > 0.85 ? 0.13 : cleared < 0.66 ? -0.18 : -0.04;
    this.pressure = Math.max(
      0,
      Math.min(trouble ? Math.min(ceiling, 0.24) : ceiling, this.pressure + change),
    );
  }
  private spawnWave(dt: number) {
    const t = this.progress;
    this.adjustWaves();
    this.spawnIn -= dt;
    // Lock the direction when the warning appears. The safe gaps do not follow the player.
    if (
      this.time >= this.nextSweep &&
      !this.sweep &&
      !this.bossDead &&
      this.pressure >= 0.4 &&
      this.hp + this.shield >= 40 &&
      this.freeze <= 0
    ) {
      const lanes =
        1 +
        Number(this.pressure >= 0.52 && this.difficulty > 0) +
        Number(this.pressure >= 0.8 && this.difficulty === 2);
      this.sweep = {
        x: this.x,
        y: this.y,
        a: this.aim,
        life: sweepWarning,
        lanes,
        width: 22 + 3 * this.difficulty,
      };
      this.nextSweep = this.time + (this.bossMade ? 6 : 14) - 2 * this.pressure;
      this.speak('横网预警 · 飞到红线外');
    }
    if (this.time >= this.flankAt && this.time < this.duration - 24) {
      this.flankAt = this.time + 22 - 7 * this.pressure;
      if (this.pressure >= 0.36 && this.enemies.length < 64 && this.hp + this.shield >= 40) {
        this.speak('两翼夹击 · 躲开快机');
        for (const side of [-1, 1]) {
          for (let i = 0; i < 3 + Math.floor(this.pressure * 4); i++) {
            const f = this.spawn(i === 0 ? 3 : 2);
            Object.assign(f, add(this, this.aim + side * (1.2 + i * 0.14), 236 + i * 9));
          }
        }
      }
    }
    if (this.time >= this.netIn && this.traps.length < 6) {
      this.netIn = this.time + Math.max(2.9, 10 - this.difficulty * 2 - t * 3);
      this.traps.push({ x: this.x, y: this.y, life: 1.22, radius: 52 });
      if (this.difficulty === 2 && t > 0.33)
        this.traps.push({ ...add(this, this.aim + 0.58, 115), life: 1.55, radius: 58 });
    }
    if (this.spawnIn <= 0 && this.enemies.length < 115) {
      const rush = Math.floor(this.time / 12) % 3 === 2;
      this.spawnIn = (0.76 - 0.56 * t) / ((rush ? 1.45 : 1) * (1 + 0.27 * this.pressure));
      const n = 1 + Number(t >= 0.22) + Number(t >= 0.58);
      for (let i = 0; i < n; i++) {
        const k = this.random();
        this.spawn(t > 0.16 && k < 0.12 ? 3 : t > 0.065 && k < 0.33 ? 2 : 1, 255 + this.random() * 72);
      }
    }
    if (this.time >= this.eliteIn && this.time < this.duration - 32) {
      this.eliteIn += 31 - this.pressure * 8;
      this.spawn(5, 184);
      this.speak('重装捕网机逼近');
    }
    if (!this.bossMade && this.time >= this.duration - 22) {
      this.bossMade = true;
      this.spawn(4, 160);
      if (this.pressure >= 0.72 && this.enemies.length < 100) {
        for (const side of [-1, 1]) Object.assign(this.spawn(5), add(this, this.aim + side * 1.57, 236));
      }
      this.nextSweep = Math.min(this.nextSweep, this.time + 3);
      this.speak('围猎指挥机 · 击落它！', 2.22);
    }
    if (this.time >= this.cageIn) {
      this.cageIn += 19;
      const id = randomCage(this);
      if (id === null) return;
      this.cage = { ...cageSpot(this, this.aim + this.random() - 0.5), bird: id };
      this.speak(rescueHint(this, id));
    }
  }
  track(recipe: number) {
    if (this.finished) return;
    this.focus = this.focus === recipe || !canTrack(this.levels, recipe, this.limit) ? -1 : recipe;
    if (this.focus >= 0) this.speak('追踪 · ' + routeName(this.focus));
  }
  choose(id: number) {
    const pick = this.options.find((o) => o.id === id);
    if (this.stage !== 'choice' || !pick) return;
    const w = id % COUNT;
    if (pick.kind === 'heal') {
      this.hp = Math.min(100, this.hp + 30);
      this.score += 500;
    } else if (pick.kind === 'evolve') {
      this.levels[w] = id === w ? PRIMARY_LEVEL : ALT_LEVEL;
      this.cd[w] = 0;
      this.speak('超武 · ' + weaponName(w, this.levels[w]));
      this.shake = 0.45;
      this.ring(this, 256, 100, w);
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.event('super', w);
    } else if (pick.kind === 'mastery') {
      this.mastery[w]++;
      this.cd[w] = 0;
      this.speak(pick.title + ' · ' + pick.tip);
      this.shine('ring', this, 116, pick.accent, 0.4);
      this.event('link', w);
    } else {
      this.levels[id]++;
      if (id < COUNT) {
        this.cd[id] = 0;
        if (this.levels[id] === 1) {
          const triggered = linksOf(w).filter((i) => linked(this.levels, i));
          if (triggered.length) {
            this.speak('联动 · ' + triggered.map((i) => combos[i].name).join(' ＋ '), 2.12);
            this.shine('ring', this, 126, pick.accent, 0.45);
            this.event('link', w);
          }
        }
      } else if (w === 2) this.hp = Math.min(100, this.hp + 15);
      else if (w === 10) this.pickups.forEach((p) => (p.target = true));
      else if (w === 11) this.captainIn = Math.max(0, this.captainIn - 1.2);
    }
    if (!canTrack(this.levels, this.focus, this.limit)) this.focus = -1;
    this.immune = Math.max(this.immune, 0.8);
    this.options = [];
    this.stage = 'playing';
    this.checkVictory();
  }
  private checkVictory() {
    if (this.time < this.duration || !this.bossDead) return false;
    this.stage = 'win';
    this.score += 3000;
    return true;
  }
  reroll() {
    if (this.stage !== 'choice' || this.rerolls <= 0) return;
    this.options = draft(
      this.levels,
      this.hp,
      this.random,
      this.options.map((o) => o.id),
      this.mastery,
      this.focus,
      this.limit,
    );
    this.rerolls--;
  }
  update(dt: number, dx: number, dy: number) {
    if (this.stage !== 'playing') return;
    const slots = this.limit;
    this.time += dt;
    if (this.rescueCombo && this.time >= this.rescueCombo.until) this.rescueCombo = null;
    this.moving = Math.hypot(dx, dy) > 0.08;
    if (this.limit > slots) {
      this.speak('解锁第 ' + this.limit + ' 个武器位');
      this.event('link', this.limit);
      this.rerolls = Math.min(5, this.rerolls + 1);
    }
    this.notice -= dt;
    this.shake -= dt;
    this.immune -= dt;
    this.expiry -= dt;
    this.freeze -= dt;
    this.slow -= dt;
    this.haste -= dt;
    this.boost -= dt;
    this.extra -= dt;
    this.double = Math.max(0, this.double - dt);
    this.healIn -= dt;
    this.captainIn -= dt;
    this.effects = this.effects.filter((e) => (e.life -= dt) > 0);
    if (this.expiry <= 0) this.streak = 0;
    if (this.healIn <= 0) {
      this.healIn += 5;
      this.hp = Math.min(100, this.hp + this.passive(4) * 3);
      this.shield = Math.min(45, this.shield + this.passive(21) * 2);
    }
    if (this.captainIn <= 0) {
      this.captainIn += 8 - 1.2 * this.passive(11);
      this.call(this.leader);
    }
    const mag = Math.hypot(dx, dy);
    if (mag > 0.08) {
      this.aim = Math.atan2(dy, dx);
      this.px = dx / Math.max(1, mag);
      this.py = dy / Math.max(1, mag);
      this.x += this.px * dt * this.speed;
      this.y += this.py * dt * this.speed;
    }
    this.spawnWave(dt);
    this.updateAttacks(dt);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.moveEnemies(dt);
    if (this.hp <= 0) return;
    this.collect(dt);
    if (this.hp <= 0 || this.time > this.duration + 30) {
      this.stage = 'loss';
      return;
    }
    if (this.checkVictory()) return;
    if (this.xp >= this.need) {
      this.xp -= this.need;
      this.level++;
      this.options = draft(this.levels, this.hp, this.random, [], this.mastery, this.focus, this.limit);
      this.stage = 'choice';
      this.event('level', this.level);
    }
  }
}
