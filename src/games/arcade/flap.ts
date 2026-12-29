import { birdArts } from '../birds/skills';
import { profileSheets } from '../birds/flight';
import {
  ArcadeScene,
  clamp,
  disk,
  label,
  rect,
  TAU,
  type ArcadeSetup,
  type Gesture,
  type Paint,
  type Sprites,
} from './core';

export const flightTarget = 15;
export const styles = ['缓降', '高跳', '羽毛双倍', '吸引金羽', '穿网加分', '滑翔'];
export const flightHelp = [
  '下坠慢，容易保持高度',
  '振翅更高，适合跨越高低差',
  '每次收集金羽得分翻倍',
  '拾取范围扩大近六成，擦边也能收集',
  '穿过一道障碍额外得 5 分',
  '限制下坠速度，低空更稳',
];
export const traitOf = (id: number) =>
  id < 3 ? id : [0, 1, 2, 4, 3, 5, 0, 5, 2, 1, 3, 4][birdArts[id].base];

export type Gap = {
  x: number;
  center: number;
  half: number;
  net: boolean;
  passed: boolean;
  feather: boolean;
  id: number;
};
const radius = 16,
  halfWidth = 29;
const runway = 517;
const gateSpacing = 276;

function line(c: Paint, tint: string, width: number, x: number, y: number, x2: number, y2: number) {
  c.beginPath();
  c.strokeStyle = tint;
  c.lineWidth = width;
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
function leaf(c: Paint, x: number, y: number, s: number, tint: string, angle: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.fillStyle = tint;
  c.beginPath();
  c.ellipse(0, 0, s, s * 0.5, 0, 0, TAU);
  c.fill();
  line(c, '#fff0b54d', 1.54, -s * 0.84, 0, s * 0.7, 0);
  c.restore();
}
function barrier(c: Paint, g: Gap, edge: number, top: boolean) {
  const h = top ? edge : 540 - edge;
  c.save();
  c.translate(g.x, edge);
  if (top) c.scale(1, -1);
  if (g.net) {
    c.beginPath();
    c.rect(-halfWidth, 0, 2 * halfWidth, h);
    c.clip();
    c.fillStyle = '#2d2844a1';
    c.fillRect(-halfWidth, 0, 2 * halfWidth, h);
    for (let y = -70; y < h + 66; y += 24) {
      for (const dir of [-1, 1]) {
        line(c, '#d2b787', 2.9, -32, y, 32, y + dir * 55);
        line(c, '#533541', 1, -32, y + 1, 32, y + dir * 55 + 1);
      }
    }
    for (const x of [-26, 26]) line(c, '#622d27', 6, x, 0, x, h);
  } else {
    const bark = c.createLinearGradient(-29, 0, 29, 0);
    bark.addColorStop(0, '#45293a');
    bark.addColorStop(0.11, '#75412e');
    bark.addColorStop(0.25, '#cb7639');
    bark.addColorStop(0.34, '#e89447');
    bark.addColorStop(0.55, '#ab5433');
    bark.addColorStop(0.94, '#59293a');
    rect(c, -halfWidth, 0, 2 * halfWidth, h + 2, 8, bark);
    for (let j = 0; j < h / 37; j++) {
      const dx = 21 * Math.cos(g.id * 7 + j * 13),
        y = 40 * j;
      line(c, '#f5b15c83', 1.6, dx, y + 3, dx + 0.4, y + 25);
      line(c, '#40252b66', 2.5, dx + 3, y + 12, dx + 3, y + 34);
      leaf(c, -26, y + 42, 10, '#276742', -0.2);
      leaf(c, 25, y + 21, 8.2, '#508641', 0.61);
    }
  }
  c.restore();
  c.save();
  c.translate(g.x, edge);
  if (top) c.scale(1, -1);
  const ink = g.net ? '#de694a' : '#b1cb61';
  rect(c, -32, -0.6, 64, 15, 6, g.net ? '#832c34' : '#264531');
  rect(c, -31, 1, 62, 8.8, 5, ink);
  rect(c, -25, 1.6, 46, 2, 1, '#fff7a7');
  if (g.net) {
    for (let j = 0; j < 4; j++) line(c, '#a93a41', 4, -21 + 14 * j, 2, -26 + 14 * j, 9);
    for (const dy of [17, 22]) line(c, '#ffd881', 2, -29, dy, 29, dy - 3);
  } else {
    for (let k = 0; k < 7; k++) {
      const x = (k - 3) * 10;
      leaf(c, x, 16 + (k % 2) * 5, 12, k % 2 ? '#73aa37' : '#4b8c3f', 0.81 * Math.sin(k));
    }
    for (const x of [-13, 12]) disk(c, x, 17, 3.7, '#f4ce45');
  }
  c.restore();
}
function collectable(c: Paint, x: number, y: number, phase: number) {
  disk(c, x, y, 21 + 1.8 * Math.sin(phase), '#fffbab6b');
  c.save();
  c.translate(x, y);
  c.rotate(0.49 + 0.09 * Math.sin(phase));
  c.beginPath();
  c.ellipse(0, -2, 8.1, 16.8, 0, 0, TAU);
  c.fillStyle = '#ffc235';
  c.fill();
  c.strokeStyle = '#fffad0';
  c.lineWidth = 2.25;
  c.stroke();
  line(c, '#aa5320', 2.2, 0, 20, 0, -12);
  for (let i = -1; i < 2; i++) line(c, '#fff0a1', 2.3, 1, i * 6 + 4, 6, i * 6);
  c.restore();
}
export class Flap extends ArcadeScene {
  lead = 0;
  y = 254;
  vy = 0;
  gates: Gap[] = [];
  through = 0;
  feathers = 0;
  distance = 0;
  flapAge = 0;
  private next = 0;
  private since = -1;
  private last = 256;
  private dead = false;
  get x() {
    return Math.min(305, Math.max(142, this.w * 0.239));
  }
  get speed() {
    return [204, 230, 249][this.difficulty] + Math.min(85, this.through * 2.5);
  }
  get trait() {
    return traitOf(this.lead);
  }
  get gravity() {
    return this.trait === 0 ? 1035 : 1220;
  }
  get hud() {
    return { ...super.hud, lead: this.lead };
  }
  constructor(config: ArcadeSetup, lead = 0) {
    super(config);
    if (birdArts[lead]) this.lead = lead;
    this.status = '穿越 0 / ' + flightTarget;
    this.detail = birdArts[this.lead].name + ' · ' + styles[this.trait];
    this.seedRoute();
  }
  fitPreview(width: number) {
    if (this.stage !== 'ready') return;
    this.w = width;
    this.seedRoute();
  }
  private seedRoute() {
    this.gates = [];
    this.last = 256;
    this.next = 0;
    for (let x = this.x + Math.min(this.w * 0.47, 352); x < this.w + gateSpacing; x += gateSpacing)
      this.add(x);
  }
  private add(x: number) {
    const id = this.next++;
    const half = [112, 97, 87][this.difficulty] - Math.min(23, id * 1.16);
    let center = this.last;
    if (id) {
      const bump = this.range(38, 84 + Math.min(36, id * 3)) * (this.random() < 0.5 ? 1 : -1);
      const lo = half + 52,
        hi = runway - half - 49;
      center = clamp(this.last + bump, lo, hi);
      if (Math.abs(center - this.last) < 24) center = clamp(this.last - bump, lo, hi);
    }
    this.last = center;
    this.gates.push({
      id,
      x,
      center,
      half,
      net: id % 3 === 2 || (id > 9 && id % 4 === 0),
      passed: false,
      feather: true,
    });
  }
  select(id: string) {
    if (this.stage !== 'ready' || !/^bird-\d{1,2}$/.test(id) || !birdArts[+id.slice(5)]) return;
    this.lead = Number(id.slice(5));
    this.detail = birdArts[this.lead].name + ' · ' + styles[this.trait];
    this.sound('bird', birdArts[this.lead].base);
  }
  onStart() {
    this.flap();
  }
  private flap() {
    if (this.time - this.since < 0.088 || this.dead || this.settling) return;
    this.since = this.time;
    this.flapAge = 0;
    this.vy = [-304, -381, -338, -338, -338, -338][this.trait];
    this.sound('flap', 1);
    this.burst(this.x - 17, this.y + 8, '#fff6ae', 6, 91, 'drop');
    this.ring(this.x - 10, this.y + 12, '#fff9bd', 24);
  }
  input(t: Gesture) {
    if (t === 'down' && this.stage === 'playing') this.flap();
  }
  private crash(reason: string) {
    if (this.dead) return;
    this.dead = true;
    this.sound('hurt', 1);
    this.impact(7, '#ff835e');
    this.burst(this.x, this.y, '#ffd45d', 19, 192, 'drop');
    const won = this.through >= flightTarget;
    this.finish(
      {
        won,
        title: won ? '顺利迁徙' : '再扑一次翅膀',
        coins: Math.floor(this.score / 5) + (won ? 130 : 0),
        summary: reason + ' · 穿过 ' + this.through + ' 道 · 金羽 ' + this.feathers,
      },
      0.58,
    );
  }
  onSettling(dt: number) {
    this.vy += this.gravity * dt;
    this.y = clamp(this.y + this.vy * dt, radius, runway - radius);
  }
  tick(dt: number) {
    this.flapAge += dt;
    const travel = this.speed * dt;
    this.distance += travel;
    this.vy = Math.min(this.trait === 5 ? 294 : 571, this.vy + dt * this.gravity);
    this.y += dt * this.vy;
    if (this.y <= radius || this.y >= runway - radius) {
      this.crash(this.y <= radius ? '飞得太高了' : '落到水面');
      return;
    }
    for (const gate of this.gates) {
      gate.x -= travel;
      const dx = this.x - gate.x;
      const dy = Math.abs(this.y - gate.center);
      const side = Math.max(0, Math.abs(dx) - halfWidth);
      const mouth = Math.max(0, gate.half - dy);
      if (side * side + mouth * mouth < radius * radius) {
        this.crash(gate.net ? '撞到捕鸟网' : '碰到树干');
        return;
      }
      if (gate.feather && dx * dx + dy * dy < (this.trait === 3 ? 54 : 34) ** 2) {
        gate.feather = false;
        this.feathers++;
        this.streak(this.combo + 1);
        const bonus = (this.trait === 2 ? 2 : 1) * (10 + Math.min(10, this.combo * 2));
        this.score += bonus;
        this.encounter(this.lead);
        this.sound('pop', Math.min(7, this.combo));
        this.ring(gate.x, gate.center, '#fbee56', 43);
        this.burst(gate.x, gate.center, '#ffe071', 11, 165);
        this.text('金羽 +' + bonus, this.x + 27, this.y - 31, '#ffe450', 18);
      }
      if (!gate.passed && dx >= halfWidth + radius) {
        gate.passed = true;
        if (gate.feather) this.streak(0);
        this.through++;
        this.encounter(this.lead);
        const points = this.trait === 4 ? 30 : 25;
        this.score += points;
        this.text('+' + points, this.x - 43, this.y - 29, '#e1ffbd', 16);
        this.progress = Math.min(1, this.through / flightTarget);
        this.status = '穿越 ' + this.through + (this.through < flightTarget ? ' / ' + flightTarget : ' 道');
        this.detail = '金羽 ' + this.feathers + ' · 连收 ' + this.combo;
        this.sound(this.through % 5 === 0 ? 'boost' : 'cash', 1);
        if (this.through === flightTarget) this.text('迁徙成功', this.w * 0.76, 80, '#ffdf69', 28);
      }
    }
    if (this.gates[0].x < -60) this.gates.shift();
    let last = this.gates.at(-1)?.x ?? this.x + 110;
    while (last < this.w + gateSpacing) {
      last += gateSpacing;
      this.add(last);
    }
  }
  draw(c: Paint, assets: Sprites) {
    const bg = assets.get('dusk');
    if (bg) {
      const k = Math.max((this.w + 48) / bg.naturalWidth, 566 / bg.naturalHeight);
      c.drawImage(
        bg,
        -21 - Math.sin(this.distance * 0.001) * 16,
        -14,
        bg.naturalWidth * k,
        bg.naturalHeight * k,
      );
    } else {
      c.fillStyle = '#ea997c';
      c.fillRect(-14, -14, this.w + 28, 568);
    }
    for (let i = 0; i < 16; i++) {
      const x = this.w + 120 - ((i * 337 + this.distance * 0.15) % (this.w + 218)),
        y = 45 + ((i * 121) % 374);
      c.beginPath();
      c.ellipse(x, y, 57, 8, 0, 0, TAU);
      c.fillStyle = '#fffce61e';
      c.fill();
    }
    for (const gate of this.gates) {
      if (gate.x > this.w + 50) continue;
      barrier(c, gate, gate.center - gate.half, true);
      barrier(c, gate, gate.center + gate.half, false);
      if (gate.feather && !gate.passed) collectable(c, gate.x, gate.center, this.time * 5 + gate.id);
    }
    rect(c, -16, runway, this.w + 32, 42, 0, '#286157');
    for (let j = 0; j < this.w / 15 + 3; j++) {
      const x = j * 15 - (this.distance % 15);
      disk(c, x, runway + 6, 9, '#fff1ba');
      disk(c, x, runway + 9, 8.53, '#4c9184');
    }
    if (!this.eco && this.stage === 'playing')
      for (let i = 0; i < 6; i++) {
        const x = this.x - 35 - 11 * i;
        disk(
          c,
          x,
          this.y - this.vy * 0.014 * i + Math.cos(i + this.time * 15) * 3.7,
          4 - 0.53 * i,
          '#fff9b99e',
        );
      }
    c.save();
    c.translate(this.x, this.y);
    c.rotate(clamp(this.vy * 0.00102, -0.44, 0.79));
    const sheet = assets.get(profileSheets[Math.floor(this.lead / 12)]);
    if (sheet?.naturalWidth) {
      const frame = this.stage === 'ready' ? 1 : Math.min(9, Math.floor(this.flapAge * 31));
      c.drawImage(sheet, 104 * frame, 104 * (this.lead % 12), 104, 104, -47, -46, 94, 94);
    } else disk(c, 0, 0, radius, '#ffdf56');
    c.restore();
    if (this.stage === 'playing') {
      label(c, String(this.through), this.w * 0.5, 52, 45, '#fffce5', '#414057');
    }
  }
}
