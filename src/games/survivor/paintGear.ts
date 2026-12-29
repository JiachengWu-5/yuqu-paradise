import { birdFlight } from '../birds/flight';
import { disk, label, TAU, type Paint, type Sprites } from '../arcade/core';
import { ALT_LEVEL, arsenal, linked } from './loadout';
import type { Field } from './field';
import type { Shine, Survival } from './game';
import { supplies } from './rescue';

// Rounded line symbols, shared by all viewport scales. No emoji font dependency in WebView.
const shapes = [
  'M-8 -8 V1 A8 8 0 0 0 8 1 V-8 M-8 -3 H-6 M8 -3 H6',
  'M0 -7 A7.5 7.5 0 1 0 .1 -7 M2 -7 Q3 -12 7 -10 M9 -7 L10 -6',
  'M0 -10 V10 M-9 -5 L9 5 M-9 5 L9 -5 M-3 -8 L0 -5 L3 -8 M-3 8 L0 5 L3 8',
  'M0 10 Q-9 5 -8 -6 L0 -9 L8 -6 Q9 5 0 10 M-3 0 L-1 3 L4 -3',
  'M-9 9 L4 -4 M-6 5 Q-8 -8 8 -9 Q9 3 2 5 L-6 5 M2 -2 H7',
  'M-2 -6 A7 7 0 1 0 4 2 L10 -2 V-6 H-2 M-4 1 H-2 M-4 -9 L-6 -11',
  'M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z M7 -8 L8 -9',
  'M-9 4 H9 Q6 0 6 -2 A6 6 0 0 0 -6 -2 Q-6 0 -9 4 M-3 8 Q0 11 3 8 M0 -8 V-10',
  'M0 -4 C-13 -9 -10 11 -2 8 H2 C10 11 13 -9 0 -4 M0 -4 Q0 -10 5 -10 M-4 1 H4 M0 -2 V4',
];
const marks: Path2D[] = [];
function loop(c: Paint, r: number, color: string, width = 2, part = 1, from = -Math.PI / 2) {
  c.beginPath();
  c.strokeStyle = color;
  c.lineWidth = width;
  c.arc(0, 0, r, from, from + TAU * part);
  c.stroke();
}

export function drawSupplies(c: Paint, g: Survival, reduced: boolean) {
  for (const t of g.drops) {
    const [title, , tint] = supplies[t.item];
    c.save();
    c.translate(t.x, t.y + (reduced ? 0 : 2 * Math.sin(g.time * 4)));
    c.globalAlpha = t.left < 2 && !reduced ? 0.76 + 0.24 * Math.cos(g.time * 12) : 1;
    disk(c, 0, 0, 22, tint + '44');
    disk(c, 0, 0, 17, '#082a29');
    loop(c, 16, tint, 2.5, t.left / 14);
    c.strokeStyle = tint;
    c.lineWidth = t.item === 0 ? 4.8 : 2.3;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke((marks[t.item] ??= new Path2D(shapes[t.item])));
    label(c, title, 0, -26, 11.5, tint, '#071f1d');
    c.restore();
  }
}

