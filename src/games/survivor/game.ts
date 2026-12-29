import { TAU } from '../arcade/core';
import { birdArts } from '../birds/skills';
import { arsenal, draft, openings, WILD_HEAL, type Selection } from './loadout';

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
export type Signals = 'hurt' | 'strike' | 'pop' | 'elite' | 'wing' | 'level' | 'super' | 'pick' | 'arrival';
const d2 = (a: Pt, b: Pt) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
export const timeLabel = (value: number) =>
  Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0');
const add = (p: Pt, a: number, r: number) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
export const powers = [1, 1.22, 1.56, 1.95, 2.82];

export class Survival {
  stage: 'playing' | 'choice' | 'win' | 'loss' = 'playing';
  enemies: Foe[] = [];
  bolts: Bolt[] = [];
  pickups: Pickup[] = [];
  effects: Shine[] = [];
  traps: Trap[] = [];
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
  bossMade = false;
  bossDead = false;
  rescued: number[] = [];
  nextEcho = 0;
  banner = '';
  notice = 0;
  shake = 0;
  rerolls = 3;
  options: Selection[] = [];
  levels = Array<number>(12).fill(0);
  cd = Array<number>(6).fill(0);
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
  ) {
    this.randomState = random ? 0 : Math.floor(Math.random()*0x100000000);
    this.random = random ?? (() => {
      this.randomState = (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
      return this.randomState / 0x100000000;
    });
    this.art = birdArts[leader];
    this.opened = openings[this.art.base];
    this.levels[this.opened] = 1;
    this.team = [leader, ...Array.from({ length: 8 }, (_, i) => (leader + 11 + i * 7) % 72)];
    this.speak(this.art.name + ' · ' + arsenal[this.opened][0] + '出击');
    for (let n = 0; n < 5; n++) this.spawn(1, 128 + n * 26);
  }
  get need() {
    return Math.round(10 + 4.5 * this.level + this.level * this.level * 0.213);
  }
  get progress() {
    return Math.min(1, this.time / this.duration);
  }
  get range() {
    return 1 + 0.18 * this.levels[7];
  }
  get superCount() {
    return this.levels.filter((n) => n === 5).length;
  }
  get speed() {
    return 139 * (this.slow > 0 ? 0.45 : 1) * (1 + 0.13 * this.levels[10]);
  }
  get birdCount() {
    return this.levels[2]
      ? this.levels[2] + 1 + Number(this.art.base === 10) + (this.levels[2] === 5 ? 3 : 0)
      : 0;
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
  speak(text: string) {
    this.banner = text;
    this.notice = 1.65;
  }
  private shine(kind: string, p: Pt, radius: number, color: string, life: number, tag = '', dest: Pt = p) {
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
    const hp = Math.round([0, 11, 7, 17, 535, 104][kind] * hpMult);
    const enemy: Foe = {
      ...pos,
      id: this.seedId++,
      kind,
      hp,
      max: hp,
      radius: [0, 11, 9, 15, 36, 24][kind],
      speed: [0, 47, 88, 39, 56, 61][kind] * (1 + this.progress * 0.66),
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
  private hurt(e: Foe, power: number, push = 0, ice = 0) {
    if (e.hp <= 0) return;
    const big = e.kind >= 4;
    let n =
      power *
      (1 + 0.18 * this.levels[6]) *
      (1 + (this.boost > 0 ? 0.36 : 0)) *
      (big && this.art.base === 11 ? 1.55 : 1);
    if (e.ice > 0 && this.levels[5] === 5) n *= 1.28;
    n = Math.max(1, Math.round(n));
    e.flash = 0.09;
    e.hp -= n;
    e.ice = Math.max(e.ice, ice * (big ? 0.35 : 1));
    if (push) {
      const k = (push * (big ? 0.22 : 1)) / Math.max(1, Math.sqrt(d2(e, this)));
      e.kx = (e.x - this.x) * k;
      e.ky = (e.y - this.y) * k;
    }
    if (big || this.effects.length < 22)
      this.shine('text', e, 11, n >= 30 ? '#ffec87' : '#fff8e6', 0.38, String(n));
    if (e.hp > 0) return;
    this.kills++;
    this.streak++;
    this.peak = Math.max(this.peak, this.streak);
    this.expiry = 2.4;
    const chain = this.streak % 10 === 0 ? Math.min(500, this.streak * 5) : 0;
    const gain = (big ? 200 : 10) + Math.min(18, this.streak) + chain;
    this.score += gain;
    if (big || chain || this.streak <= 3)
      this.shine('text', { x: e.x, y: e.y - 21 }, big || chain ? 20 : 14, '#ffdb68', 0.72, '+' + gain);
    this.shine('burst', e, e.radius * 1.6, big ? '#fff585' : '#ffb654', big ? 0.44 : 0.25);
    this.event(big ? 'elite' : 'pop', this.streak);
    if (e.kind === 4) {
      this.bossDead = true;
      this.speak('指挥机已击落');
      this.shake = 0.5;
    }
    if (big) {
      this.pickups.forEach((t) => (t.target = true));
      this.pickups.push({ x: e.x, y: e.y, xp: 0, kind: 1, target: true });
    }
    const newXp = big ? 25 : 3;
    if (this.pickups.length > 155) {
      const old = this.pickups.shift()!;
      this.pickups[0].xp += old.xp;
    }
    this.pickups.push({ x: e.x, y: e.y, xp: newXp, kind: 0, target: big });
  }
  private injured(amount: number) {
    if (this.immune > 0) return;
    this.immune = 0.81;
    const hit = Math.max(
      1,
      Math.round(amount * [0.72, 1, 1.3][this.difficulty] * (1 - 0.14 * this.levels[8])),
    );
    this.hp = Math.max(0, this.hp - Math.max(0, hit - this.shield));
    this.shield = Math.max(0, this.shield - hit);
    this.shake = 0.2;
    this.shine('text', this, 17, '#ffa685', 0.56, '−' + hit);
    this.event('hurt', hit);
    if (this.hp <= 0) this.stage = 'loss';
  }
  private nearest(p: Pt, avoid?: number[]) {
    let target: Foe | undefined,
      best = Infinity;
    for (const t of this.enemies) {
      if (t.hp <= 0 || avoid?.includes(t.id)) continue;
      const v = d2(p, t);
      if (v < best) {
        target = t;
        best = v;
      }
    }
    return target;
  }
  private dart(a: number, amount: number, limit = 1, type = 0, origin: Pt = this) {
    const speed = type === 4 ? 342 : 414;
    if (this.bolts.length > 158) this.bolts.shift();
    this.bolts.push({
      x: origin.x,
      y: origin.y,
      x0: origin.x,
      y0: origin.y,
      dx: Math.cos(a) * speed,
      dy: Math.sin(a) * speed,
      age: 0,
      life: type === 4 ? 1.18 : 1.35,
      power: amount,
      radius: (type === 4 ? 8 : 4) * this.range,
      hits: [],
      type,
      limit: limit + Number(this.art.base === 4) + Number(this.extra > 0),
    });
  }
  private ring(p: Pt, r: number, amount: number, kind = 1) {
    this.shine('ring', p, r, arsenal[kind][6], 0.34);
    for (const t of this.enemies) {
      if (d2(p, t) < (r + t.radius) ** 2)
        this.hurt(t, amount, kind === 1 ? (this.art.base === 7 ? 255 : 136) : 40, kind === 5 ? 0.91 : 0);
    }
  }
  private chain(n: number, power: number, superior: boolean) {
    let p: Pt = this;
    const avoid: number[] = [];
    for (let k = 0; k < n; k++) {
      const t = k === 0 ? (this.boss ?? this.nearest(p)) : this.nearest(p, avoid);
      if (!t) break;
      avoid.push(t.id);
      this.shine('arc', p, 2, '#e1c5ff', 0.25, '', t);
      this.hurt(t, power, 12, superior ? 0.65 : 0);
      p = t;
    }
  }
  companion(i: number) {
    const inner = this.levels[2] === 5 && i % 2 === 1;
    const a = this.orbAngle * (inner ? -1 : 1) + (i * TAU) / this.birdCount;
    return { ...add(this, a, (inner ? 42 : 68) * this.range), a, id: this.team[i % this.team.length] };
  }
  private cast(w: number, level: number, echo = false) {
    const p = powers[level - 1],
      ultra = level === 5;
    const target = this.nearest(this);
    if (!target) return;
    const aim = Math.atan2(target.y - this.y, target.x - this.x);
    if (w === 0) {
      const count = level + (ultra ? 3 : 0);
      for (let i = 0; i < count; i++)
        this.dart(
          aim + (i % 2 ? 1 : -1) * Math.ceil(i * 0.5) * 0.135,
          12 * p,
          ultra ? 6 : 1 + Math.floor(level / 3),
          ultra ? 6 : 0,
        );
    } else if (w === 1) {
      this.ring(this, (73 + level * 14) * this.range, 21 * p * (this.art.base === 7 ? 1.35 : 1));
      if (ultra) this.nextEcho = 0.38;
    } else if (w === 2) {
      if (ultra || echo)
        for (let i = 0; i < 4; i++) this.dart(aim + (i * Math.PI) / 2, p * 15, 4, 2, this.companion(i));
    } else if (w === 3) this.chain(1 + level + (ultra ? 4 : 0), 14 * p, ultra);
    else if (w === 4) {
      const count = 4 + level;
      for (let i = 0; i < count; i++) this.dart(aim + (TAU * i) / count, 11 * p, 2 + level, 4);
    } else {
      for (let i = 0; i < (ultra ? 4 : level >= 3 ? 2 : 1); i++) {
        const t = i === 0 ? target : this.enemies[Math.floor(this.random() * this.enemies.length)];
        if (t) this.ring(t, (56 + level * 7) * this.range * (this.art.base === 5 ? 1.32 : 1), 19 * p, 5);
      }
    }
  }
  private call(id: number) {
    const art = birdArts[id],
      base = art.base;
    const amount = 16 + this.level * 2;
    this.speak(art.name + ' · ' + art.skill);
    this.event('wing', id);
    if (base === 0) this.freeze = 1.6;
    else if (base === 1) this.haste = 3;
    else if (base === 2)
      this.levels.slice(0, 6).forEach((lv, i) => {
        if (lv) this.cast(i, lv, true);
      });
    else if (base === 3) this.cast(4, 4);
    else if (base === 4) this.extra = 4;
    else if (base === 5) this.cast(5, 3);
    else if (base === 6) this.shield = Math.min(45, this.shield + 12);
    else if (base === 7) this.ring(this, 153, amount * 1.5);
    else if (base === 8) this.pickups.forEach((k) => (k.target = true));
    else if (base === 9) for (let i = 0; i < 18; i++) this.dart((TAU * i) / 18, amount, 3);
    else if (base === 10) this.cd.fill(0);
    else this.chain(4, amount * 1.65, false);
    switch (art.accent) {
      case 'frost':
        this.freeze = 1;
        break;
      case 'haste':
        this.haste = 2;
        break;
      case 'guard':
        this.immune = 1.25;
        break;
      case 'piercing':
        this.extra = 4;
        break;
      case 'wings':
        this.cast(0, 3);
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
        this.boost = 4;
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
    const rate = (this.haste > 0 ? 1.76 : 1) / (1 - 0.11 * this.levels[9]);
    for (let i = 0; i < 6; i++) {
      const lv = this.levels[i];
      if (!lv) continue;
      this.cd[i] -= dt * rate;
      if (this.cd[i] <= 0 && this.enemies.length) {
        this.cd[i] = [0.52, 1.48, 1.34, 1.39, 1.24, 1.61][i] * (1 - (lv - 1) * 0.067);
        this.cast(i, lv);
        if (i !== 2) this.event('strike', i);
      }
    }
    if (this.nextEcho > 0 && (this.nextEcho -= dt) <= 0) this.ring(this, 193 * this.range, 52);
    for (let i = 0; i < this.birdCount; i++) {
      const orb = this.companion(i);
      for (const e of this.enemies)
        if (e.orb <= 0 && d2(e, orb) < (e.radius + 17 * this.range) ** 2) {
          e.orb = 0.24;
          this.hurt(e, 15 * powers[this.levels[2] - 1], 72);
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
      b.x += dt * b.dx;
      b.y += dt * b.dy;
      for (const e of this.enemies) {
        if (e.hp <= 0 || d2(e, b) > (e.radius + b.radius) ** 2 || b.hits.includes(e.id)) continue;
        b.hits.push(e.id);
        this.hurt(e, b.power, 35);
        if (b.hits.length >= b.limit) {
          b.life = 0;
          break;
        }
        if (b.type === 6) {
          const to = this.nearest(e, b.hits);
          if (to) {
            const a = Math.atan2(to.y - b.y, to.x - b.x);
            b.dx = 435 * Math.cos(a);
            b.dy = 435 * Math.sin(a);
          }
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.age < b.life);
  }
  private moveEnemies(dt: number) {
    if (this.freeze > 0) return;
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
    const range = 98 * (1 + 0.45 * this.levels[11]);
    for (const t of this.pickups) {
      const d = Math.sqrt(d2(t, this));
      if (d < range) t.target = true;
      if (!t.target) continue;
      if (d < 15 || d > 960) {
        if (t.kind === 1) this.hp = Math.min(100, this.hp + 18);
        this.xp += t.xp * (this.art.base === 8 ? 1.22 : 1);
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
    if (this.cage && d2(this.cage, this) < (36 + this.levels[11] * 8) ** 2) {
      const id = this.cage.bird;
      this.rescued.push(id);
      this.team.splice(1, 0, id);
      this.team.length = 9;
      this.shield = Math.min(45, this.shield + 5);
      this.call(id);
      // Rescue damage resolves after the regular attack cleanup. A level-up
      // can pause and save this exact frame.
      this.enemies = this.enemies.filter((e) => e.hp > 0);
      this.score += 180;
      this.shine('text', { x: this.x, y: this.y - 36 }, 16, '#fff39e', 0.95, '救援 +180');
      this.pickups.forEach((p) => (p.target = true));
      this.cage = null;
      this.event('arrival', id);
    }
  }
  private spawnWave(dt: number) {
    const t = this.progress;
    this.spawnIn -= dt;
    if (this.time >= this.netIn && this.traps.length < 6) {
      this.netIn = this.time + Math.max(2.9, 10 - this.difficulty * 2 - t * 3);
      this.traps.push({ x: this.x, y: this.y, life: 1.22, radius: 52 });
      if (this.difficulty === 2 && t > 0.33)
        this.traps.push({ ...add(this, this.aim + 0.58, 115), life: 1.55, radius: 58 });
    }
    if (this.spawnIn <= 0 && this.enemies.length < 115) {
      const rush = Math.floor(this.time / 12) % 3 === 2;
      this.spawnIn = (0.76 - 0.56 * t) / (rush ? 1.45 : 1);
      const n = 1 + Number(t >= 0.22) + Number(t >= 0.58);
      for (let i = 0; i < n; i++) {
        const k = this.random();
        this.spawn(t > 0.16 && k < 0.12 ? 3 : t > 0.065 && k < 0.33 ? 2 : 1, 255 + this.random() * 72);
      }
    }
    if (this.time >= this.eliteIn && this.time < this.duration - 32) {
      this.eliteIn += 31;
      this.spawn(5, 184);
      this.speak('重装捕网机逼近');
    }
    if (!this.bossMade && this.time >= this.duration - 22) {
      this.bossMade = true;
      this.spawn(4, 160);
      this.speak('围猎指挥机 · 击落它！');
    }
    if (this.time >= this.cageIn) {
      this.cageIn += 19;
      const ids = birdArts.filter((b) => b.id !== this.leader && !this.rescued.includes(b.id));
      const id = ids[Math.floor(this.random() * ids.length)].id;
      this.cage = { ...add(this, this.aim + this.random() - 0.5, 145), bird: id };
      this.speak('靠近笼子，救出' + birdArts[id].name);
    }
  }
  choose(id: number) {
    if (this.stage !== 'choice' || !this.options.some((t) => t.id === id)) return;
    if (id === WILD_HEAL) {
      this.hp = Math.min(100, this.hp + 30);
      this.score += 500;
    } else {
      this.levels[id]++;
      if (id < 6) this.cd[id] = 0;
      if (id === 8) this.hp = Math.min(100, this.hp + 15);
      if (this.levels[id] === 5) {
        this.speak('超武 · ' + arsenal[id][2]);
        this.shake = 0.45;
        this.ring(this, 256, 100, id);
        this.enemies = this.enemies.filter((e) => e.hp > 0);
        this.event('super', id);
      }
    }
    this.immune = Math.max(this.immune, 0.8);
    this.options = [];
    this.stage = 'playing';
  }
  reroll() {
    if (this.stage !== 'choice' || this.rerolls <= 0) return;
    this.options = draft(
      this.levels,
      this.hp,
      this.random,
      this.options.map((o) => o.id),
    );
    this.rerolls--;
  }
  update(dt: number, dx: number, dy: number) {
    if (this.stage !== 'playing') return;
    this.time += dt;
    this.notice -= dt;
    this.shake -= dt;
    this.immune -= dt;
    this.expiry -= dt;
    this.freeze -= dt;
    this.slow -= dt;
    this.haste -= dt;
    this.boost -= dt;
    this.extra -= dt;
    this.healIn -= dt;
    this.captainIn -= dt;
    this.effects = this.effects.filter((e) => (e.life -= dt) > 0);
    if (this.expiry <= 0) this.streak = 0;
    if (this.healIn <= 0) {
      this.healIn += 5;
      this.hp = Math.min(100, this.hp + this.levels[10] * 3);
    }
    if (this.captainIn <= 0) {
      this.captainIn += 8;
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
    this.collect(dt);
    if (this.hp <= 0 || this.time > this.duration + 30) {
      this.stage = 'loss';
      return;
    }
    if (this.time >= this.duration && this.bossDead) {
      this.stage = 'win';
      this.score += 3000;
      return;
    }
    if (this.xp >= this.need) {
      this.xp -= this.need;
      this.level++;
      this.options = draft(this.levels, this.hp, this.random);
      this.stage = 'choice';
      this.event('level', this.level);
    }
  }
}
