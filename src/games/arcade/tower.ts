import { birdFlight } from '../birds/flight';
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

export interface Floor {
  x: number;
  w: number;
  index: number;
  occupiedAt?: number;
  resident?: number;
}
interface Falling extends Floor {
  vx: number;
  vy: number;
  fall: number;
  spin: number;
  angle: number;
}
const colors = [
  ['#bd7542','#783f31','#ffda94'],
  ['#387e72','#1c4c49','#96ca9e'],
  ['#b34e38','#873a26','#f6b275'],
  ['#daa03e','#985126','#f7dc84'],
  ['#547f92','#284a69','#afd7d8'],
  ['#b87260','#743e35','#ffc395'],
];
const floorH = 61;
const baseline = 465;
const milestone = 20;

/** The overlap is the only part supported, except for the perfect snap allowance. */
export function landFloor(base: Floor, block: Floor, tolerance: number) {
  const perfect = Math.abs(base.x - block.x) <= tolerance;
  const x = perfect ? base.x : Math.max(base.x, block.x);
  const w = perfect ? base.w : Math.max(0, Math.min(base.x + base.w, block.x + block.w) - x);
  const side = block.x < base.x ? -1 : 1;
  const excess = perfect ? 0 : block.w - w;
  const extraX = side === -1 ? block.x : block.x + block.w - excess;
  return { x, w, perfect, side, excess, extraX };
}

export class Tower extends ArcadeScene {
  readonly startWidth: number;
  readonly lane: number;
  height = 0;
  camera = 0;
  tower: Floor[] = [];
  pieces: Falling[] = [];
  current: Floor;
  dir = 1;
  perfectCount = 0;
  landing = 0;
  lock = 0;
  dropping = false;
  private ended = false;
  private lastChoice = 0;

