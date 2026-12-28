import type { AppSettings } from '../../platform/types';

export const HEIGHT = 540;
export const TAU = Math.PI * 2;
export type Mode = 'squad' | 'blaster' | 'slice' | 'tower' | 'flap';
export type Paint = CanvasRenderingContext2D;
export type Sprites = Map<string, HTMLImageElement>;
export type Cue =
  | 'discovery' | 'flock'
  | 'bird'
  | 'gate'
  | 'flap'
  | 'fire'
  | 'hit'
  | 'pop'
  | 'boom'
  | 'boost'
  | 'hurt'
  | 'cash'
  | 'slice'
  | 'bounce'
  | 'brick'
  | 'drop'
  | 'perfect'
  | 'clear';
export type Gesture = 'down' | 'move' | 'up' | 'cancel';
export type Stage = 'ready' | 'playing' | 'choice' | 'finished';
export interface ArcadeSetup {
  width: number;
  difficulty: AppSettings['difficulty'];
  cue?: (kind: Cue, intensity: number) => void;
  random?: () => number;
  onBird?: (id: number) => void;
}
export interface Pick {
  id: string;
  bird?:number;
  promote?:boolean;
  title: string;
  text: string;
  color: string;
}
export interface Result {
  title: string;
  won: boolean;
  summary: string;
  coins: number;
}
export interface Hud {
  stage: Stage;
  score: number;
  combo: number;
  hp: number;
  status: string;
  detail: string;
  progress: number;
  options: Pick[];
  result: Result | null;
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax,
    dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
}

export function rect(
  c: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
) {
  if (w <= 0 || h <= 0) return;
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else c.rect(x, y, w, h);
  c.fillStyle = fill;
  c.fill();
}
export function disk(c: Paint, x: number, y: number, r: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
export function label(
  c: Paint,
  txt: string,
  x: number,
  y: number,
  size: number,
  color = '#fff',
  edge = '#111a3b',
  align: CanvasTextAlign = 'center',
) {
  c.font = '900 ' + size + 'px "Microsoft YaHei", "PingFang SC", system-ui, sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = Math.max(2, size * 0.18);
    c.strokeText(txt, x, y);
  }
  c.fillStyle = color;
  c.fillText(txt, x, y);
}
export function sprite(
  c: Paint,
  assets: Sprites,
  id: string,
  x: number,
  y: number,
  size: number,
  height = size,
) {
  const img = assets.get(id);
  if (!img?.naturalWidth) return false;
  c.drawImage(img, x - size / 2, y - height / 2, size, height);
  return true;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  g: number;
  size: number;
  color: string;
  age: number;
  life: number;
  style: 'spark' | 'drop' | 'ring' | 'text';
  value?: string;
}
export abstract class ArcadeScene {
  w: number;
  readonly h = HEIGHT;
  readonly difficulty: number;
  readonly random: () => number;
  readonly sound: (kind: Cue, intensity: number) => void;
  stage: Stage = 'ready';
  time = 0;
  score = 0;
  combo = 0;
  bestCombo = 0;
  hp = 0;
  detail = '';
  status = '';
  progress = 0;
  options: Pick[] = [];
  result: Result | null = null;
  reduced = false;
  eco = false;
  axis = 0;
  shake = 0;
  flash = 0;
  flashColor = '#fff';
  particles: Particle[] = [];
  banner = '';
  bannerTime = 0;
  bannerColor = '#ffdf71';
  private pending: Result | null = null;
  private readonly seen = new Set<number>();
  private readonly onBird?: ArcadeSetup['onBird'];

  // Save actual interactions immediately, even for an unfinished round. Avoid
  // doing synchronous storage work every time the same bird appears again.
  protected encounter(id: number) {
    if (this.seen.has(id)) return;
    this.seen.add(id);
    this.onBird?.(id);
  }
  private finishDelay = 0;

