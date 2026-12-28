import { birdFlight } from '../birds/flight';
import {
  ArcadeScene,
  clamp,
  disk,
  label,
  mix,
  rect,
  segmentDistance,
  sprite,
  TAU,
  type ArcadeSetup,
  type Gesture,
  type Paint,
  type Sprites,
} from './core';

const juices = [
  '#ff4947',
  '#ffed58',
  '#ff5761',
  '#ce77ff',
  '#ff9d27',
  '#ff4162',
  '#fbd33d',
  '#aff74e',
  '#fb3560',
  '#d7e860',
  '#ff9eae',
  '#ffcc49',
];
const duration = 60;
interface Fruit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  r: number;
  rotation: number;
  spin: number;
  kind: number;
  gold: boolean;
  cut: boolean;
}
interface Half extends Fruit {
  side: number;
  line: number;
  age: number;
}
interface Stroke {
  x: number;
  y: number;
  age: number;
}

export class Slice extends ArcadeScene {
  fruit: Fruit[] = [];
  halves: Half[] = [];
  trail: Stroke[] = [];
  frenzy = 0;
  sliced = 0;
  get meals() {
    return Math.floor(this.sliced / 5);
  }
  servedAt = -9;
  clock = duration;
  bladeCount = 0;
  bestBlade = 0;
  private last: Stroke | null = null;
  private nextIn = 1.12;
  private groups = 0;
  private streakAt = -10;
  private missGrace = 0;
  private penalty = 0;
  private previousBlade = -1;
  constructor(config: ArcadeSetup) {
    super(config);
    this.hp = [7, 5, 4][this.difficulty];
    // The opening fruit is already in the air, so the very first swipe counts.
    [0, 2, 4].forEach((kind, i) =>
      this.fruit.push({
        x: this.w / 2 + (i - 1) * Math.min(200, this.w * 0.2),
        y: 130 + Math.abs(i - 1) * 18,
        vx: (i - 1) * 61,
        vy: -134,
        gravity: 755,
        kind,
        r: 56,
        rotation: (i - 1) * 0.23,
        spin: i - 1,
        gold: false,
        cut: false,
      }),
    );
    this.info();
  }
  get throwingSpeed() {
    return [800, 890, 1000][this.difficulty] + this.time * 1.5;
  }
  private info() {
    this.status = Math.ceil(this.clock) + ' 秒';
    this.detail =
      this.frenzy > 0
        ? '狂热 ×2 · ' + this.frenzy.toFixed(1) + ' 秒'
        : '备餐 ' + this.meals + ' 份 · 一刀最佳 ' + this.bestBlade;
    this.progress = this.clock / duration;
  }
  private toss() {
    this.groups++;
    const level = this.time / duration;
    const total =
      this.frenzy > 0
        ? 4
        : this.groups % 4 === 0
          ? 3 + Number(this.time > 25)
          : 2 + Number(this.random() < 0.28 + level * 0.42);
    const gold = this.groups % 6 === 4;
    const bomb =
      !gold &&
      this.frenzy <= 0 &&
      this.groups >= 4 &&
      this.random() < [0.21, 0.31, 0.43][this.difficulty] + level * 0.11;
    const interval = [1.65, 1.48, 1.29][this.difficulty];
    this.nextIn = this.frenzy > 0 ? 0.81 : Math.max(0.91, interval - level * 0.42 + this.range(-0.1, 0.15));
    const span = Math.min(this.w - 110, 1060);
    const start = (this.w - span) / 2;
    const slots = total + Number(bomb);
    const danger = bomb ? (this.random() > 0.5 ? 0 : slots - 1) : -1;
    const shift = this.range(-0.09, 0.09);
    for (let i = 0; i < slots; i++) {
      const kind = i === danger ? -1 : Math.floor(this.random() * juices.length);
      const special = gold && i === 1;
      const k = (i + 0.5) / slots;
      const lane = clamp(k + shift + this.range(-0.05, 0.05), 0.06, 0.94);
      const r = kind < 0 ? 39 : special ? 55 : this.range(43, 54);
      const launch = mix(0.5, lane, 1.15);
      const x = clamp(start + span * launch, r + 8, this.w - r - 8);
      const y = this.h + r + this.range(0, 74);
      const height = y - this.range(70, 213);
      const gravity = this.throwingSpeed;
      const vy = -Math.sqrt(2 * gravity * height);
      const aim = start + span * mix(lane, 0.5, kind < 0 ? 0 : 0.22);
      const vx = (aim - x) / (-vy / gravity);
      this.fruit.push({
        x,
        y,
        vx,
        vy,
        gravity,
        r,
        rotation: this.range(-0.8, 0.8),
        spin: this.range(-2.25, 2.25),
        kind,
        gold: special,
        cut: false,
      });
    }
  }
  private miss(f: Fruit, bomb: boolean) {
    if (this.settling || (!bomb && this.missGrace > 0)) return;
    this.hp = Math.max(0, this.hp - 1);
    this.missGrace = 0.42;
    this.streak(0);
    this.streakAt = -10;
    this.bladeCount = 0;
    if (bomb) {
      this.frenzy = 0;
      this.penalty = 0.22;
      this.burst(f.x, f.y, '#ff953c', 38, 486);
      this.ring(f.x, f.y, '#ff872f', 148);
      this.impact(12, '#ff4f67');
      this.sound('boom', 1);
    } else {
      this.impact(4);
      this.sound('hurt', 1);
    }
    this.text(
      bomb ? '炸弹 −1' : '漏接 −1',
      clamp(f.x, 78, this.w - 78),
      bomb ? f.y : this.h - 35,
      '#ffb3a5',
      31,
    );
    if (!this.hp) this.end(false);
  }
  private cut(f: Fruit, theta: number) {
    f.cut = true;
    if (f.kind === -1) {
      this.miss(f, true);
      return;
    }
    const color = juices[f.kind];
    this.sliced++;
    if (this.sliced % 5 === 0) {
      this.servedAt = this.time;
      this.encounter(1);
      this.sound('bird', 1);
      this.text('果盘 +1', 116, 88, '#fff0a2', 24);
      this.ring(47, 44, '#ffdf71', 60);
    }
    this.bladeCount = this.time - this.previousBlade < 0.42 ? this.bladeCount + 1 : 1;
    this.previousBlade = this.time;
    this.bestBlade = Math.max(this.bestBlade, this.bladeCount);
    this.streak(this.time - this.streakAt < 1.18 ? this.combo + 1 : 1);
    this.streakAt = this.time;
    if (f.gold) {
      this.frenzy = 5.6;
      this.nextIn = Math.min(0.42, this.nextIn);
      this.announce('狂热 · 双倍得分', '#ffed76', 0.76);
      this.ring(f.x, f.y, '#fff24e', 155);
      this.sound('boost', 1);
    }
    const gain =
      (60 + 8 * Math.min(12, this.combo) + 35 * (this.bladeCount - 1)) * (this.frenzy > 0 ? 2 : 1);
    this.score += gain;
    this.sound('slice', this.combo);
    this.impact(f.gold ? 7 : Math.min(5, 1 + this.bladeCount), color);
    this.burst(f.x, f.y, color, 20, 350, 'drop');
    this.burst(f.x, f.y, '#ffeba4', 7, 230);
    this.text('+' + gain, f.x, f.y - 15, this.frenzy > 0 ? '#fff368' : '#fff', 31);
    if (this.bladeCount >= 2) this.text('一刀 ×' + this.bladeCount, f.x, f.y + 24, '#ffdf66', 24);
    for (const side of [-1, 1]) {
      this.halves.push({
        ...f,
        side,
        line: theta - f.rotation,
        age: 0,
        vx: f.vx - Math.sin(theta) * 175 * side,
        vy: f.vy * 0.21 + Math.cos(theta) * 179 * side - 117,
        spin: f.spin + side * this.range(1.3, 3.5),
      });
    }
  }
  input(kind: Gesture, x: number, y: number) {
    if (kind === 'cancel') {
      this.last = null;
      this.trail = [];
      this.bladeCount = 0;
      return;
    }
    if (this.settling || this.stage !== 'playing') return;
    const point = { x, y, age: 0 };
    if (kind === 'down') {
      this.last = point;
      this.trail = [point];
      this.bladeCount = 0;
      return;
    }
    if (!this.last) return;
    const old = this.last;
    if (Math.hypot(x - old.x, y - old.y) > 1.5) {
      this.last = point;
      this.trail.push(point);
      if (this.trail.length > 48) this.trail.shift();
      if (this.penalty <= 0) {
        const touched = this.fruit.filter(
          (f) =>
            !f.cut &&
            f.y < this.h &&
            segmentDistance(f.x, f.y, x, y, old.x, old.y) < f.r * (f.kind < 0 ? 0.88 : 1.1),
        );
        touched.sort((a, b) => Math.hypot(a.x - old.x, a.y - old.y) - Math.hypot(b.x - old.x, b.y - old.y));
        for (const f of touched) {
          this.cut(f, Math.atan2(y - old.y, x - old.x));
          if (f.kind < 0 || this.settling) break;
        }
      }
    }
    if (kind === 'up') this.last = null;
    this.info();
  }
  key() {}
  tick(dt: number) {
    this.clock = Math.max(0, duration - this.time);
    this.frenzy = Math.max(0, this.frenzy - dt);
    this.penalty -= dt;
    this.missGrace -= dt;
    this.nextIn -= dt;
    if (this.time - this.streakAt > 1.18) this.streak(0);
    if (this.nextIn <= 0 && this.clock > 1.05) this.toss();
    for (const f of this.fruit) {
      if (f.cut) continue;
      f.x += dt * f.vx;
      f.y += dt * f.vy;
      f.vy += dt * f.gravity;
      f.rotation += dt * f.spin;
      if (f.vy > 0 && f.y - f.r > this.h) {
        if (f.kind >= 0 && !f.gold && this.frenzy <= 0) this.miss(f, false);
        f.cut = true;
      }
    }
    this.fruit = this.fruit.filter((f) => !f.cut);
    for (const f of this.halves) {
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += dt * 1040;
      f.rotation += f.spin * dt;
      f.age += dt;
    }
    this.halves = this.halves.filter((f) => f.age < 0.72 && f.y - f.r < this.h);
    for (const p of this.trail) p.age += dt;
    this.trail = this.trail.filter((p) => p.age < 0.17);
    this.info();
    if (!this.clock) this.end(true);
  }
  private end(won: boolean) {
    this.finish({
      title: won ? '救护站开饭啦' : '备餐结束',
      summary:
        '完成 ' + this.meals + ' 份果盘 · 切开 ' + this.sliced + ' 个 · 一刀最多 ' + this.bestBlade + ' 个',
      won,
      coins: Math.floor(Math.min(580, this.score / 51)) + (won ? 120 : 0),
    });
  }
  draw(c: Paint, assets: Sprites) {
    c.save();
    if (this.frenzy > 0) {
      const edge = c.createLinearGradient(0, 0, 0, this.h);
      edge.addColorStop(0, '#fff36c88');
      edge.addColorStop(0.25, '#ffe13712');
      edge.addColorStop(0.75, '#ffe13712');
      edge.addColorStop(1, '#ff78117d');
      c.fillStyle = edge;
      c.fillRect(0, 0, this.w, this.h);
    }
    const served = this.time - this.servedAt;
    const flutter = served < 0.94 && !this.reduced ? Math.sin((served * Math.PI) / 0.94) : 0;
    rect(c, 15, 16, 180, 53, 26, '#3d270ab3');
    birdFlight(c, assets, 1, 54 + flutter * 20, 41 - flutter * 9, 79, this.reduced ? 0 : this.time);
    for (let i = 0; i < 5; i++)
      disk(c, 93 + i * 19, 43, 7.3, i < this.sliced % 5 || served < 0.29 ? '#ffec7a' : '#fffaff60');
    for (const f of this.halves) drawHalf(c, assets, f);
    for (const f of this.fruit) {
      if (f.cut) continue;
      c.save();
      c.translate(f.x, f.y);
      c.rotate(f.rotation);
      if (f.kind < 0) drawBomb(c, f.r, this.time);
      else {
        if (f.gold) {
          disk(c, 0, 0, f.r * 1.28, '#ffda3988');
          disk(c, 0, 0, f.r * 1.08, '#ffd619');
          c.strokeStyle = '#fffac0';
          c.lineWidth = 5;
          c.stroke();
        }
        if (!this.eco) {
          c.shadowOffsetY = 9;
          c.shadowBlur = 10;
          c.shadowColor = '#3110007d';
        }
        drawWhole(c, assets, f);
      }
      c.restore();
      if (f.gold) label(c, '×2', f.x, f.y, 33, '#fff7bf', '#c66206');
    }
    let previous = this.trail[0];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const p of this.trail) {
      const opacity = clamp(1 - p.age / 0.17, 0, 1);
      c.globalAlpha = opacity;
      c.beginPath();
      c.moveTo(previous.x, previous.y);
      c.lineTo(p.x, p.y);
      c.strokeStyle = '#35f1ff8a';
      c.lineWidth = 24 * opacity;
      c.stroke();
      c.strokeStyle = '#edffff';
      c.lineWidth = 10 * opacity;
      c.stroke();
      previous = p;
    }
    c.globalAlpha = 1;
    if (previous) disk(c, previous.x, previous.y, 10 * (1 - previous.age / 0.17), '#fff');
    if (this.combo >= 3) label(c, this.combo + ' 连击', this.w - 42, 41, 33, '#ffeb76', '#5c1d0a', 'right');
    if (this.stage === 'ready') {
      for (const dir of [-1, 1]) {
        const x = this.w / 2 + dir * Math.min(187, this.w * 0.24);
        const cy = 424;
        rect(c, x - 127, cy - 45, 254, 90, 45, '#34150899');
        if (dir === -1) {
          c.save();
          c.translate(x - 72, cy + 2);
          c.scale(0.73, 0.73);
          drawBomb(c, 40, 0);
          c.restore();
          label(c, '避开炸弹', x + 29, cy + 1, 26, '#ffdfd3', '#41141d');
        } else {
          disk(c, x - 69, cy, 36, '#ffcf36');
          c.strokeStyle = '#ffef98';
          c.lineWidth = 3;
          c.stroke();
          sprite(c, assets, 'token-11', x - 69, cy, 71);
          label(c, '双倍得分', x + 29, cy + 1, 26, '#fff3b1', '#542111');
        }
      }
      const y = 165;
      c.beginPath();
      c.moveTo(this.w * 0.23, y + 28);
      c.quadraticCurveTo(this.w * 0.55, y - 77, this.w * 0.78, y - 6);
      c.strokeStyle = '#fffcadcc';
      c.lineWidth = 7;
      c.stroke();
      c.beginPath();
      c.moveTo(this.w * 0.78 - 24, y - 24);
      c.lineTo(this.w * 0.78, y - 6);
      c.lineTo(this.w * 0.78 - 30, y + 7);
      c.stroke();
    }
    c.restore();
  }
}