  constructor(setup: ArcadeSetup) {
    super(setup);
    this.startWidth = Math.min(372, this.w * 0.39);
    this.lane = Math.min(this.w - 74, this.startWidth * 2.57);
    const x = (this.w - this.startWidth) / 2 - 8;
    this.tower.push({ index: 0, x, w: this.startWidth, occupiedAt: -5 });
    this.current = { index: 1, x: x - this.startWidth * 0.32, w: this.startWidth };
    this.info();
  }
  get top() {
    return this.tower.at(-1)!;
  }
  get speed() {
    return [304, 365, 438][this.difficulty] + Math.min(385, this.height * 12.6);
  }
  get precision() {
    return [22, 16, 12][this.difficulty];
  }
  get low() {
    return Math.max(6, Math.min((this.w - this.lane) / 2, this.top.x - this.current.w * 0.62));
  }
  get high() {
    return Math.min(
      this.w - this.current.w - 25,
      Math.max((this.w + this.lane) / 2 - this.current.w, this.top.x + this.current.w * 0.62),
    );
  }
  floorY(index: number) {
    return baseline + this.camera - index * floorH;
  }
  private info() {
    this.status = this.height + ' 层';
    this.detail =
      '宽度 ' + Math.round((this.top.w / this.startWidth) * 100) + '% · 新住客 ' + this.perfectCount;
    this.progress = this.height >= milestone ? 1 : this.height / milestone;
  }
  onStart() {
    this.lock = 0.06;
  }
  private fall(x: number, w: number, side: number) {
    if (w <= 0) return;
    this.pieces.push({
      index: this.height + 1,
      x,
      w,
      vx: side * 139,
      vy: 37,
      fall: 0,
      angle: 0,
      spin: side * 2.8,
    });
  }
  private build() {
    const result = landFloor(this.top, this.current, this.precision);
    const y = this.floorY(this.current.index);
    this.fall(result.extraX, result.excess, result.side);
    if (result.w < 3) {
      this.dropping = true;
      this.ended = true;
      this.sound('hurt', 1);
      this.impact(7, '#ffcbaa');
      this.finishTower();
      return;
    }
    const next: Floor = { index: ++this.height, x: result.x, w: result.w };
    if (result.perfect) {
      next.occupiedAt = this.time;
      next.resident = this.perfectCount % 3;
      this.encounter(next.resident);
      this.perfectCount++;
      this.streak(this.combo + 1);
      this.sound('perfect', this.combo);
      const extra = this.combo % 3 === 0 && next.w < this.startWidth - 1;
      if (extra) {
        const bonus = Math.min(this.startWidth - next.w, 42);
        next.x = clamp(next.x - bonus / 2, 9, this.w - next.w - bonus - 28);
        next.w += bonus;
      }
      this.impact(4);
      this.text(
        extra ? '完美 · 补宽！' : '完美 ×' + this.combo,
        next.x + next.w * 0.5,
        y - 47,
        '#ffeb6d',
        33,
      );
      this.ring(next.x + next.w * 0.5, y, '#fffdc4', Math.min(176, next.w * 0.68));
      for (const sign of [0, 1]) this.burst(next.x + next.w * sign, y + 19, '#fff7a6', 19, 269);
    } else {
      this.streak(0);
      this.impact(2);
      this.sound('drop', 1);
      this.burst(result.extraX + result.excess * 0.5, y + 32, '#fff6cf', 8, 178);
    }
    const gain = 100 + (result.perfect ? 75 + Math.min(this.combo, 12) * 25 : 0);
    this.score += gain;
    this.text('+' + gain, clamp(next.x + next.w + 78, 60, this.w - 68), y + 19, '#ffffff', 28);
    this.tower.push(next);
    if (this.tower.length > 13) this.tower.shift();
    this.dir = this.height % 2 ? -1 : 1;
    this.current = { index: this.height + 1, x: 0, w: next.w };
    this.current.x = this.dir === 1 ? this.low : this.high;
    this.landing = 0.21;
    this.lock = 0.18;
    this.info();
    if (this.height % milestone === 0) {
      this.lastChoice = this.height;
      this.sound('clear', 1);
      this.announce(this.height + ' 层达成', '#ffed6d');
      this.dropping = true;
    }
  }
  select(id: string) {
    if (this.stage !== 'choice' || !this.options.some((o) => o.id === id)) return;
    this.stage = 'playing';
    this.options = [];
    if (id === 'collect') {
      this.ended = true;
      this.finishTower();
      return;
    }
    this.dropping = false;
    this.lock = 0.16;
    this.sound('boost', 1);
  }
  private finishTower() {
    const won = this.height >= milestone;
    this.finish(
      {
        won,
        title: won ? '云端鸟屋落成' : '再搭一座鸟屋',
        summary: this.height + ' 层 · ' + this.perfectCount + ' 名新住客 · 最高 ' + this.bestCombo + ' 连',
        coins: Math.floor(Math.min(620, this.score / 16)) + (won ? 100 : 0),
      },
      this.ended ? 0.78 : 0.5,
    );
  }
  input(kind: Gesture) {
    if (kind !== 'down' || this.lock > 0 || this.dropping || this.ended || this.stage !== 'playing') return;
    this.build();
  }
  tick(dt: number) {
    this.lock = Math.max(0, this.lock - dt);
    this.landing = Math.max(0, this.landing - dt);
    const follow = Math.max(0, (this.height - 4) * floorH);
    this.camera += (follow - this.camera) * (1 - Math.exp(-13 * dt));
    this.moveDebris(dt);
    this.moveCarriage(dt);
  }
  onSettling(dt: number) {
    this.moveDebris(dt);
  }
  private moveDebris(dt: number) {
    for (const piece of this.pieces) {
      piece.x += piece.vx * dt;
      piece.vy += dt * 1630;
      piece.fall += piece.vy * dt;
      piece.angle += piece.spin * dt;
    }
    this.pieces = this.pieces.filter((p) => this.floorY(p.index) + p.fall < 700);
  }
  private moveCarriage(dt: number) {
    if (this.dropping) {
      if (this.lastChoice === this.height && this.height > 0 && this.bannerTime <= 0.05 && !this.ended) {
        this.options = [
          {
            id: 'continue',
            title: '继续挑战',
            text: '冲击 ' + (this.height + milestone) + ' 层',
            color: '#96f6ea',
          },
          { id: 'collect', title: '收下奖励', text: '本局 ' + this.score + ' 分', color: '#ffdb6a' },
        ];
        this.stage = 'choice';
      }
      return;
    }
    if (this.axis) this.dir = this.axis;
    this.current.x += this.dir * this.speed * dt;
    if (this.current.x >= this.high) {
      this.current.x = this.high;
      this.dir = -1;
    }
    if (this.current.x <= this.low) {
      this.current.x = this.low;
      this.dir = 1;
    }
  }
  draw(c: Paint, assets: Sprites) {
    drawTower(this, c, assets);
  }
}

