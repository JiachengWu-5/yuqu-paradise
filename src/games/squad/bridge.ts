import { clamp, disk, label, rect, type Paint, type Sprites } from '../arcade/core';
import { paintStrokes } from './mounts';
import { breakGate } from './gateArt';
import { digits } from './gear';
import { mesh, drawSupport, drone, hitMarks, windArt } from './windArt';
import { birds } from '../birds/species';
import type { Squad } from './Squad';
import type { Bot } from './types';
import { groundY, screenX, scaleAt } from './projection';

const skies = [
  ['#8adbf7', '#e2f9ff', '#46b9ca', '#1e5686', '#467fa7', '#95deef', '#edffff', '#89f6ff', '#266aaa'],
  ['#f2a166', '#ffedb7', '#bc6166', '#653564', '#9e7286', '#ffc789', '#fff3c9', '#ffd478', '#d56d48'],
  ['#301759', '#776dbd', '#2e457d', '#192449', '#393577', '#6c65ba', '#abaaef', '#65faff', '#904bbb'],
];
const TAU = Math.PI * 2;
type XY = [number, number];
function polygon(c: Paint, color: string, points: XY[]) {
  c.beginPath();
  c.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function line(c: Paint, color: string, thick: number, x: number, y: number, tx: number, ty: number) {
  c.strokeStyle = color;
  c.lineWidth = thick;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(tx, ty);
  c.stroke();
}
function oval(c: Paint, color: string, x: number, y: number, w: number, h: number) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
function room(g: Squad, c: Paint, colors: string[]) {
  const w = g.w;
  const sky = c.createLinearGradient(0, 0, 0, 540);
  [0, 0.15, 0.32, 0.92].forEach((st, i) => sky.addColorStop(st, colors[i]));
  c.fillStyle = sky;
  c.fillRect(-18, -18, w + 36, 576);
  for (let i = 0; i < 140; i++) {
    const x = (i * 159.1) % w,
      y = 43 + Math.sin(i * 3.15) * 20;
    disk(c, x, y, ((i % 6) + 1) * 6, '#3b7351');
  }
}

function panorama(g: Squad, c: Paint, assets: Sprites) {
  const image = assets.get('squad-zones');
  if (!image) {
    room(g, c, skies[g.district]);
    return;
  }
  const width = image.naturalWidth / 3;
  const factor = Math.max((g.w + 41) / (width - 5), 690 / image.naturalHeight);
  const bw = (width - 5) * factor,
    bh = image.naturalHeight * factor;
  const dx = (g.w - bw) * 0.5 - g.x * 1.54;
  // The view descends slightly over the course of each district.
  const amount = clamp((g.localGate - g.district * 4 + g.segmentT / 6.35) * 0.2, 0, 1);
  const dy = -(bh - 540) * (0.16 + amount * 0.39);
  c.drawImage(image, width * g.district + 2, 0, width - 5, image.naturalHeight, dx, dy, bw, bh);
  c.fillStyle = ['#14376727', '#772a2552', '#111e4538'][g.district];
  c.fillRect(-17, -17, g.w + 34, 574);
}
function boardwalk(g: Squad, c: Paint, assets: Sprites) {
  const w = g.w,
    colors = skies[g.district];
  panorama(g, c, assets);
  // Planks, rope and posts all use the same perspective as the gate and feet.
  const wood = [
    ['#b88b57', '#906548', '#663f2b', '#ffdb8c', '#336947', '#955a24'],
    ['#e29455', '#a45432', '#643325', '#ffc16d', '#8a3022', '#9f4831'],
    ['#666192', '#444163', '#302d50', '#8abfee', '#215352', '#694336'],
  ][g.district];
  const road = c.createLinearGradient(0, 0, 0, 490);
  road.addColorStop(0, wood[0]);
  road.addColorStop(0.37, wood[1]);
  road.addColorStop(1, wood[2]);
  const pt = (x: number, z: number, offset = 0): XY => [
    screenX(w, x, z),
    groundY(z) - scaleAt(w, z) * offset,
  ];
  const strip = (x: number, x1: number, z: number, z1: number, fill: string, h = 0, h1 = h) => {
    polygon(c, fill, [pt(x, z, h), pt(x1, z, h1), pt(x1, z1, h1), pt(x, z1, h)]);
  };
  const corners = [pt(-5.18, -8), pt(5.18, -8), pt(5.18, 75), pt(-5.18, 75)];
  c.beginPath();
  for (const q of corners) c.lineTo(...q);
  c.closePath();
  c.fillStyle = road;
  c.fill();
  const plank = 1.61;
  for (let i = 0; i < 49; i++) {
    const z = plank * (42 - i) - (g.road % plank);
    const index = i + Math.floor(g.road / plank) * -1 + 13500;
    const grain = index % 7;
    const gap = ((index % 3) - 1) * 1.86;
    strip(-5.18, 5.18, z, z - 0.089, '#231820a3');
    strip(-5.18, 5.18, z - 0.09, z - 0.172, wood[3] + '4d');
    if (index % 3 === 0) strip(-5.18, 5.18, z - 0.18, z - plank, '#ffcc8017');
    strip(gap, gap + 0.054, z, z - plank, '#41221f99');
    if (g.eco || z > 34) continue;
    strip(-4.74 + grain * 0.97, -2 + grain * 0.86, z - 0.48, z - 0.55, '#30102c36');
    strip(-1.6 + grain * 0.57, 1 + grain * 0.55, z - 1.143, z - 1.23, wood[3] + '28');
    for (const side of [-1, 1]) {
      const [x, y] = pt(side * 4.32, z - 0.58);
      disk(c, x, y, scaleAt(w, z) * 0.051, '#341b2992');
      if (index % 3 === 1) oval(c, '#3119203c', ...pt(side * (2.61 + grain * 0.14), z - 0.94), 4.5, 2);
    }
  }
  for (const j of [-1, 1]) {
    strip(j * 4.63, j * 5.18, -8, 72, '#30132060');
    strip(j * 4.6, j * 4.69, -8, 72, wood[3] + '8c');
    strip(j * 5.12, j * 5.39, -8, 72, wood[2], 0, 0.22);
    strip(j * 5.36, j * 5.58, -8, 72, wood[1], 0.24);
    strip(j * 5.36, j * 5.43, -8, 72, wood[3], 0.25);
    const spacing = 4 * plank;
    for (let i = 0; i < 13; i++) {
      const z = spacing * (11 - i) - (g.road % spacing);
      const u = scaleAt(w, z);
      const [x, y] = pt(j * 5.28, z, 0.04);
      const [nextX, nextY] = pt(j * 5.28, z + spacing, 0.81);
      const lamp = (i - Math.floor(g.road / spacing)) % 3 === 0;
      const h = lamp ? 1.32 : 0.96;
      c.beginPath();
      c.moveTo(x, y - 0.76 * u);
      c.quadraticCurveTo((x + nextX) * 0.5, (y + nextY) * 0.5 + 0.092 * u, nextX, nextY);
      c.lineWidth = 0.093 * u;
      c.strokeStyle = wood[3];
      c.stroke();
      oval(c, '#1c132976', x, y, 0.43 * u, 0.165 * u);
      rect(c, x - u * 0.18, y - u * h, u * 0.36, u * h, u * 0.07, wood[2]);
      rect(c, x - u * 0.149, y - u * h, u * 0.145, u * h, u * 0.05, wood[0]);
      for (const dy of [0.63, 0.749]) rect(c, x - 0.211 * u, y - dy * u, u * 0.422, u * 0.082, 1, '#efba70');
      oval(c, wood[3], x, y - u * h, 0.19 * u, 0.069 * u);
      if (lamp) {
        disk(c, x, y - 1.43 * u, 0.438 * u, '#ffb73444');
        rect(c, x - 0.18 * u, y - 1.62 * u, 0.36 * u, 0.38 * u, 1, '#ffcf54');
        rect(c, x - 0.101 * u, y - 1.55 * u, 0.2 * u, 0.219 * u, 1, '#fffcd9');
        polygon(c, wood[5], [
          [x - 0.3 * u, y - 1.602 * u],
          [x, y - 1.787 * u],
          [x + 0.3 * u, y - 1.602 * u],
        ]);
      } else if (!g.eco) {
        for (let l = 0; l < 3; l++) {
          const [a, b] = pt(j * (5.54 + 0.26 * l), z - 0.11 * l, 0.17 + 0.18 * (l % 2));
          oval(c, wood[4], a, b, u * 0.36, u * 0.15);
          oval(c, wood[3] + '66', a, b - u * 0.04, u * 0.18, u * 0.048);
        }
      }
    }
  }
  const fog = c.createLinearGradient(0, 0, 0, 101);
  fog.addColorStop(0, colors[1] + 'cb');
  fog.addColorStop(1, colors[1] + '00');
  c.fillStyle = fog;
  c.fillRect(-12, -12, w + 24, 116);
  if (g.overdrive > 0) {
    for (let i = 0; i < 24; i++) {
      const x = (i % 2 ? 1 : -1) * (3.9 + ((i * 37) % 10) * 0.28),
        z = ((i * 7.1 + 74 - ((g.time * 48) % 74) + 74) % 74) - 7;
      line(c, '#fff397b0', 1.45, ...pt(x, z), ...pt(x, z + 4.4));
    }
  }
}
function character(
  c: Paint,
  assets: Sprites,
  row: number,
  t: number,
  x: number,
  y: number,
  size: number,
  angle = 0,
  hit = false,
) {
  const sheet = assets.get('squad-units');
  if (!sheet) {
    disk(c, x, y - size * 0.4, size * 0.34, row < 2 ? '#fafcff' : '#ff5b49');
    return;
  }
  const col = Math.floor(t * 10) % 10;
  c.save();
  c.translate(x, y);
  if (angle) c.rotate(angle);
  if (hit) c.globalAlpha = 0.74;
  const top = row < 2 ? -0.893 : row >= 6 ? -0.827 : -0.866;
  c.drawImage(sheet, col * 192, row * 192, 192, 192, -0.5 * size, top * size, size, size);
  c.restore();
}

function attacker(g: Squad, c: Paint, assets: Sprites, b: Bot) {
  const u = scaleAt(g.w, b.z),
    x = screenX(g.w, b.x, b.z),
    y = groundY(b.z) - Math.min(1, b.glow / 0.075) * u * (b.boss ? 0.046 : 0.16);
  const size = u * (b.boss ? 5.48 : b.type === 8 ? 2.27 : b.type === 2 ? 1.88 : 1.65);
  const time = b.age * (b.boss ? 0.87 : b.chill > 0 ? 0.79 : 2.35) + b.id * 0.183;
  oval(c, '#040c27a8', x, y + 1, size * 0.46, size * 0.123);
  if (b.chill > 0) oval(c, '#73f7ffae', x, y + 2, size * 0.41, size * 0.114);
  if (b.type === 7) drone(g, c, b, x, y, size);
  else
    character(
      c,
      assets,
      b.type === 8 ? 4 : b.type + 2,
      time,
      x,
      y,
      size,
      b.type === 1 ? Math.cos(b.age * 3) * 0.17 : 0,
      b.glow > 0,
    );
  if (b.raid) {
    const shade = clamp(b.health / b.max, 0, 1);
    const foot = y + size * 0.1;
    rect(c, x - size * 0.4, foot + 1, size * 0.8, 3, 1.5, '#64322a');
    rect(c, x - size * 0.4, foot + 1, size * 0.8 * shade, 3, 1.5, '#ffb347');
    line(c, '#ff9a4e96', 1.8, x - size * 0.22, y - size * 0.8, x - size * 0.22, y - 1.3 * size);
    line(c, '#ffbb5496', 1.5, x + size * 0.19, y - size * 0.8, x + size * 0.19, y - size * 1.17);
  }
  if (b.veteran) {
    const yy = y - size * 0.93;
    polygon(c, '#ffbc53', [
      [x - 4, yy - 2],
      [x, yy - 6],
      [x + 4, yy - 2],
      [x, yy + 1],
    ]);
  }
  if (b.type === 8) {
    const a = y - size * 0.55;
    rect(c, x - size * 0.29, a, size * 0.58, size * 0.4, size * 0.075, '#33444bad');
    line(c, '#e5bf86', 2, x - size * 0.27, a, x + size * 0.27, a);
    line(c, '#e5bf86', 1.6, x, a + size * 0.05, x, a + size * 0.32);
  }
  if (b.boss && g.netCast) {
    const middle = y - size * 0.347;
    c.save();
    c.beginPath();
    c.ellipse(x, middle, size * 0.465, size * 0.446, 0, 0, TAU);
    c.fillStyle = '#ff9b3433';
    c.fill();
    c.strokeStyle = '#ffe678';
    c.lineWidth = 3;
    c.stroke();
    c.clip();
    for (let j = -9; j < 10; j++) {
      const a = middle + size * j * 0.106;
      for (const sign of [-1, 1])
        line(c, '#ffd384a3', 1.2, x - size / 2, a, x + size / 2, a + sign * size * 0.72);
    }
    c.restore();
  }
  if (b.glow > 0) {
    disk(c, x, y - size * 0.385, (0.16 * size * b.glow) / 0.072, b.chill > 0 ? '#c2ffffc9' : '#fff4a8bc');
  } else if (!b.boss && b.health < b.max) {
    rect(c, x - u * 0.4, y - size * 0.94 - 0.9, 0.82 * u, 3, 1, '#101734');
    rect(
      c,
      x - u * 0.4,
      y - size * 0.94 - 0.9,
      (0.82 * u * b.health) / b.max,
      2.4,
      1,
      b.chill > 0 ? '#78ebff' : '#ff7467',
    );
  }
}

function crew(g: Squad, c: Paint, assets: Sprites) {
  if (g.hp <= 0) return;
  const x0 = screenX(g.w, g.x, 0);
  const s0 = scaleAt(g.w, 0);
  if (g.stats.armor > 0) {
    c.save();
    c.beginPath();
    c.ellipse(
      x0,
      groundY(0) + 0.26 * s0,
      s0 * (0.86 + Math.min(2.37, g.squad.length * 0.191)),
      s0 * 0.579,
      0,
      Math.PI * 0.981,
      Math.PI * 2.025,
    );
    c.strokeStyle = g.armorFlash ? '#fff7c6' : '#66eeff9e';
    c.lineWidth = 2;
    c.stroke();
    c.restore();
  }
  for (let i = 0; i < g.squad.length; i++) {
    const p = g.squad[i],
      z = p.z;
    const scale = scaleAt(g.w, z);
    const arriving =
      g.surgeFx && i >= g.surgeFx.before && i < g.surgeFx.after && !g.reduced
        ? (1 - clamp(g.surgeFx.age / 0.5, 0, 1)) ** 2
        : 0;
    const x = screenX(g.w, g.x + p.x, z) + arriving * (i % 2 ? 1 : -1) * g.w * 0.45,
      y = groundY(z) - arriving * 42;
    const size = scale * (i ? 1.44 : 1.68);
    oval(c, '#02091d9d', x, y + 1, size * 0.354, size * 0.131);
    if (g.recruitGlow > 0 || g.overdrive > 0) oval(c, '#68f6ffaa', x, y + 1, size * 0.324, size * 0.095);
    character(
      c,
      assets,
      i === 0 ? 0 : 1,
      g.time * (g.overdrive > 0 ? 3.11 : 2.32) + i * 0.157,
      x,
      y,
      size,
      0.098 * g.oblique,
    );
    if (g.muzzle[i] != null && g.time - g.muzzle[i] < 0.061) {
      disk(c, x + size * 0.214, y - size * 0.702, size * 0.164, g.gun.color + '71');
      disk(c, x + size * 0.214, y - size * 0.702, size * 0.079, '#fffad9');
    }
  }
  polygon(c, '#ffdd51', [
    [x0 - 5.5, groundY(0) - 1.61 * s0],
    [x0, groundY(0) - 1.79 * s0],
    [x0 + 5.5, groundY(0) - 1.61 * s0],
  ]);
}

function effects(g: Squad, c: Paint) {
  const w = g.w;
  for (const b of g.pulses) {
    const age = b.age / 0.3,
      r = scaleAt(w, b.z) * b.radius * (1 - (1 - age) ** 3);
    c.save();
    c.globalAlpha = clamp(1 - age, 0, 1);
    c.beginPath();
    c.ellipse(screenX(w, b.x, b.z), groundY(b.z) - 11, r, r * 0.631, 0, 0, TAU);
    c.fillStyle = b.color + '52';
    c.fill();
    c.lineWidth = 4 * (1 - age) + 1.1;
    c.strokeStyle = b.color;
    c.stroke();
    c.restore();
  }
  const ink = g.still > 0 ? '#95eeff' : g.song > 0 ? '#ff7967' : g.gun.color;
  c.lineCap = 'round';
  for (const b of g.shots) {
    const u = scaleAt(w, b.z);
    const x = screenX(w, b.x, b.z),
      y = groundY(b.z) - u * 0.72;
    const tail = g.gunIndex === 2 ? 5.95 : g.gunIndex === 1 ? 1.33 : g.gunIndex === 3 ? 3.1 : 2.16;
    const z = b.z - tail;
    const x2 = screenX(w, b.x - (b.vx / b.vz) * tail, z),
      y2 = groundY(z) - scaleAt(w, z) * 0.72;
    const color = b.feather ? '#cef66d' : g.volley >= 4 ? '#ffbe65' : b.critical ? '#ffb31f' : ink;
    const width = Math.max(1.55, u * (g.gunIndex === 3 ? 0.23 : g.gunIndex === 2 ? 0.17 : 0.113));
    if (!g.eco) line(c, color + '56', width * 1.89, x, y, x2, y2);
    line(c, color, width, x, y, x2, y2);
    line(c, '#fff', width * 0.63, x, y, x + (x2 - x) * 0.49, y + (y2 - y) * 0.49);
    if (b.feather && !g.eco)
      for (const s of [-1, 1]) line(c, '#faffc8', width * 0.62, x, y, x2 + s * width * 1.8, y2);
    if (g.gunIndex === 3) {
      disk(c, x, y, width, '#f5edc8');
      if (!g.eco) {
        c.strokeStyle = '#b0eaf7';
        c.lineWidth = width * 0.24;
        c.stroke();
      }
    }
    if (g.gunIndex === 0 && !g.eco) disk(c, x, y, width * 0.89, '#ff8769');
    if (g.gunIndex === 1) disk(c, x, y, width * 1.09, '#4fe6c3');
    if (g.gunIndex === 4) disk(c, x, y, width * 1.22, '#ffe18d');
    if (g.gunIndex === 5 && !g.eco)
      line(c, '#fff4c9', width * 0.5, x - width, y + width, x + width, y + width);
  }
  for (const arc of g.arcs) {
    const sx = screenX(w, arc.x, arc.z),
      sy = groundY(arc.z) - 9;
    const dx = screenX(w, arc.tx, arc.tz) - sx,
      dy = groundY(arc.tz) - 9 - sy;
    c.globalAlpha = Math.min(1, arc.time * 12);
    c.beginPath();
    c.moveTo(sx, sy);
    c.lineTo(sx + dx * 0.35 - 4, sy + dy * 0.35 + 3);
    c.lineTo(sx + dx * 0.63 + 4, sy + dy * 0.64 - 2);
    c.lineTo(sx + dx, sy + dy);
    c.strokeStyle = arc.frost ? '#65eaff' : '#c781ff';
    c.lineWidth = 4.6;
    c.stroke();
    c.strokeStyle = '#fff';
    c.lineWidth = 1.66;
    c.stroke();
    c.globalAlpha = 1;
  }
  c.lineCap = 'butt';
}

function drawLock(g: Squad, c: Paint, assets: Sprites) {
  if (!g.cage) return;
  const lock = g.cage,
    id = lock.id;
  const bird = birds[id];
  const u = scaleAt(g.w, lock.z);
  const x = screenX(g.w, lock.x, lock.z),
    y = groundY(lock.z) - u * 0.164;
  const size = clamp(u * 2.92, 60, 82);
  const gold = g.aligned ? '#89ffcf' : '#ffcf4b';
  const shadow = '#4c2e16';
  const sx = screenX(g.w, g.x, 0),
    sy = groundY(0) - u * 1.24;
  if (g.aligned) {
    line(c, '#84ffc576', 9, sx, sy, x, y - 11);
    line(c, '#e2fff7', 2, sx, sy, x, y - 11);
    for (let k = 0; k < 3; k++) {
      const p = (k * 0.3333 + g.time * 2.1) % 1;
      disk(c, sx + (x - sx) * p, sy + (y - sy - 11) * p, 3.1, '#f7ffad');
    }
  }
  c.save();
  c.translate(x, y);
  c.scale(size / 72, size / 72);
  oval(c, '#32131c87', 0, 1, 34, 9);
  disk(c, 0, -32, 39, gold + '54');
  rect(c, -30, -66, 60, 64, 23, shadow);
  rect(c, -28, -64, 56, 61, 21, gold);
  rect(c, -25, -60, 50, 55, 20, '#fff5c8');
  rect(c, -28, -37, 56, 30, 4, '#fff4c0');
  for (const dx of [-22, -11, 0, 11, 22]) line(c, '#b5803799', 2.3, dx, -58 + Math.abs(dx) * 0.35, dx, -8);
  const img = assets.get('birds-' + Math.floor(id / 6));
  if (img) c.drawImage(img, (id % 3) * 288, (Math.floor(id / 3) % 2) * 288, 288, 288, -27, -59, 54, 54);
  for (const dx of [-23, 21]) line(c, '#c48234', 2.74, dx, -48, dx, -5);
  for (const dy of [-51, -12]) {
    rect(c, -31, dy, 62, 6, 2, shadow);
    rect(c, -31, dy, 62, 4.25, 2, gold);
  }
  // A conspicuous padlock and filling meter respond to aim, without another button.
  const lift = g.aligned ? -Math.cos(g.time * 34) * 0.91 : 0;
  c.beginPath();
  c.arc(0, -16 + lift, 5.4, Math.PI, Math.PI * 2);
  c.strokeStyle = shadow;
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = '#fff6b7';
  c.lineWidth = 2.5;
  c.stroke();
  rect(c, -11, -17, 22, 18, 4, shadow);
  rect(c, -9.5, -15.5, 19, 15, 3, gold);
  disk(c, 0, -10, 2.65, shadow);
  rect(c, -1.2, -10, 2.4, 7, 0.7, shadow);
  rect(c, -32, 1, 64, 8, 3, '#1b3427');
  rect(c, -30, 3, 60 * lock.progress, 4, 1, gold);
  const width = Math.max(58, bird.name.length * 13.2 + 11);
  rect(c, -width / 2, -84, width, 20, 8, '#1c3428f2');
  label(c, bird.name, 0, -74, 12.8, '#fff3ad', '');
  if (g.aligned) label(c, '开锁中', 0, 20, 12.8, '#bbffcf', '#15383c');
  else if (g.cleared === 0 || g.segmentT > 2.5) {
    const d = lock.x > g.x ? 1 : -1;
    const dx = -d * (46 + Math.sin(g.time * 9) * 3);
    polygon(c, gold, [
      [dx, -30],
      [dx - d * 10, -38],
      [dx - d * 10, -22],
    ]);
  }
  c.restore();
}

function flight(g: Squad, c: Paint, assets: Sprites) {
  const sheet = assets.get('squad-flight');
  const flying = g.companions;
  const cx = screenX(g.w, g.x, 0),
    u = scaleAt(g.w, 0);
  const flap = (id: number, i: number, x: number, y: number, size: number, bank: number) => {
    if (!sheet) {
      disk(c, x, y, size * 0.19, birds[id].color);
      return;
    }
    const col = Math.floor(g.time * (id === 0 || id === 6 ? 21 : 30) + i * 4) % 10;
    c.save();
    c.translate(x, y);
    c.rotate(bank);
    c.drawImage(sheet, col * 128, id * 128, 128, 128, -size / 2, -size / 2, size, size);
    c.restore();
  };
  if (g.hp <= 0) return;
  if (g.overdrive > 0) {
    for (let i = 0; i < (g.eco ? 4 : 8); i++) {
      const z = ((g.time * 1.06 + i * 0.26) % 1) * 38;
      const x = screenX(g.w, (i % 2 ? -1 : 1) * (3.9 + Math.sin(g.time + i) * 1.5), z);
      flap(g.freed[i % g.freed.length] ?? g.leader, i, x, groundY(z), scaleAt(g.w, z) * 1.28, 0);
    }
  }
  if (g.statusSpeed < 1) {
    const ink = g.still > 0 ? '#9cfbff' : '#d5b6ff';
    c.fillStyle = ink + '21';
    c.fillRect(0, 0, g.w, 540);
    for (const b of g.enemies) {
      if (!b.boss && (b.z > 29 || b.health <= 0 || b.id % (g.eco ? 4 : 2))) continue;
      const scale = scaleAt(g.w, b.z) * (b.boss ? 1.37 : 0.36);
      const x = screenX(g.w, b.x, b.z),
        y = groundY(b.z) - scale * (b.boss ? 2.94 : 3.4);
      c.beginPath();
      c.ellipse(x, y, scale, scale * 0.28, 0, 0, TAU);
      c.strokeStyle = ink;
      c.lineWidth = 1.4;
      c.stroke();
    }
  }
  if (g.song > 0 || g.fan > 0 || g.drill > 0) {
    for (let i = 0; i < 3; i++) {
      const phase = (i / 3 + g.time * 1.8) % 1;
      c.save();
      c.globalAlpha = 1 - phase;
      c.strokeStyle = g.song > 0 ? '#ff918b' : g.fan > 0 ? '#a1bcff' : '#ffbb61';
      c.lineWidth = 2.61;
      c.beginPath();
      c.ellipse(cx, 405, u * (1.22 + 1.89 * phase), u * (0.57 + phase), 0, Math.PI, TAU);
      c.stroke();
      c.restore();
    }
  }
  for (let i = flying.length - 1; i >= 0; i--) {
    const id = flying[i],
      sign = i === 0 ? -1 : i === 1 ? 1 : 0;
    const t = g.time * 4 + i * 2.94;
    const sz = (i === 0 ? 1.88 : 1.49) * u;
    let x = clamp(cx + sign * (1.51 * u + 0.24 * u * Math.cos(t * 0.54)), sz * 0.48, g.w - sz * 0.48);
    let y = groundY(0) - u * (i === 2 ? 2.24 : 1.38) + 5 * Math.sin(t);
    const freed = g.flight;
    if (freed?.id === id) {
      const v = freed.age / 0.81,
        f = (1 - v) ** 2;
      x += (screenX(g.w, freed.x, freed.z) - x) * f;
      y += (groundY(freed.z) - 38 - y) * f - 61 * Math.sin(v * Math.PI);
    }
    const active = g.callout?.id === id ? g.callout : null;
    if (active) {
      const phase = clamp((1.67 - active.life) / 1.11, 0, 1);
      if (active.skill === 'swoop' || active.skill === 'dive') {
        const v = Math.sin(phase * Math.PI);
        x += (screenX(g.w, active.target, active.z) - x) * v;
        y += (groundY(active.z) - 24 - y) * v;
        line(c, birds[id].color + '82', 3, x, y, x, y + v * 48);
      }
      disk(c, x, y, sz * 0.4, birds[id].color + '61');
    }
    flap(id, i, x, y, sz * (active ? 1.26 : 1), g.oblique * 0.29 + Math.sin(t * 0.61) * 0.12);
  }
}

function alert(g: Squad, c: Paint) {
  if (!g.alarm || !g.boss) return;
  const a = g.alarm;
  for (const stripe of a.zones) {
    const v = g.boss.z;
    const [left, right] = [stripe.x - stripe.radius, stripe.x + stripe.radius];
    const y = groundY(v);
    const x0 = screenX(g.w, left, v),
      x1 = screenX(g.w, right, v);
    const x2 = screenX(g.w, right, -6.5),
      x3 = screenX(g.w, left, -6.5);
    const red = a.fired ? '#fff6c5' : Math.sin(g.time * 23) > 0.1 ? '#f52c505c' : '#f62f536e';
    polygon(c, red, [
      [x0, y],
      [x1, y],
      [x2, 558],
      [x3, 558],
    ]);
    for (const s of [
      [x0, x3],
      [x1, x2],
    ])
      line(c, '#ff6970', 2.4, s[0], y, s[1], 558);
    if (a.fired) {
      line(c, '#ff9b24', 11, (x0 + x1) * 0.5, y, (x2 + x3) * 0.5, 558);
      line(c, '#fff', 5, (x0 + x1) * 0.5, y, (x2 + x3) * 0.5, 558);
    } else {
      for (let i = 0; i < 3; i++) {
        const z = 2 + i * 3,
          x = screenX(g.w, stripe.x, z),
          k = scaleAt(g.w, z) * 0.54,
          top = groundY(z);
        polygon(c, '#ff9089', [
          [x - k, top],
          [x, top + 7],
          [x + k, top],
          [x + k, top - 4],
          [x, top + 3],
          [x - k, top - 4],
        ]);
      }
      label(c, '避开', screenX(g.w, stripe.x, 5), groundY(5) - 12, 15, '#fff8ae', '#b21432');
    }
  }
}

function gates(g: Squad, c: Paint) {
  if (!g.gates || g.segmentT < 2.59) return;
  const w = g.w;
  const z = g.gateZ;
  const u = scaleAt(w, z);
  const y = groundY(z);
  const factor = clamp(u / 24, 0.74, 1.18);
  // Keep numbers readable while the door is still far down the track.
  const width = clamp(u * 4.54, Math.min(93, w * 0.365), w * 0.47);
  const height = factor * 54;
  const split = w / 2;
  const top = y - height - 4;
  const neutral = g.selected === -1;
  for (let i = 0; i < 2; i++) {
    const l = i ? split + 4 : split - 4 - width;
    const r = l + width;
    const active = g.selected === i;
    const [main, edge, shadow, dark] = i
      ? ['#b75326', '#ffe2a6', '#7c3e21', '#492b21']
      : ['#147466', '#8defd8', '#174b44', '#0e312f'];
    const gate = g.gates[i];
    if (active) {
      const s = i ? 1 : -1;
      polygon(c, i ? '#ff9a3a33' : '#4dffff32', [
        [split + s * 4, y],
        [split + s * (4 + width), y],
        [screenX(w, s * 4.77, -6), 535],
        [split + s * 6, 535],
      ]);
    }
    c.save();
    c.globalAlpha = clamp((g.segmentT - 2.59) * 3.1, 0, active ? 1 : 0.929);
    rect(c, l - 1, top + 4, width + 2, height + 4, 6, '#05162fa8');
    for (const side of [l, r - 3]) {
      rect(c, side, top, 3.4, height + 6, 1, shadow);
      rect(c, side, top, 2, height + 6, 1, edge);
    }
    rect(c, l - 1.4, top - 1.4, width + 2.8, height + 2.8, 5, active ? '#fff8c9' : edge);
    rect(c, l, top, width, height, 4, dark);
    const fill = c.createLinearGradient(0, top, 0, top + height * 0.61);
    fill.addColorStop(0, i ? '#e78a41' : '#279d85');
    fill.addColorStop(1, main);
    rect(c, l, top, width, height * 0.603, 4, fill);
    polygon(c, '#fff3', [
      [l + width * 0.76, top],
      [l + width * 0.88, top],
      [l + width * 0.74, top + height * 0.605],
      [l + width * 0.62, top + height * 0.605],
    ]);
    const titleSize = Math.min(14 * factor, width * 0.147);
    const multiple = gate.value.startsWith('×');
    label(c, gate.name, l + width * 0.207, top + height * 0.31, titleSize, '#fff', '');
    label(
      c,
      gate.value,
      l + width * 0.665,
      top + height * 0.305,
      Math.min((multiple ? 26 : 20.7) * factor, width * (gate.value.length > 3 ? 0.222 : 0.258)),
      multiple ? '#fff6c8' : 'white',
      shadow,
    );
    label(
      c,
      gate.kind === 'range'
        ? '射程 ' + g.previewReach(gate) + ' 米'
        : gate.kind === 'charge'
          ? gate.factor
            ? '齐鸣 · 本局'
            : '齐鸣 · 8 秒'
          : gate.burst
            ? '齐射 8 秒'
            : '火力 ' + digits(g.preview(gate)),
      l + width * 0.5,
      top + height * 0.807,
      Math.min(12 * factor + 1, width * 0.139),
      edge,
      '',
    );
    if (active) {
      line(c, '#fff5a0', 3, l - 1, y + 2, r + 1, y + 2);
      const b = l + width / 2,
        a = top - 7 + 1.7 * Math.sin(g.time * 9);
      polygon(c, '#fff399', [
        [b - 8, a - 6],
        [b + 8, a - 6],
        [b, a + 1.9],
      ]);
    }
    c.restore();
  }
  rect(c, split - 3, top - 4, 6, height + 11, 1, '#20243c');
  for (let j = 0; j < height; j += 9)
    line(c, neutral ? '#ff6358' : '#fabb5f', 3, split - 3, top + j + 2, split + 3, top + j - 2);
  if (neutral && g.gateZ < 22) label(c, '←  选一侧  →', split, top - 15, 15, '#ffe895', '#82251e');
  const cur = g.gates[g.selected === 1 ? 1 : 0];
  if (!neutral && z < 21) {
    const preview =
      cur.caption ??
      (cur.factor ? '本局生效 · 火力 ' + digits(g.preview(cur)) : '预计火力 ' + digits(g.preview(cur)));
    rect(c, split - 81, top - 37, 162, 22, 9, '#0d302ee8');
    label(c, preview, split, top - 25, 12.8, '#fff1bc', '');
  }
}

export function drawBridge(g: Squad, c: Paint, assets: Sprites) {
  boardwalk(g, c, assets);
  if (g.chapter > 0) {
    c.fillStyle = ['', '#d8efed18', '#52211518', '#ffbe4521'][g.chapter];
    c.fillRect(0, 0, g.w, 544);
  }
  drawSupport(g, c);
  if (g.advanceWarning > 0) {
    const v = g.reduced ? 0.54 : 0.58 + 0.4 * Math.cos(g.advanceWarning * 16);
    for (const s of [-1, 1]) {
      const x = screenX(g.w, s * 4.2, 9),
        y = groundY(9);
      c.save();
      c.globalAlpha = v;
      rect(c, x - 22, y - 22, 44, 24, 8, '#a03119');
      label(c, s < 0 ? '突袭 ›' : '‹ 突袭', x, y - 10, 12, '#fff2c5', '');
      for (const k of [0, 1, 2]) {
        const xx = x + (k - 1) * 9 * s;
        line(c, '#ffcd73', 3, xx + s * 2, y + 9, xx - s * 3, y + 14);
        line(c, '#ffcd73', 3, xx + s * 2, y + 19, xx - s * 3, y + 14);
      }
      c.restore();
    }
  }
  alert(g, c);
  const sorted = g.enemies.slice().sort((a, b) => b.z - a.z);
  for (const b of sorted) {
    if (b.health > 0) attacker(g, c, assets, b);
  }
  effects(g, c);
  paintStrokes(c, g.w, g.strokes, g.eco);
  hitMarks(g, c);
  crew(g, c, assets);
  flight(g, c, assets);
  windArt(g, c, assets);
  mesh(g, c);
  gates(g, c);
  drawLock(g, c, assets);
  breakGate(g, c);
  if (g.armorFlash > 0) {
    const glow = c.createLinearGradient(0, 460, 0, 544);
    glow.addColorStop(0, '#ff143e00');
    glow.addColorStop(1, '#ff1f4ea9');
    c.fillStyle = glow;
    c.fillRect(0, 460, g.w, 90);
  }
  if (g.combo >= 6) {
    label(c, g.combo + ' 连击', 12, g.boss ? 56 : 24, 14, '#ffe671', '#24203d', 'left');
  }
}
