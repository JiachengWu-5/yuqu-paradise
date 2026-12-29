import { COLS, ARENA_ROWS } from './board';
import { useLayoutEffect, useRef } from 'react';
import { captain, type Arena, type Flash } from './battle';
import { links } from './game';

const tau = Math.PI * 2;
type Pen = CanvasRenderingContext2D;
function line(c: Pen, x: number, y: number, u: number, v: number, tint: string, width: number) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = tint;
  c.lineWidth = width;
  c.stroke();
}
function ring(c: Pen, x: number, y: number, r: number, tint: string, width: number) {
  c.strokeStyle = tint;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.stroke();
}
function star(c: Pen, x: number, y: number, r: number, color: string) {
  c.beginPath();
  for (let i = 0; i < 12; i++) {
    const theta = (i * Math.PI) / 6;
    const d = i % 2 === 1 ? 0.22 * r : i % 3 === 0 ? r : 0.72 * r;
    c.lineTo(x + d * Math.cos(theta), y + d * Math.sin(theta));
  }
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
// A filled, tapering arc reads as a talon rather than a line joining two units.
function cut(c: Pen, x: number, y: number, theta: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(theta);
  c.beginPath();
  c.moveTo(-r * 0.54, -r);
  c.quadraticCurveTo(r * 1.2, 0, -r * 0.54, r);
  c.quadraticCurveTo(r * 0.58, 0, -r * 0.54, -r);
  c.fillStyle = color;
  c.fill();
  c.restore();
}
function effect(c: Pen, f: Flash, w: number, h: number, full: boolean) {
  const age = 1 - f.ttl / f.duration;
  const hit = ((f.tx + 0.5) * w) / COLS,
    v = ((f.ty + 0.5) * h) / ARENA_ROWS;
  const x = ((f.x + 0.5) * w) / COLS,
    y = ((f.y + 0.5) * h) / ARENA_ROWS;
  const dx = hit - x,
    dy = v - y;
  const theta = Math.atan2(dy, dx);
  const major = f.bonus || f.big;
  const colour =
    f.kind === 'enemy'
      ? '#fe653e'
      : f.kind === 'shield'
        ? '#79edff'
        : f.kind === 'heal'
          ? '#54ee97'
          : f.bonus
            ? '#ffd143'
            : f.camp === -1
              ? f.color
              : links[f.camp][2];
  const heal = f.kind === 'heal' || f.kind === 'pact';
  const t = Math.min(1, age / (major ? 0.8 : 0.7));
  if (t >= 1) return;
  c.globalAlpha = Math.min(1, (1 - t) * 1.48);
  if (heal) {
    if (t < 0.55 && full) line(c, x, y, hit, v, colour, 2.6);
    ring(c, hit, v, 12 + 34 * t, colour, 3.5);
    if (f.kind === 'heal') {
      line(c, hit - 9, v, hit + 9, v, '#f5fff0', 5);
      line(c, hit, v - 9, hit, v + 9, '#f5fff0', 5);
    }
    return;
  }
  const melee = f.kind === 'talon' || (f.kind === 'enemy' && Math.hypot(dx, dy) < 156);
  if (!melee && t < 0.56) {
    const u = Math.min(1, t * 6.3);
    const headX = x + dx * u,
      headY = y + dy * u;
    const tail = Math.max(0, u - 0.99 + 1.55 * t);
    const tailX = x + dx * tail,
      tailY = y + dy * tail;
    if (full) line(c, tailX, tailY, headX, headY, f.camp < 0 ? '#95292280' : '#203e5366', major ? 12 : 7);
    line(c, tailX, tailY, headX, headY, colour, major ? 8 : 5);
    line(c, tailX, tailY, headX, headY, '#fffedb', major ? 3 : 2);
    if (f.kind === 'arrow') {
      for (const dir of [-1, 1]) {
        const a = theta + dir * 0.54;
        line(c, headX, headY, headX - 14 * Math.cos(a), headY - 14 * Math.sin(a), '#fff9ac', 4);
      }
    }
  } else if (melee) {
    const angle = theta + (f.id % 2 ? 1 : -1) * (t * 1.35 - 0.86);
    const r = (major ? 66 : 44) * (0.69 + t * 0.74);
    cut(c, hit, v, angle, r, colour);
    if (full) cut(c, hit - Math.cos(angle) * 4, v - Math.sin(angle) * 4, angle, r * 0.85, '#fff5cf');
  }
  const r = major ? 57 : 32;
  if (f.kind === 'finisher' && t < 0.62 && full) {
    if (f.camp === 2) {
      line(c, hit - 33, 0, hit, v, '#eb4d1da1', 23);
      line(c, hit - 33, 0, hit, v, '#fff1a7', 9);
    } else if (f.camp === 4) {
      for (let j = 0; j < 3; j++) {
        const a = (j * Math.PI) / 3;
        line(
          c,
          hit - 33 * Math.cos(a),
          v - 33 * Math.sin(a),
          hit + 33 * Math.cos(a),
          v + 33 * Math.sin(a),
          '#d3fbff',
          5,
        );
      }
    } else if (f.camp === 5) cut(c, hit, v, theta + 1.6 + t * 3, 63, '#ffeb95');
  }
  if (major || f.kind === 'shield') {
    ring(c, hit, v, 14 + r * t, colour, f.bonus ? 7 : 4);
    if (full) ring(c, hit, v, 11 + r * t, '#fffcef', 1.7);
  }
  if (t < 0.65) {
    star(c, hit, v, r * (0.84 - t), colour);
    star(c, hit, v, r * (0.6 - 0.8 * t), '#fffbe0');
  }
  if (!full) return;
  const num = f.bonus ? 12 : major ? 8 : 5;
  for (let j = 0; j < num; j++) {
    const a = (tau * j) / num + f.id * 1.3;
    const d = 10 + (1 - (1 - t) ** 2) * r * (0.45 + (j % 4) * 0.37);
    const u = Math.cos(a),
      v0 = Math.sin(a);
    const m = hit + u * d,
      n = v + v0 * d + 13 * t * t;
    if (f.bonus && j % 2 === 0) star(c, m, n, 7 * (1 - t) + 2, '#fff4a8');
    else
      line(
        c,
        m,
        n,
        m + u * (1 - t) * 17,
        n + v0 * (1 - t) * 17,
        j % 2 === 0 ? '#fff9bc' : colour,
        j % 3 === 0 ? 4 : 2.3,
      );
  }
}

function aura(c: Pen, g: Arena, w: number, h: number, full: boolean) {
  const a = captain(g),
    core = g.core;
  if (!a || !core || core.glow <= 0) return;
  const p = Math.min(1, 1 - core.glow / 1.22),
    colour = links[core.camp][2];
  const x = ((a.x + 0.5) * w) / COLS,
    y = ((a.y + 0.5) * h) / ARENA_ROWS;
  const radius = 38 + (1 - (1 - p) ** 3) * w * 0.6;
  c.globalAlpha = (1 - p) * 0.42;
  ring(c, x, y, radius, colour, 16);
  c.globalAlpha = (1 - p) * 0.85;
  ring(c, x, y, radius - 6, '#fffde4', 3);
  if (full) {
    for (let j = 0; j < 14; j++) {
      const t = (tau * j) / 14 + p * 0.42;
      const u = x + Math.cos(t) * radius,
        v = y + Math.sin(t) * radius;
      if (core.camp === 1 || core.camp === 3) {
        c.beginPath();
        c.ellipse(u, v, 14, 5, t + 1, 0, tau);
        c.fillStyle = colour;
        c.fill();
      } else star(c, u, v, 12, colour);
    }
    if (core.camp === 0) {
      const edge = h * (1.14 - 2.12 * p);
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        for (let j = 0; j <= w; j += 7) c.lineTo(j, edge + 12 * k + 12 * Math.sin(j * 0.035 + k + p * 11));
        c.lineWidth = 6;
        c.strokeStyle = k === 1 ? '#fffbe6' : '#56e3ef';
        c.stroke();
      }
    }
  }
}
// One layer and no timers for projectiles and particles. Pausing the simulation
// freezes these effects too. Scale to physical screen size, with a cap for tablets.
export function Impacts({ g, motion }: { g: Arena; motion: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = ref.current,
      pen = el?.getContext('2d');
    if (!el || !pen) return;
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, motion ? 2 : 1.25, 1600 / w);
    const px = Math.round(w * dpr),
      py = Math.round(h * dpr);
    if (el.width !== px || el.height !== py) {
      el.width = px;
      el.height = py;
    }
    const unit = py / 400,
      width = px / unit;
    pen.setTransform(unit, 0, 0, unit, 0, 0);
    pen.clearRect(0, 0, width, 400);
    pen.lineCap = 'round';
    aura(pen, g, width, 400, motion);
    for (const f of g.effects.slice(motion ? -30 : -14)) effect(pen, f, width, 400, motion);
    pen.globalAlpha = 1;
  });
  return <canvas className="rk-rays" aria-hidden ref={ref} />;
}