function drawWhole(c: Paint, assets: Sprites, f: Fruit) {
  if (!sprite(c, assets, 'token-' + f.kind, 0, 0, 2.3 * f.r)) disk(c, 0, 0, f.r, juices[f.kind]);
}
function drawHalf(c: Paint, assets: Sprites, f: Half) {
  c.save();
  c.translate(f.x, f.y);
  c.rotate(f.rotation + f.line);
  c.globalAlpha = clamp((0.72 - f.age) * 4, 0, 1);
  c.save();
  c.beginPath();
  c.rect(-f.r * 2, 0, f.r * 4, f.side * f.r * 2);
  c.clip();
  c.rotate(-f.line);
  drawWhole(c, assets, f);
  c.restore();
  const size = f.r * 0.78;
  c.beginPath();
  c.ellipse(0, 0, size, Math.min(size * 0.29, 2 + f.age * 64), 0, 0, TAU);
  c.fillStyle = juices[f.kind];
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#ffedaa';
  c.stroke();
  c.restore();
}
function drawBomb(c: Paint, r: number, t: number) {
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, -r + 4);
  c.quadraticCurveTo(-6, -r - 28, 21, -r - 21);
  c.strokeStyle = '#e4c28a';
  c.lineWidth = 7;
  c.stroke();
  disk(c, 21, -r - 21, 8 + 2 * Math.sin(t * 28), '#ff9122');
  disk(c, 21, -r - 21, 4, '#fff18b');
  rect(c, -12, -r - 10, 24, 19, 5, '#43445c');
  const shade = c.createRadialGradient(-14, -17, 3, -7, -8, r);
  shade.addColorStop(0, '#69718c');
  shade.addColorStop(1, '#101027');
  disk(c, 0, 0, r + 3, '#ff675d');
  disk(c, 0, 0, r, shade);
  c.rotate(0.14);
  c.beginPath();
  c.moveTo(-13, -13);
  c.lineTo(13, 13);
  c.moveTo(-13, 13);
  c.lineTo(13, -13);
  c.strokeStyle = '#ff725d';
  c.lineWidth = 9;
  c.stroke();
}