function polygon(c: Paint, points: number[], color: string) {
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
// A thin coat of paint leaves the timber joints and grain visible.
function siding(c: Paint, w: number, index: number, shadow: string) {
  const count = Math.max(1, Math.floor(w / 71));
  const bay = w / count;
  if (bay < 30) return;
  c.lineWidth = 1.1;
  for (let i = 0; i < count; i++) {
    const left = i * bay;
    for (let n = 0; n < 6; n++) {
      const x = left + (bay * (n + 0.5)) / 6;
      const sw = 2.3 * Math.sin(index * 4 + i + n * 11);
      c.strokeStyle = n % 2 ? shadow + '63' : '#ffffff40';
      c.beginPath();
      c.moveTo(x, 7);
      c.bezierCurveTo(x + sw * 2, 25, x - sw * 2, 28, x, 55);
      c.stroke();
    }
    if (i) {
      rect(c, left - 1.6, 4, 2.6, floorH - 6, 1, shadow + 'af');
      rect(c, left + 0.8, 5, 1.4, floorH - 7, 0.6, '#ffffff68');
    }
    for (const x of [left + 6, left + bay - 6]) {
      disk(c, x, 11, 2.35, shadow);
      disk(c, x - 0.45, 10.35, 1.35, '#ffe9b2');
    }
  }
  rect(c, 0, 1, w, 6, 2, '#ffffff42');
  rect(c, 0, 54, w, 5, 2, shadow + 'a8');
  rect(c, 0, 55, w, 1.4, 0.6, '#ffffff61');
}
function house(c: Paint, f: Floor, g: Tower, assets: Sprites) {
  const { w, index } = f;
  const [body, shadow, light] = colors[index % colors.length];
  const depth = Math.min(23, Math.max(5, w * 0.22));
  const skew = 17;
  polygon(c, [0, 1, depth, -skew, w + depth, -skew, w, 1], light);
  polygon(c, [w - 2, 0, w + depth, -skew, w + depth, floorH - skew, w - 2, floorH], shadow);
  polygon(c, [w, 1, w + depth, -skew, w + depth, 5 - skew, w, 7], body);
  const fill = c.createLinearGradient(0, 0, 0, floorH);
  fill.addColorStop(0, light);
  fill.addColorStop(0.16, body);
  fill.addColorStop(0.83, body);
  fill.addColorStop(1, shadow);
  rect(c, 0, 0, w, floorH, Math.min(w * 0.06, 5), fill);
  rect(c, 1, 1, w - 2, 4, 2, '#ffffff96');
  if (w < 6) return;
  siding(c, w, index, shadow);
  const count = Math.max(1, Math.floor(w / 71));
  const target = Math.floor((count - 1) / 2);
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) * w) / count;
    const size = Math.min(20, (w / count) * 0.37);
    if (size >= 18) {
      // A bevel gives the opening a warm, round wooden frame.
      disk(c, x, 30, size + 2.1, shadow);
      disk(c, x, 30, size + 0.8, '#ffdb91');
    }
    disk(c, x, 30, size, size < 18 ? light : '#ffc36f');
    disk(c, x, 31, size * 0.9, '#753729');
    disk(c, x, 32, size * 0.81, '#351e31');
    if (f.occupiedAt !== undefined && (i === target || (index === 0 && i % 2 === 0))) {
      const img = assets.get('birds-0'),
        id = f.resident ?? (index + i) % 3;
      const age = g.time - f.occupiedAt;
      if (img && (age >= 0.43 || g.reduced)) {
        const b = g.reduced ? 0 : Math.sin(g.time * 3 + index + i) * 1.9;
        const s = Math.min(w + 5, Math.max(14, size * 2.13));
        c.drawImage(img, id * 288, 0, 288, 288, x - s * 0.5, 30 - s * 0.5 + b, s, s);
      } else if (!g.reduced) {
        const t = 1 - clamp(age / 0.43, 0, 1);
        birdFlight(
          c,
          assets,
          id,
          x + (index % 2 ? -1 : 1) * t * 208,
          31 - 55 * Math.sin(t * 2.3),
          43 + t * 26,
          g.time,
          index % 2 === 0,
        );
      }
    }
    rect(c, x - size * 0.86, 48, size * 1.72, 6, 3, '#874127');
    rect(c, x - size * 0.86, 46, size * 1.72, 5, 2, '#eb9650');
    rect(c, x - size * 0.8, 46, size * 1.6, 2.7, 1.3, '#ffecad');
  }
}
function drawTower(g: Tower, c: Paint, assets: Sprites) {
  const { w, h, top } = g;
  c.save();
  const night = Math.min(0.61, g.height / 82);
  c.fillStyle = '#0e2e40';
  c.globalAlpha = night;
  c.fillRect(0, 0, w, h);
  c.globalAlpha = 1;
  if (g.height >= 10)
    for (let i = 0; i < 25; i++) {
      disk(c, (i * 225.91) % w, (i * 147.3 + g.camera * 0.16) % h, 1 + (i % 3) * 0.6, '#fffadbab');
    }
  // The foreground drops away more slowly than the climbing tower.
  const layer = assets.get('bough');
  if (layer) {
    const bottom = h + 8 + g.camera * 0.31;
    const height = Math.max(245, ((w + 22) * layer.naturalHeight) / layer.naturalWidth);
    if (bottom - height < h + 10){
      c.save();
      c.globalAlpha=.4;
      c.drawImage(layer,-11,bottom-height*.55,w+22,height);
      c.restore();
    }
  }
  if (g.tower[0].index === 0 && g.camera < 50) {
    const base = g.tower[0],
      x = base.x - 39,
      y = baseline + g.camera + 57,
      width = base.w + 97;
    polygon(c, [x, y, x + 20, y - 16, x + width + 20, y - 16, x + width, y], '#f3ab5b');
    rect(c, x, y, width, 36, 5, '#96472a');
    rect(c, x, y, width, 6, 3, '#ffcd76');
    rect(c, x + 4, y + 6, width - 8, 3, 1, '#b8642d');
  }
  for (const f of g.tower) {
    const y = g.floorY(f.index);
    if (y > h + 20) continue;
    c.save();
    c.translate(f.x, y + (f === top && g.landing > 0 ? Math.sin(g.landing * 15) * 6 : 0));
    house(c, f, g, assets);
    if (f === top && g.landing > 0) {
      c.globalAlpha = g.landing / 0.21;
      rect(c, 0, 0, f.w, 5, 2, '#fffbd6');
    }
    c.restore();
  }
  if (!g.dropping && g.stage !== 'choice') {
    const moving = g.current;
    const y = g.floorY(moving.index) - 58;
    const inRange = Math.abs(moving.x - top.x) <= g.precision;
    c.save();
    c.setLineDash([8, 9]);
    c.lineWidth = inRange ? 4 : 2;
    c.strokeStyle = inRange ? '#ffffa8' : '#163f82a6';
    for (const x of [top.x, top.x + top.w]) {
      c.beginPath();
      c.moveTo(x, y - 24);
      c.lineTo(x, g.floorY(top.index) - 3);
      c.stroke();
    }
    c.restore();
    c.save();
    c.translate(moving.x, y);
    house(c, moving, g, assets);
    c.restore();
    if (inRange) rect(c, top.x, g.floorY(top.index) - 4, top.w, 7, 3, '#ffffd7');
  }
  for (const piece of g.pieces) {
    c.save();
    c.translate(piece.x + piece.w / 2, g.floorY(piece.index) + piece.fall + 24);
    c.rotate(piece.angle);
    c.translate(-piece.w / 2, -24);
    house(c, piece, g, assets);
    c.restore();
  }
  if (g.combo > 1) label(c, g.combo + ' 连续完美', w - 24, 42, 29, '#fff482', '#602f64', 'right');
  c.restore();
}
