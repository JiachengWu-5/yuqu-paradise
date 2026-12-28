import { ReleasedBirds } from '../birds/flight';
import {
  ArcadeScene,
  clamp,
  disk,
  label,
  rect,
  type ArcadeSetup,
  type Gesture,
  type Paint,
  type Sprites,
} from './core';

type Bonus = 'multi' | 'expand' | 'laser' | 'guard';
interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ghosts: { x: number; y: number }[];
}
interface Block {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  max: number;
  color: number;
  hit: number;
  bonus: Bonus | null;
}
interface Drop {
  x: number;
  y: number;
  kind: Bonus;
}

const colors = ['#ff638f', '#ffab4c', '#ffe65a', '#4af5c8', '#42c7ff', '#a080ff', '#fa7de4'];
const names = { multi: '分裂球', expand: '超长挡板', laser: '穿透火球', guard: '底线护盾' };
const mark = { multi: '×3', expand: '↔', laser: '»', guard: '◆' };
const shades = { multi: '#71f6ff', expand: '#a0ff9b', laser: '#ffc365', guard: '#ed93ff' };
const paddleY = 489;
const radius = 11;
const kinds: Bonus[] = ['multi', 'expand', 'laser', 'guard'];
export class Bricks extends ArcadeScene {
  readonly left: number;
  readonly right: number;
  paddle: number;
  target: number;
  balls: Ball[] = [];
  blocks: Block[] = [];
  drops: Drop[] = [];
  docked = true;
  level = 1;
  shield = false;
  wide = 0;
  fire = 0;
  broken = 0;
  paddleFlash = 0;
  private total = 0;
  private clearAfter = 0;
  readonly freed = new ReleasedBirds();
  private hits = 0;
  private lastBonus = 0;
  private idleFlight = 0;
  charge = 0;
  zaps: { x: number; y: number; start: number; age: number }[] = [];

