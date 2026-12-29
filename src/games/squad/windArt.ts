import { rearFlight } from '../birds/flight';
import { birdArts } from '../birds/skills';
import { TAU, clamp, disk, label, rect, type Sprites, type Paint } from '../arcade/core';
import { screenX, scaleAt, groundY } from './projection';
import type { Squad } from './Squad';
import type { Bot } from './types';

function path(c: Paint, color: string, stroke: number, points: number[][]) {
  c.beginPath();
  for (const [i, [x, y]] of points.entries()) {
    if (!i) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.lineWidth = stroke;
  c.strokeStyle = color;
  c.stroke();
}
function poly(c: Paint, ink: string, points: number[][]) {
  c.beginPath();
  for (const [i, [x, y]] of points.entries())
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
}
function snow(c: Paint, x: number, y: number, s: number) {
  for (let j = 0; j < 3; j++) {
    const a = (j * TAU) / 6,
      dx = s * Math.cos(a),
      dy = s * Math.sin(a);
    path(c, '#efffff', 1.28, [
      [x + dx, y + dy],
      [x - dx, y - dy],
    ]);
  }
}
export function drawSupport(g: Squad, c: Paint) {
  const z = g.reach,
    y = groundY(z),
    x = screenX(g.w, -5.1, z),
    end = g.w - x;
  const expanded = g.reachGlow > 0;
  const ink = expanded ? '#ffd977' : '#bdf9ea';
  c.save();
  c.setLineDash([6, 4]);
  path(c, '#001e33a6', 4, [
    [x, y],
    [end, y],
  ]);
  path(c, ink, 1.45, [
    [x, y],
    [end, y],
  ]);
  c.setLineDash([]);
  const n = clamp(end - 15, 5, g.w - 48);
  rect(c, n, y - 10, 43, 19, 7, '#0a2b37ed');
  label(c, z + ' m', n + 21, y - 1, 11.4, ink, '');
  if (expanded) {
    const p = 1 - g.reachGlow / 1.3;
    c.globalAlpha = 1 - p;
    const d = groundY(z - 4 + 4 * p);
    path(c, ink, 4, [
      [x, d],
      [end, d],
    ]);
  }
  c.restore();
}
export function drone(g: Squad, c: Paint, b: Bot, x: number, y: number, s: number) {
  const wing = Math.sin(b.age * 16),
    focus = x + Math.sin(b.age * 8) * s * 0.03;
  c.save();
  c.translate(focus, y - (0.88 + 0.06 * wing) * s);
  c.rotate(0.14 * Math.sin(b.age * 2.4));
  for (const side of [-1, 1]) {
    rect(c, side * 0.39 * s - 0.13 * s, -s * 0.1, s * 0.26, s * 0.24, s * 0.05, '#df6e39');
    path(c, '#263344', s * 0.105, [
      [0, 0],
      [side * s * 0.4, 0],
      [side * s * 0.4, -s * 0.23],
    ]);
    path(c, '#ccfff7', 2.1, [
      [side * s * 0.42 - s * 0.24, -s * 0.23],
      [side * s * 0.42 + s * 0.24, -s * 0.23],
    ]);
  }
  rect(c, -s * 0.32, -s * 0.18, s * 0.64, s * 0.47, 0.16 * s, '#152735');
  rect(c, -s * 0.29, -s * 0.2, s * 0.58, 0.23 * s, 0.09 * s, '#ffa056');
  disk(c, 0, 0.09 * s, 0.16 * s, '#0e1d33');
  disk(c, 0, 0.09 * s, 0.1 * s, '#f94935');
  disk(c, 0.02 * s, 0.07 * s, 0.042 * s, '#ffe2b3');
  c.restore();
  if (!g.eco)
    path(c, '#ff987873', 1, [
      [x, y - s * 0.44],
      [x - s * 0.4, y],
      [x + s * 0.4, y],
      [x, y - s * 0.44],
    ]);
}
export function hitMarks(g: Squad, c: Paint) {
  c.save();
  for (const f of g.impacts) {
    const p = f.age / 0.18,
      x = screenX(g.w, f.x, f.z),
      y = groundY(f.z) - (f.heavy ? 1.55 : 0.7) * scaleAt(g.w, f.z);
    const size = (f.critical ? 16 : f.heavy ? 12 : 8) * (1.45 - p);
    c.globalAlpha = 1 - p;
    const color = f.critical || f.far ? '#ffb832' : '#65effd';
    const points = Array.from({ length: 12 }, (_, i) => {
      const r = size * (i % 2 === 0 ? (i % 4 === 0 ? 1.2 : 0.78) : 0.35),
        a = (i * TAU) / 12 + p;
      return [x + r * Math.cos(a), y + r * Math.sin(a)];
    });
    poly(c, color, points);
    disk(c, x, y, size * 0.36, '#ffffe9');
  }
  c.restore();
}
export function windArt(g: Squad, c: Paint, sprites: Sprites) {
  const cx = screenX(g.w, g.x, 0);
  c.save();
  c.lineCap = 'round';
  if (g.still > 0) {
    for (const f of g.enemies) {
      if (f.health <= 0 || f.z > 34 || (!f.boss && f.id % (g.eco ? 6 : 3))) continue;
      const x = screenX(g.w, f.x, f.z),
        y = groundY(f.z),
        r = scaleAt(g.w, f.z) * (f.boss ? 1.9 : 0.69);
      const ice = [
        [x - r, y],
        [x - r * 0.82, y - r * 1.8],
        [x, y - r * 2.4],
        [x + r * 0.89, y - r * 1.65],
        [x + r, y],
        [x - r, y],
      ];
      poly(c, '#68e0ff69', ice);
      path(c, '#c2ffffce', 1.5, ice);
      snow(c, x, y - r, r * 0.45);
    }
  }
  if (g.reduced) {
    c.restore();
    return;
  }
  for (const f of g.wakes) {
    const art = birdArts[f.id],
      p = clamp(f.age / 1.24, 0, 1);
    const z = 1 + 30 * p,
      x = screenX(g.w, f.x, z),
      y = groundY(z) - 20;
    const targetY = groundY(f.z) - 22,
      targetX = screenX(g.w, f.target, f.z);
    const u = scaleAt(g.w, z);
    const tone = art.color;
    c.save();
    c.globalAlpha = Math.min(1, (1 - p) * 3.8);
    if (f.level === 0 || f.level === 2 || f.id === 2) {
      for (let k = 0; k < 3; k++) {
        const r = (p * 1.5 - k * 0.19) * g.w * 0.63;
        if (r <= 0) continue;
        c.beginPath();
        c.ellipse(x, y, r, r * 0.43, 0, 0, TAU);
        c.strokeStyle = k === 1 ? '#fffbd9' : tone;
        c.lineWidth = (1 - p) * 4 + 1;
        c.stroke();
      }
      if (f.level === 0)
        for (let i = 0; i < 12; i++)
          snow(c, g.w * ((i * 0.317 + 0.14) % 1), y + Math.sin(i) * 25, 3 + (i % 4));
    }
    if (f.level === 1) {
      for (let i = 0; i < 9; i++) {
        const k = p * 1.65 - i * 0.075;
        if (k < 0 || k > 1) continue;
        const d = 381 - k * 302,
          tx = cx + Math.cos(k * 7 + i) * g.w * 0.24;
        disk(c, tx, d, 4, '#ffbd96');
        path(c, '#fff3ce', 2.4, [
          [tx + 3, d],
          [tx + 4, d - 12],
          [tx + 10, d - 9],
        ]);
        path(c, '#ff785ba6', 2, [
          [tx - 6, d + 10],
          [tx - 10, d + 18],
        ]);
      }
    }
    if ([3, 4, 9].includes(f.level)) {
      const rails = f.level === 3 ? [0] : f.level === 4 ? [-0.8, 0, 0.8] : [-2.4, 2.4];
      for (const offset of rails) {
        const from = screenX(g.w, f.x, 0) + offset * 5;
        const tx = x + offset * u;
        path(c, tone + '88', f.level === 3 ? 21 : 9, [
          [from, 398],
          [tx, y],
        ]);
        path(c, '#ffffdc', 2.1, [
          [from, 398],
          [tx, y],
        ]);
      }
    }
    if (f.level === 5) {
      c.fillStyle = '#3d29762e';
      c.fillRect(0, 0, g.w, 540);
      for (const side of [-1, 1]) {
        const xx = g.w / 2 + side * 27;
        poly(c, '#ffcc77', [
          [xx - side * 23, 110],
          [xx + side * 21, 98],
          [xx + side * 6, 120],
        ]);
        disk(c, xx, 110, 5, '#25163d');
      }
    }
    if (f.level === 6 || f.level === 8 || f.level === 10) {
      const r = (f.level === 6 ? 92 : 68) * (1 - (1 - p) ** 3);
      c.beginPath();
      c.arc(cx, 415, r, Math.PI, TAU);
      c.fillStyle = tone + '30';
      c.fill();
      c.strokeStyle = tone;
      c.lineWidth = 2.6;
      c.stroke();
      for (let i = 0; i < 9; i++) {
        const a = (i / 9 + p * 0.68) * TAU;
        disk(c, cx + Math.cos(a) * r, 394 - 62 * p + Math.sin(a) * r * 0.51, 4, i % 2 ? '#fff' : tone);
      }
    }
    if (f.level === 7)
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(x - u * 4, y + 22 * i);
        c.quadraticCurveTo(x, y + 48 + 22 * i, x + u * 4, y + 22 * i);
        c.strokeStyle = i % 2 ? tone : '#fffbe8';
        c.lineWidth = 4 * (1 - p) + 1;
        c.stroke();
      }
    if (f.level === 11) {
      const r = 25 + 38 * (1 - p);
      c.beginPath();
      c.arc(targetX, targetY, r, 0, TAU);
      c.lineWidth = 2;
      c.strokeStyle = tone;
      c.stroke();
      path(c, '#ffba5eae', 10, [
        [targetX + 64, -10],
        [targetX, targetY],
      ]);
      path(c, '#fff', 2, [
        [targetX + 64, -10],
        [targetX, targetY],
      ]);
    }
    if (!g.companions.includes(f.id))
      rearFlight(c, sprites, f.id, clamp(x, 25, g.w - 25), y - 21, 54, g.time);
    c.restore();
  }
  c.restore();
}

