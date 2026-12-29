import { birdArts, drawPortrait } from '../birds/skills';
import { birds } from '../birds/species';
import { birdFlight } from '../birds/flight';
import { clamp, disk, rect, TAU, type Hud, type Paint, type Sprites } from './core';
import type { Blaster } from './blaster';

export const wingNotes = [
  '定住机群与光束',
  '加快 55% 射速',
  '复刻上次鸟技',
  '纵向俯冲',
  '穿透 3 层',
  '全场减速',
  '抵挡伤害',
  '吹退机群',
  '护航鸟立即蓄能',
  '侧翼齐射',
  '修补防线',
  '重创最强目标',
] as const;
export const flightName = (id: number) => birdArts[id].skill;
export function flightNote(id: number) {
  const art = birdArts[id];
  return wingNotes[art.base] + (art.accent ? ' ＋ ' + art.tag.split(' ＋ ')[1] : '');
}
export interface AirHud extends Hud {
  leader: number;
  wing: number;
  guest: number;
  timers: number[];
  level: number;
  rescued: number;
  casting: { id: number; name: string; tip: string } | null;
  focused?: boolean;
  grazes?: number;
}
export interface Trace {
  id: number;
  actual: number;
  from: number;
  target: number;
  y: number;
  start: number;
  arcs: number[][];
}
function streak(c: Paint, color: string, width: number, points: number[][]) {
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.stroke();
}
function ring(c: Paint, x: number, y: number, r: number, color: string, width: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

export function trails(g: Blaster, c: Paint, assets: Sprites) {
  const h = 470;
  const unit = g.unit;
  // Draw both permanent wing birds alongside the craft, with the third
  // passenger circling over the hull until the next cage is opened.
  for (const [i, id] of [g.leader, g.wing, g.guest].entries()) {
    if (id < 0) continue;
    const side = i ? 1 : -1;
    const x = clamp(g.hero + (i === 2 ? 0 : side * 86) * unit, 32, g.w - 32);
    const y = h - (i === 2 ? 77 : 8) * unit + (g.reduced ? 0 : Math.sin(g.time * 3.42 + i) * 5);
    const size = (i === 2 ? 51 : 64) * unit;
    const active = g.waves.some((a) => a.id === id);
    if (active) ring(c, x, y, size * 0.51, birdArts[id].color, 2.3);
    if (id < 3) birdFlight(c, assets, id, x, y, size, g.reduced ? 0 : g.time, i === 1);
    else drawPortrait(c, assets, id, x, y, size * 0.9, true);
  }
  if (g.silence > 0) {
    c.fillStyle = '#65c8f426';
    c.fillRect(g.left, 0, g.right - g.left, g.h);
    for (const enemy of g.foes) {
      if (enemy.kind === 'box') continue;
      const r = enemy.r;
      c.beginPath();
      for (let a = 0; a < 6; a++) {
        const x = enemy.x + Math.cos((TAU * a) / 6) * r * 1.19,
          y = enemy.y + Math.sin((TAU * a) / 6) * r * 1.19;
        if (a) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.closePath();
      c.strokeStyle = '#c2f7ff';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#a4e7fc36';
      c.fill();
    }
  }
  for (const fx of g.waves) {
    const p = clamp((g.time - fx.start) / 1.24, 0, 1);
    const color = birdArts[fx.id].color;
    const k = birds[fx.actual].key;
    const x = fx.from,
      y = h - 12;
    const targetY = fx.y;
    c.save();
    c.globalAlpha = Math.min(1, (1 - p) * 2.1);
    if (!g.reduced) {
      if (k === 'song' || k === 'fan' || k === 'peck' || k === 'dive') {
        const wide = (k === 'dive' ? 58 : k === 'peck' ? 20 : 86) * unit;
        for (const side of [-1, 1]) {
          const xx = x + side * wide;
          rect(c, xx - 6, 0, 12, y, 5, color + '42');
          streak(c, color, 4, [
            [xx, y],
            [xx, Math.max(1, y - 780 * p)],
          ]);
        }
      }
      if (k === 'still' || k === 'echo' || k === 'gaze' || k === 'gust') {
        for (let i = 0; i < 3; i++) {
          const radius = p * 670 - i * 102;
          if (radius > 0) ring(c, x, y, radius, color, 6 - i);
        }
      }
      if (k === 'swoop' || k === 'dive') {
        const sx = k === 'dive' ? x : fx.target;
        const sy = k === 'dive' ? -60 : targetY;
        streak(c, color + '8c', 17 * unit, [
          [x, y],
          [sx, sy],
        ]);
        streak(c, '#fff6d5', 3, [
          [x, y],
          [sx, sy],
        ]);
        ring(c, sx, sy, 20 + p * 90, color, 5);
      }
      if (k === 'guard' || k === 'rally' || k === 'gift') {
        for (let i = 0; i < 8; i++) {
          const a = (TAU * i) / 8 + p * 2;
          disk(c, x + Math.cos(a) * (56 + p * 64), y + Math.sin(a) * (56 + p * 64), 6, color);
        }
      }
      for (const arc of fx.arcs) {
        const [a, b, d, e] = arc;
        streak(c, color, 5, [
          [a, b],
          [(a + d) * 0.5 + 18, (b + e) / 2],
          [d, e],
        ]);
        ring(c, d, e, 12 + p * 42, '#ffe898', 2.8);
      }
    }
    const fly = g.reduced ? 0 : Math.sin(Math.PI * p);
    const tx = clamp(x + (fx.target - x) * fly, 55, g.w - 55),
      ty = y - (y - Math.max(68, targetY)) * fly;
    if (fx.id < 3) birdFlight(c, assets, fx.id, tx, ty, 105 * unit, g.reduced ? 0 : g.time, fx.target < x);
    else drawPortrait(c, assets, fx.id, tx, ty, 76 * unit, true);
    c.restore();
  }
}