  constructor(setup: ArcadeSetup) {
    this.w = setup.width;
    this.difficulty = setup.difficulty === 'easy' ? 0 : setup.difficulty === 'hard' ? 2 : 1;
    this.random = setup.random ?? Math.random;
    this.onBird = setup.onBird;
    this.sound = setup.cue ?? (() => {});
  }
  get settling() {
    return this.pending != null;
  }
  get hud(): Hud {
    const { stage, score, combo, hp, status, detail, options, result } = this;
    return {
      stage,
      score,
      combo,
      hp,
      status,
      detail,
      options,
      result,
      progress: clamp(this.progress, 0, 1),
    };
  }
  begin() {
    if (this.stage !== 'ready') return;
    this.stage = 'playing';
    this.onStart();
  }
  onStart() {}
  onSettling(_dt: number) {}
  select(_id: string) {}
  fitPreview?(width: number): void;
  abstract input(type: Gesture, x: number, y: number): void;
  abstract tick(dt: number): void;
  abstract draw(c: Paint, assets: Sprites): void;
  key() {
    this.input('down', this.w / 2, this.h / 2);
  }
  interrupt() {
    this.axis = 0;
    this.input('cancel', 0, 0);
  }
  range(a: number, b: number) {
    return mix(a, b, this.random());
  }
  streak(n: number) {
    this.combo = n;
    this.bestCombo = Math.max(n, this.bestCombo);
  }
  announce(value: string, color = '#ffe387', duration = 0.85) {
    this.banner = value;
    this.bannerTime = duration;
    this.bannerColor = color;
  }
  finish(result: Result, delay = 0.58) {
    if (this.result || this.pending) return;
    this.pending = result;
    this.finishDelay = delay;
    this.axis = 0;
  }
  impact(strength: number, color = '#fff') {
    if (this.reduced) return;
    this.shake = Math.max(this.shake, strength);
    if (strength >= 5) {
      this.flash = Math.max(this.flash, Math.min(0.19, strength * 0.013));
      this.flashColor = color;
    }
  }
  text(value: string, x: number, y: number, color = '#fff', size = 25) {
    const life = 0.65;
    this.particles.push({
      style: 'text',
      x: clamp(x, 38, this.w - 38),
      y: Math.max(45, y),
      vx: 0,
      vy: -83,
      g: 49,
      size,
      color,
      value,
      age: 0,
      life,
    });
  }
  burst(x: number, y: number, color: string, n = 13, speed = 245, style: 'drop' | 'spark' = 'spark') {
    if (this.reduced) n = 2;
    else if (this.eco) n = Math.ceil(n * 0.45);
    // Cosmetic randomness is kept independent of gameplay randomness.
    const rnd = Math.random;
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        v = speed * (0.26 + rnd() * 0.84);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 54,
        g: style === 'drop' ? 610 : 325,
        color: i % 5 === 0 && style === 'spark' ? '#fffce2' : color,
        size: 3 + rnd() * (style === 'spark' ? 4 : 8),
        age: 0,
        life: 0.22 + rnd() * 0.32,
        style,
      });
    }
  }
  ring(x: number, y: number, color: string, size = 72) {
    this.particles.push({ style: 'ring', x, y, color, size, age: 0, life: 0.34, vx: 0, vy: 0, g: 0 });
  }
  update(dt: number) {
    if (this.stage !== 'playing') return;
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 36);
    this.flash = Math.max(0, this.flash - dt * 0.85);
    this.bannerTime -= dt;
    const list = this.particles;
    let index = 0;
    for (const p of list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      list[index++] = p;
    }
    list.length = index;
    if (index > 240) list.splice(0, index - 240);
    if (this.pending) {
      this.onSettling(dt);
      this.finishDelay -= dt;
      if (this.finishDelay <= 0) {
        this.result = this.pending;
        this.pending = null;
        this.stage = 'finished';
      }
    } else this.tick(dt);
  }
  render(c: Paint, assets: Sprites) {
    c.save();
    if (this.shake > 0 && !this.reduced)
      c.translate(Math.cos(this.time * 120) * this.shake, Math.sin(this.time * 213) * this.shake * 0.6);
    this.draw(c, assets);
    c.save();
    c.lineCap = 'round';
    for (const p of this.particles) {
      const t = p.age / p.life,
        alpha = 1 - t;
      c.globalAlpha = Math.min(1, alpha * 2.9);
      if (p.style === 'text') {
        label(c, p.value!, p.x, p.y, p.size * (1 + Math.max(0, 0.23 - t)), p.color);
      } else if (p.style === 'ring') {
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1 - alpha * alpha), 0, TAU);
        c.strokeStyle = p.color;
        c.lineWidth = 1 + alpha * 5;
        c.stroke();
      } else if (p.style === 'drop') disk(c, p.x, p.y, p.size * alpha, p.color);
      else {
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.046, p.y - p.vy * 0.046);
        c.strokeStyle = p.color;
        c.lineWidth = p.size * alpha;
        c.stroke();
      }
    }
    if (this.flash > 0 && !this.reduced) {
      c.globalAlpha = this.flash;
      c.fillStyle = this.flashColor;
      c.fillRect(0, 0, this.w, this.h);
    }
    c.restore();
    c.restore();
    if (this.bannerTime > 0) {
      c.save();
      c.globalAlpha = Math.min(1, this.bannerTime * 3.8);
      label(
        c,
        this.banner,
        this.w / 2,
        this.h * 0.43 - Math.max(0, 0.25 - this.bannerTime) * 70,
        43,
        this.bannerColor,
      );
      c.restore();
    }
  }
}