// The mesh travels during the actual warning interval, slowed with the truck
// by a heron's freeze. Its leading edge reaches the player at the hit time.
export function mesh(g: Squad, c: Paint) {
  const b = g.boss,
    a = g.alarm;
  if (!b || !a || a.fired) return;
  const phase = clamp(1 - a.left / a.period, 0, 1);
  const z = b.z * (1 - phase),
    span = scaleAt(g.w, z);
  const y = groundY(z) - 16;
  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';
  for (const lane of a.zones) {
    const x = screenX(g.w, b.x + (lane.x - b.x) * Math.min(1, phase * 2.18), z);
    const r = span * lane.radius * (0.33 + 0.67 * Math.min(1, phase * 2.4));
    const n = Math.max(4, Math.ceil(r * 0.135));
    const edge = (j: number, d = 0) => [
      x + ((j / n) * 2 - 1) * r,
      y - 7 + 9 * Math.sin((Math.PI * j) / n) + d,
    ];
    for (let j = 0; j < n; j++) {
      const a = edge(j),
        d = edge(j + 1),
        l = edge(j + 0.5, -8);
      path(c, '#762d19', 3.1, [a, l, d]);
      path(c, '#ffd591', 1.4, [a, l, d]);
    }
    const ledge = Array.from({ length: n + 1 }, (_, j) => edge(j));
    path(c, '#822821', 4, ledge);
    path(c, '#fff4b7', 1.8, ledge);
    for (const [cx, cy] of ledge) {
      disk(c, cx, cy, 5, '#872c1d');
      disk(c, cx, cy, 3.75, '#ff7544');
      disk(c, cx - 1, cy - 1, 1.65, '#fff9c4');
    }
  }
  // Mark only positions reachable by the captain, even in a full formation.
  const bound = Math.min(4.25, g.sideBound);
  const valid = (x: number) => a.zones.every((h) => Math.abs(h.x - x) > h.radius + 0.14);
  let left: number | null = null;
  for (let k = 0; k <= 41; k++) {
    const pos = (k / 20 - 1) * bound;
    if (k <= 40 && valid(pos)) {
      left ??= pos;
      continue;
    }
    if (left === null) continue;
    if (pos - left > 0.31) {
      const x = screenX(g.w, (left + pos - bound / 20) / 2, 0);
      const cy = groundY(0) - 5;
      c.beginPath();
      c.ellipse(x, cy, 17, 11, 0, 0, TAU);
      c.fillStyle = '#10584cde';
      c.fill();
      path(c, '#71ffc1', 3, [
        [x - 8, cy - 1],
        [x - 2, cy + 5],
        [x + 8, cy - 5],
      ]);
    }
    left = null;
  }
  c.restore();
}