export function drawField(c: Paint, g: Survival, f: Field, assets: Sprites, reduced: boolean) {
  const { radius: r, age, life, kind } = f;
  const progress = age / life;
  if (kind === 'dive' || kind === 'ray' || kind === 'thunder') return;
  c.save();
  c.translate(f.x, f.y);
  c.lineCap = 'round';
  const spin = reduced ? 0 : age * 4;
  if (kind === 'fire' || kind === 'ember') {
    c.globalAlpha = Math.min(1, (life - age) * 3);
    disk(c, 0, 0, r, '#ff682421');
    disk(c, 0, 0, r * 0.7, '#ff84201e');
    loop(c, r, '#ff915982', 1.8);
    c.rotate(spin * 0.27);
    for (let i = 0; i < (reduced ? 3 : 8); i++) {
      c.rotate(TAU / 8);
      loop(c, r * (0.58 + (i % 3) * 0.16), i % 2 ? '#ff995aa5' : '#ffdc7fb0', 2.4, 0.062);
      disk(c, 0, r * (0.42 + 0.25 * Math.sin(spin + i)), 2.3, '#ffcf84be');
    }
  } else if (kind === 'wind') {
    const burning = linked(g.levels, 6);
    disk(c, 0, 0, r, burning ? '#ff865a20' : '#77ffd529');
    c.rotate(spin * 1.6);
    for (let i = 0; i < 3; i++) {
      c.rotate(TAU / 3);
      loop(c, r, burning ? '#ffb36fdf' : '#93ffe4bf', 3.1, 0.23);
      loop(c, r * 0.65, '#e0ffdaaa', 1.8, 0.16, i);
    }
  } else if (kind === 'nut' || kind === 'seed' || kind === 'star') {
    const meteor = kind === 'star';
    const color = meteor ? '#ff9f64' : '#ffd47b';
    disk(c, 0, 0, r, color + '1f');
    loop(c, r, color + '85', 1.5, progress);
    loop(c, r * (1 - progress), color + '9d', 1.7);
    const x = meteor ? (1 - progress) * 114 : 0;
    const y = meteor ? (progress - 1) * 195 : -33 * Math.sin(Math.PI * progress);
    c.translate(x, y);
    if (meteor) {
      c.fillStyle = '#ff945c8c';
      c.beginPath();
      c.moveTo(33, -66);
      c.lineTo(-12, -7);
      c.lineTo(12, 7);
      c.closePath();
      c.fill();
      disk(c, 0, 0, 13, color);
      disk(c, 0, 0, 8.2, '#ffefb6');
    } else {
      c.rotate(spin);
      disk(c, 0, 0, 8.5, '#77442b');
      disk(c, 0, 0, 6, '#e59442');
      loop(c, 7, '#ffe193', 3, 0.43, Math.PI);
      disk(c, -1, -8, 2.8, '#b9db60');
    }
  } else if (kind === 'nest' || kind === 'shade' || kind === 'sting') {
    if (kind === 'nest') {
      disk(c, 0, 6, 17, '#60431c');
      loop(c, 20, '#ffd680', 3, 1 - progress);
      birdFlight(c, assets, f.bird, 0, -3, 44, g.time, f.x > g.x);
      loop(c, 17, '#d29452', 4, 0.36, 0.41);
    } else if (kind === 'shade') {
      c.globalAlpha = 0.58;
      disk(c, 0, 0, 30, '#d9a6ff50');
      loop(c, 30, '#e3cbff', 2.5, 1 - progress);
      birdFlight(c, assets, f.bird, 0, 0, 58, g.time, g.px < 0);
    } else birdFlight(c, assets, f.bird, 0, 0, 35, g.time * 1.7, Math.cos(f.dx + f.age * 8) > 0);
  } else if (kind === 'moon') {
    c.rotate(f.dx + spin * 2);
    loop(c, r * 0.69, '#9cbaffba', 7, 0.6);
    loop(c, r * 0.77, '#f6ffff', 2.5, 0.52);
    disk(c, 0, -r * 0.69, 3.5, '#ffeab3');
  } else if (kind === 'trail') {
    c.globalAlpha = Math.min(1, (life - age) * 2.2);
    c.rotate(0.78);
    c.fillStyle = '#6ffeff91';
    c.beginPath();
    c.ellipse(0, 0, 5.5, 16, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#e9ffff';
    c.fillRect(-0.9, -14, 1.8, 34);
    loop(c, 16, '#a3faffac', 1.3, 1 - progress);
  } else if (kind === 'vine') {
    c.globalAlpha = Math.min(1, (life - age) * 2.6);
    disk(c, 0, 0, r, '#86e9681f');
    c.rotate(spin * 0.21);
    for (let i = 0; i < 7; i++) {
      c.rotate(TAU / 7);
      c.beginPath();
      c.moveTo(r, 0);
      c.quadraticCurveTo(0.59 * r, 0.19 * r, 0.62 * r, 0.78 * r);
      c.strokeStyle = '#a7ee71b0';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#beff85ad';
      c.beginPath();
      c.ellipse(r, 0, 3, 8, 0.7, 0, TAU);
      c.fill();
    }
  }
  c.restore();
}

export function drawShot(c: Paint, b: Survival['bolts'][number]) {
  const color = b.type === 6 ? '#fff475' : b.type === 10 ? '#adfaff' : arsenal[b.weapon].color;
  c.save();
  c.translate(b.x, b.y);
  c.rotate(Math.atan2(b.dy, b.dx));
  if (b.type === 9 || b.type === 10) {
    c.rotate(b.age * 11);
    c.fillStyle = color;
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.beginPath();
      c.ellipse(4, 0, 5, 2.5, 0, 0, TAU);
      c.fill();
    }
    disk(c, 0, 0, 2.6, '#fffcc2');
  } else if (b.type === 8 || b.type === 13) {
    disk(c, 0, 0, b.radius * 2, '#ccff7448');
    disk(c, 0, 0, b.radius, '#efff83');
    disk(c, 0, 0, b.radius * 0.56, '#ffffdf');
  } else {
    c.fillStyle = color + '83';
    c.beginPath();
    c.moveTo(-26, 0);
    c.lineTo(3, -b.radius);
    c.lineTo(3, b.radius);
    c.fill();
    c.fillStyle = color;
    if (b.type === 11 || b.type === 12) {
      c.beginPath();
      c.moveTo(10, 0);
      c.lineTo(-5, -4);
      c.lineTo(-3, 5);
      c.fill();
    } else {
      c.beginPath();
      c.ellipse(0, 0, b.radius * 1.8, b.radius * 0.79, b.type === 4 || b.type === 7 ? b.age * 15 : 0, 0, TAU);
      c.fill();
    }
    c.fillStyle = '#fff';
    c.fillRect(-11, -0.9, 18, 1.8);
  }
  c.restore();
}

export function drawTrace(c: Paint, e: Shine, p: number, assets: Sprites, time: number) {
  const v = 1 - (1 - p) ** 2;
  const x = e.x + (e.tx - e.x) * v,
    y = e.y + (e.ty - e.y) * v;
  const flock = e.kind === 'flock',
    dive = e.kind === 'swoop',
    stone = e.kind === 'stone';
  const end = flock || dive || stone ? { x, y } : { x: e.tx, y: e.ty };
  c.save();
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(e.x, e.y);
  c.lineTo(end.x, end.y);
  c.strokeStyle = e.color + '43';
  c.lineWidth = Math.max(3, e.radius * (flock ? 0.2 : 1.15) * (1 - p));
  c.stroke();
  c.strokeStyle = e.color;
  c.lineWidth = stone ? 2 : 3.4;
  c.stroke();
  if (flock || dive)
    birdFlight(c, assets, dive ? 62 : Number(e.tag), x, y, dive ? 53 : e.radius, time * 1.3, e.x > e.tx);
  else if (stone) disk(c, x, y, e.radius * 0.8, '#fff1ba');
  else {
    c.lineWidth = 1.45;
    c.strokeStyle = '#fffef2';
    c.stroke();
  }
  c.restore();
}
export const vFormation = (g: Survival) => g.levels[2] === ALT_LEVEL;