  constructor(config: ArcadeSetup) {
    super(config);
    this.left = Math.max(28, (this.w - 1120) / 2);
    this.right = this.w - this.left;
    this.hp = [6, 5, 4][this.difficulty];
    this.paddle = this.target = this.w / 2;
    this.build();
  }
  get width() {
    const base = (this.right - this.left) * [0.245, 0.208, 0.172][this.difficulty];
    return Math.min(this.right - this.left - 12, Math.max(138, base) * (this.wide > 0 ? 1.58 : 1));
  }
  get speed() {
    return [470, 535, 605][this.difficulty] + (this.level - 1) * 34 + Math.min(100, this.hits * 3);
  }
  get waiting() {
    return this.clearAfter > 0;
  }
  private info() {
    this.status = '第 ' + this.level + ' / 3 轮';
    this.detail = this.docked
      ? '点击发球'
      : this.fire > 0
        ? '穿透 ' + this.fire.toFixed(1) + ' 秒'
        : this.wide > 0
          ? '加宽 ' + this.wide.toFixed(1) + ' 秒'
          : '剩余 ' + this.blocks.length + ' 块';
    this.progress = 1 - this.blocks.length / this.total;
  }
  private build() {
    const n = this.w < 790 ? 9 : 12;
    const rows = this.level + 3;
    const size = (this.right - this.left - 14) / n;
    const top = 27;
    const gap = 5;
    const rowH = 37;
    this.blocks = [];
    this.drops = [];
    this.clearAfter = 0;
    this.hits = 0;
    this.idleFlight = 0;
    this.charge = 0;
    this.zaps = [];
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < n; i++) {
        const edge = Math.min(i, n - 1 - i);
        if (this.level === 1 && edge < 2 && r === rows - 1) continue;
        if (this.level === 2 && ((edge < 2 && (r === 1 || r === 3)) || (r === 2 && edge >= 4))) continue;
        if (this.level === 3 && ((r === 0 && edge % 2 === 0) || (r === 3 && edge % 2 === 1))) continue;
        const hp = this.level >= 2 && (r + i) % (this.level === 2 ? 7 : 4) === 0 ? 2 : 1;
        const bonus = (i + r * 3 + this.level) % 7 === 0 ? kinds[this.lastBonus++ % kinds.length] : null;
        this.blocks.push({
          x: this.left + 7 + i * size + gap / 2,
          y: top + r * rowH,
          w: size - gap,
          h: rowH - gap,
          hp,
          max: hp,
          color: (r + this.level + Math.floor(edge / 3)) % colors.length,
          hit: 0,
          bonus,
        });
      }
    this.total = this.blocks.length;
    this.serve();
    this.info();
  }
  private serve() {
    this.docked = true;
    this.balls = [{ x: this.paddle, y: paddleY - radius - 3, vx: 0, vy: 0, ghosts: [] }];
    this.streak(0);
    this.idleFlight = 0;
    this.charge = 0;
  }
  private launch() {
    if (!this.docked || this.waiting || this.settling || this.stage !== 'playing') return;
    this.docked = false;
    const a = this.serveAngle;
    const b = this.balls[0];
    b.vx = Math.sin(a) * this.speed;
    b.vy = -Math.cos(a) * this.speed;
    this.sound('bounce', 1);
    this.ring(b.x, b.y, '#acebff', 44);
    this.info();
  }
  get serveAngle() {
    return this.paddle > this.w / 2 + 0.1 ? -0.28 : 0.28;
  }
  key() {
    this.launch();
  }
  input(kind: Gesture, x: number) {
    if (this.waiting || this.settling) return;
    if (kind === 'down' || kind === 'move') {
      this.target = clamp(x, this.left + this.width / 2, this.right - this.width / 2);
      if (kind === 'down' && this.docked) {
        this.paddle = this.target;
        this.balls[0].x = this.target;
        this.launch();
      }
    }
  }
  private end(won: boolean) {
    this.finish({
      title: won ? '同伴全部获救' : '弹球挑战结束',
      won,
      summary:
        '放飞 ' +
        this.freed.count +
        ' 只鸟 · 击碎 ' +
        this.broken +
        ' 块 · 最佳 ' +
        this.bestCombo +
        ' 连击',
      coins: Math.floor(Math.min(560, this.score / 35)) + (won ? 160 : 0),
    });
  }
  private bonus(kind: Bonus) {
    this.sound('boost', 1);
    this.score += 120;
    this.text(names[kind], this.paddle, paddleY - 52, shades[kind], 27);
    this.burst(this.paddle, paddleY, shades[kind], 18);
    if (kind === 'expand') this.wide = 12;
    if (kind === 'laser') this.fire = 5;
    if (kind === 'guard') this.shield = true;
    if (kind === 'multi') {
      const b = this.balls[0];
      if (!b) return;
      for (const dir of [-1, 1]) {
        if (this.balls.length >= 6) break;
        const a = Math.atan2(b.vx, -Math.abs(b.vy)) + 0.43 * dir;
        this.balls.push({
          x: b.x,
          y: b.y,
          vx: Math.sin(a) * this.speed,
          vy: -Math.max(0.45, Math.cos(a)) * this.speed,
          ghosts: [],
        });
      }
    }
  }
  private collide(b: Ball, block: Block) {
    const px = clamp(b.x, block.x, block.x + block.w),
      py = clamp(b.y, block.y, block.y + block.h);
    const dx = b.x - px,
      dy = b.y - py;
    const len = Math.hypot(dx, dy);
    if (len > radius || block.hp <= 0) return false;
    const nx = dx / (len || 1),
      ny = len ? dy / len : -Math.sign(b.vy);
    const dot = nx * b.vx + ny * b.vy;
    if (this.fire <= 0) {
      if (dot >= 0) return false;
      b.x += nx * (radius - len + 0.1);
      b.y += ny * (radius - len + 0.1);
      b.vx -= 2 * dot * nx;
      b.vy -= 2 * dot * ny;
      this.normalize(b);
    }
    block.hit = 0.14;
    block.hp = this.fire > 0 ? 0 : block.hp - 1;
    this.idleFlight = 0;
    if (block.hp > 0) {
      this.sound('hit', 1);
      this.ring(px, py, 'white', 34);
      return true;
    }
    this.smash(block);
    return true;
  }
  private smash(block: Block) {
    block.hp = 0;
    this.hits++;
    this.broken++;
    this.streak(this.combo + 1);
    const gain = 50 + Math.min(this.combo - 1, 20) * 15 + (block.max - 1) * 50;
    this.score += gain;
    this.sound('brick', this.combo);
    const x = block.x + block.w / 2,
      y = block.y + block.h / 2;
    this.burst(x, y, colors[block.color], 16, 295);
    this.ring(x, y, colors[block.color], 54);
    this.text('+' + gain, x, y + 12, '#fff8da', 22);
    this.impact(this.combo % 5 === 0 ? 5 : 2);
    if (block.bonus) {
      this.drops.push({ kind: block.bonus, x, y });
      const bird = this.freed.add(x, y, this.time, block.color % 3);
      this.encounter(bird);
      this.sound('bird', bird);
    }
  }
  private discharge() {
    this.charge = 0;
    this.idleFlight = 0;
    const targets = this.blocks
      .filter((b) => b.hp > 0)
      .sort((a, b) => Math.abs(a.x + a.w * 0.5 - this.paddle) - Math.abs(b.x + b.w * 0.5 - this.paddle));
    if (!targets.length) return;
    this.sound('boost', 1);
    for (const block of targets.slice(0, 3)) {
      this.zaps.push({ x: block.x + block.w / 2, y: block.y + block.h / 2, start: this.paddle, age: 0 });
      this.smash(block);
    }
    this.text('闪电连击', this.paddle, paddleY - 40, '#8efffc', 26);
  }
  private normalize(b: Ball) {
    const angle = clamp(Math.atan2(Math.abs(b.vx), Math.abs(b.vy)), 0.08, 1.12);
    b.vx = (Math.sign(b.vx) || 1) * this.speed * Math.sin(angle);
    b.vy = (Math.sign(b.vy) || -1) * this.speed * Math.cos(angle);
  }
  private moveBall(b: Ball, dt: number) {
    b.ghosts.push({ x: b.x, y: b.y });
    if (b.ghosts.length > 12) b.ghosts.shift();
    const oldY = b.y;
    b.x += dt * b.vx;
    b.y += dt * b.vy;
    if (b.x - radius < this.left || b.x + radius > this.right) {
      b.x = clamp(b.x, this.left + radius, this.right - radius);
      b.vx *= -1;
      this.sound('bounce', 1);
      this.burst(b.x, b.y, '#81c2ff', 4, 85);
    }
    if (b.y - radius < 0) {
      b.y = radius;
      b.vy = Math.abs(b.vy);
      this.sound('bounce', 1);
    }
    if (
      b.vy > 0 &&
      oldY + radius <= paddleY &&
      b.y + radius >= paddleY &&
      Math.abs(b.x - this.paddle) < this.width * 0.5 + radius * 0.75
    ) {
      const offset = clamp((b.x - this.paddle) / (this.width / 2), -1, 1);
      const target =
        this.blocks.length <= 4 || this.idleFlight > 5
          ? this.blocks.reduce((a, z) => (Math.abs(z.x - b.x) < Math.abs(a.x - b.x) ? z : a))
          : null;
      const aim = target ? Math.atan2(target.x + target.w * 0.5 - b.x, paddleY - target.y) : 0;
      const angle = target && Math.abs(offset) < 0.48 ? clamp(aim, -1.1, 1.1) : offset * 1.12;
      b.vx = Math.sin(angle) * this.speed;
      b.vy = -Math.cos(angle) * this.speed;
      if (Math.abs(b.vx) < 30 && !target) b.vx = (b.x < this.w / 2 ? 1 : -1) * 68;
      b.y = paddleY - radius - 0.1;
      this.sound('bounce', 2);
      this.burst(b.x, paddleY, '#8cffff', 10, 160);
      this.paddleFlash = 0.13;
      this.streak(0);
      this.charge++;
      if (this.charge >= 4 || this.idleFlight > 4.8) this.discharge();
    }
    if (this.shield && b.vy > 0 && b.y >= this.h - radius - 8) {
      this.shield = false;
      b.y = this.h - radius - 9;
      b.vy = -Math.abs(b.vy);
      this.ring(b.x, b.y, shades.guard, 98);
      this.sound('cash', 1);
    }
    if (b.y > 285) return;
    for (const block of this.blocks) {
      if (block.y - b.y > radius || b.y - block.y - block.h > radius) continue;
      if (this.collide(b, block) && this.fire <= 0) break;
    }
  }
  tick(dt: number) {
    for (const z of this.zaps) z.age += dt;
    this.zaps = this.zaps.filter((z) => z.age < 0.27);
    if (this.clearAfter > 0) {
      this.clearAfter -= dt;
      if (this.clearAfter <= 0) {
        this.level++;
        this.hp = Math.min(6, this.hp + 1);
        this.build();
      }
      return;
    }
    this.paddleFlash = Math.max(0, this.paddleFlash - dt);
    const half = this.width / 2;
    if (this.axis) this.target = this.paddle + this.axis * dt * 930;
    this.target = clamp(this.target, this.left + half, this.right - half);
    this.paddle = clamp(
      this.paddle + clamp(this.target - this.paddle, -dt * 2200, dt * 2200),
      this.left + half,
      this.right - half,
    );
    if (this.docked) {
      this.balls[0].x = this.paddle;
      return;
    }
    this.wide = Math.max(0, this.wide - dt);
    this.fire = Math.max(0, this.fire - dt);
    this.idleFlight += dt;
    for (const b of this.blocks) b.hit = Math.max(0, b.hit - dt);
    for (const b of this.balls) this.moveBall(b, dt);
    this.blocks = this.blocks.filter((b) => b.hp > 0);
    this.balls = this.balls.filter((b) => b.y < this.h + radius);
    if (!this.blocks.length) {
      this.progress = 1;
      this.balls = [];
      this.drops = [];
      this.score += 750;
      this.impact(7);
      this.sound('clear', 1);
      if (this.level === 3) this.end(true);
      else {
        this.announce(this.hp < 6 ? '全清 · 生命 +1' : '全清 · 下一轮', '#a6ffd1');
        this.clearAfter = 1;
      }
      return;
    }
    if (!this.balls.length) {
      this.hp--;
      this.drops = [];
      this.sound('hurt', 1);
      this.impact(6, '#ff6789');
      if (this.hp === 0) {
        this.end(false);
        return;
      }
      this.serve();
      this.info();
      return;
    }
    for (const drop of this.drops) {
      drop.y += dt * 238;
      if (Math.abs(drop.y - paddleY) < 24 && Math.abs(drop.x - this.paddle) < half + 16) {
        this.bonus(drop.kind);
        drop.y = this.h + 40;
      }
    }
    this.drops = this.drops.filter((d) => d.y < this.h + 20);
    this.info();
  }
  draw(c: Paint, assets: Sprites) {
    paintBricks(this, c, assets);
  }
}

function paintBricks(g: Bricks, c: Paint, assets: Sprites) {
  const { left, right, paddle, width, time } = g;
  c.save();
  c.strokeStyle = '#829cfd20';
  c.lineWidth = 1.3;
  c.beginPath();
  for (let i = 0; i <= 18; i++) {
    const x = left + ((right - left) * i) / 18;
    c.moveTo(x, 0);
    c.lineTo(x, g.h);
  }
  for (let y = 0; y < g.h; y += 54) {
    c.moveTo(left, y);
    c.lineTo(right, y);
  }
  c.stroke();
  for (const x of [left - 6, right + 6]) {
    rect(c, x - 6, 0, 12, g.h, 5, '#282c7b');
    rect(c, x - 2, 0, 4, g.h, 2, '#67ecfe');
    for (let i = 0; i < 8; i++) rect(c, x - 5, i * 86, 10, 36, 4, '#a6faff');
  }
  const ready = g.stage === 'ready';
  for (const b of g.blocks) {
    const { x, y, w, h, bonus } = b;
    const col = colors[b.color];
    rect(c, x, y + 2, w, h, 8, '#080f34');
    rect(c, x, y, w, h, 8, b.hit > 0 ? '#ffffff' : col);
    rect(c, x + 1.5, y + h * 0.58, w - 3, h * 0.39, 7, '#08072d42');
    rect(c, x + 3, y + 2, w - 6, h * 0.42, 7, '#ffffff3e');
    rect(c, x + 8, y + 3, w - 16, 2, 1, '#ffffffac');
    if (b.hp === 2) {
      rect(c, x + 3, y + 2, 5, h - 5, 3, '#211456a1');
      rect(c, x + w - 8, y + 2, 5, h - 5, 3, '#211456a1');
    }
    if (bonus) {
      const face = assets.get('birds-0'),
        mx = x + w * 0.5,
        my = y + h * 0.5;
      const size = Math.min(h + 1, w * 0.48);
      rect(c, mx - size * 0.92, y + 2, size * 1.84, h - 4, 7, '#171430da');
      if (face)
        c.drawImage(face, (b.color % 3) * 288, 0, 288, 288, mx - size * 0.87, my - size * 0.5, size, size);
      label(c, mark[bonus], mx + size * 0.43, my + 1, 16, shades[bonus], '');
    }
  }
  g.freed.draw(c, assets, time, g.w, g.reduced);
  for (const ray of g.zaps) {
    c.save();
    c.globalAlpha = 1 - ray.age / 0.27;
    c.beginPath();
    c.moveTo(ray.start, paddleY);
    for (let i = 1; i < 10; i++)
      c.lineTo(
        ray.start + ((ray.x - ray.start) * i) / 10 + (i % 2 ? 8 : -8),
        paddleY + ((ray.y - paddleY) * i) / 10,
      );
    c.lineTo(ray.x, ray.y);
    c.lineWidth = 12;
    c.strokeStyle = '#5bf8ff70';
    c.stroke();
    c.lineWidth = 4;
    c.strokeStyle = '#f3ffff';
    c.stroke();
    c.restore();
  }
  for (const d of g.drops) {
    disk(c, d.x, d.y, 25, shades[d.kind] + '5a');
    disk(c, d.x, d.y, 21, shades[d.kind]);
    disk(c, d.x, d.y, 17, '#171437');
    label(c, mark[d.kind], d.x, d.y, 20, shades[d.kind], '');
  }
  if (g.shield) {
    rect(c, left, g.h - 13, right - left, 10, 4, '#992fff');
    rect(c, left, g.h - 12, right - left, 4, 2, '#ffd5ff');
  }
  if (g.docked) {
    c.setLineDash([6, 10]);
    c.lineWidth = 3;
    c.strokeStyle = '#a9edffb5';
    c.beginPath();
    c.moveTo(paddle, paddleY - 20);
    c.lineTo(paddle + Math.tan(g.serveAngle) * 120, paddleY - 140);
    c.stroke();
    c.setLineDash([]);
    if (!ready) label(c, '点击发球', g.w / 2, 305, 30, '#a7f8ff');
  }
  for (const ball of g.balls) {
    const fire = g.fire > 0;
    if (!g.eco && ball.ghosts.length > 1) {
      ball.ghosts.forEach((p, i) => {
        c.globalAlpha = (i / ball.ghosts.length) * 0.65;
        disk(c, p.x, p.y, ((i + 1) / ball.ghosts.length) * radius, fire ? '#ff9659' : '#49bbff');
      });
      c.globalAlpha = 1;
    }
    disk(c, ball.x, ball.y, radius + 7, fire ? '#ff87369c' : '#66bdff69');
    disk(c, ball.x, ball.y, radius + 3, fire ? '#ff9c32' : '#76d9ff');
    disk(c, ball.x, ball.y, radius, fire ? '#fff598' : '#f1fcff');
    disk(c, ball.x - 3, ball.y - 3, radius * 0.46, 'white');
  }
  const px = paddle - width / 2,
    py = paddleY;
  const fade = c.createLinearGradient(0, py, 0, py + 28);
  fade.addColorStop(0, '#b4efff');
  fade.addColorStop(0.18, g.wide > 0 ? '#64ffcb' : '#26d7ff');
  fade.addColorStop(1, '#23388f');
  rect(c, px - 4, py - 4, width + 8, 36, 18, '#4d94ff46');
  rect(c, px, py, width, 28, 14, g.paddleFlash > 0 ? 'white' : fade);
  rect(c, px + 16, py + 5, width - 32, 18, 9, '#0b255e');
  rect(c, px + 25, py + 9, width - 50, 7, 4, g.wide > 0 ? '#83ffbe' : '#84f0ff');
  for (let i = 0; i < 4; i++)
    rect(c, paddle - 63 + 32 * i, py + 35, 29, 6, 3, i < g.charge ? '#6effff' : '#7fb7ff52');
  if (g.combo > 1) label(c, g.combo + ' 连击', right - 13, 307, 31, '#ffec7f', '#251547', 'right');
  if (!g.eco && !g.reduced) {
    c.globalAlpha = 0.48 + Math.sin(time * 3) * 0.22;
    rect(c, px + 35, py + 9, width - 70, 3, 2, 'white');
  }
  c.restore();
}
