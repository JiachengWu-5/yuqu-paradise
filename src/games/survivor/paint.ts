import { birdFlight } from '../birds/flight';
import { disk, label, rect, sprite, TAU, type Paint, type Sprites } from '../arcade/core';
import type { Survival, Pt } from './game';

export type Stick = { sx: number; sy: number; dx: number; dy: number; id: number };
function ring(c: Paint, p: Pt, r: number, color: string, size: number) {
  c.strokeStyle = color;
  c.lineWidth = size;
  c.beginPath();
  c.arc(p.x, p.y, r, 0, TAU);
  c.stroke();
}
function ground(c: Paint, g: Survival, assets: Sprites, w: number, h: number) {
  const tile = assets.get('forest-floor'),
    size = 575;
  const x0 = Math.floor((g.x - w / 2 + 178) / size),
    y0 = Math.floor((g.y - h / 2 + 285) / size);
  if (tile?.naturalWidth) {
    for (let i = x0; i <= (g.x + w / 2 + 178) / size; i++)
      for (let j = y0; j <= (g.y + h / 2 + 285) / size; j++) {
        c.save();
        c.translate(size * (i + 0.5) - 178, size * (j + 0.5) - 285);
        c.scale(i % 2 ? -1 : 1, j % 2 ? -1 : 1);
        c.drawImage(tile, -size / 2, -size / 2, size + 1, size + 1);
        c.restore();
      }
    c.fillStyle = '#05292655';
  } else c.fillStyle = '#22463c';
  c.fillRect(g.x - w / 2, g.y - h / 2, w, h);
  if (g.freeze > 0) {
    c.fillStyle = '#5de3ff45';
    c.fillRect(g.x - w / 2, g.y - h / 2, w, h);
  }
}
export function paint(
  c: Paint,
  g: Survival,
  assets: Sprites,
  w: number,
  h: number,
  stick: Stick | null,
  reduced: boolean,
) {
  const time = g.time;
  c.save();
  const jolt = reduced ? 0 : Math.max(0, g.shake) * 9;
  c.translate(w / 2 - g.x + jolt * Math.sin(time * 88), h / 2 - g.y + jolt * Math.cos(time * 91));
  ground(c, g, assets, w, h);
  for (const p of g.pickups) {
    if (p.kind === 1) {
      disk(c, p.x, p.y, 10, '#ffe9b7');
      label(c, '+', p.x, p.y, 14, '#ef6952');
      continue;
    }
    c.fillStyle = p.xp > 4 ? '#ffcd58' : '#70ffe2';
    c.beginPath();
    c.moveTo(p.x, p.y - 5);
    c.lineTo(p.x + 3.7, p.y);
    c.lineTo(p.x, p.y + 5);
    c.lineTo(p.x - 3.7, p.y);
    c.fill();
    disk(c, p.x - 1, p.y - 1, 1.5, '#fff9d2');
  }
  if (g.cage) {
    const t = g.cage;
    disk(c, t.x, t.y, 33, '#ffd76752');
    ring(c, t, 30 + Math.sin(time * 5) * 4, '#ffdf80', 2);
    sprite(c, assets, 'space-5', t.x, t.y, 55);
    label(c, '救援', t.x, t.y - 33, 12, '#ffe698');
    const dx = t.x - g.x,
      dy = t.y - g.y;
    const k = Math.max(Math.abs(dx) / (w * 0.4), Math.abs(dy) / (h * 0.34));
    if (k > 1) {
      c.save();
      c.translate(g.x + dx / k, g.y + dy / k);
      c.rotate(Math.atan2(dy, dx));
      c.fillStyle = '#ffdf6a';
      c.beginPath();
      c.moveTo(10, 0);
      c.lineTo(-6, -7);
      c.lineTo(-3, 0);
      c.lineTo(-6, 7);
      c.fill();
      c.restore();
    }
  }
  for (const trap of g.traps) {
    const { x, y, radius: r } = trap;
    disk(c, x, y, r, trap.life < 0.36 ? '#ff4e477d' : '#ff7b4937');
    ring(c, trap, r, '#ffb487', 2);
    ring(c, trap, Math.max(1, (r * trap.life) / 1.36), '#ff754d', 3);
    c.save();
    c.translate(x, y);
    c.rotate(0.68);
    c.beginPath();
    c.arc(0, 0, r, 0, TAU);
    c.clip();
    c.lineWidth = 1;
    c.strokeStyle = '#ffe59068';
    c.beginPath();
    for (let n = -60; n <= 60; n += 11) {
      c.moveTo(n, -r);
      c.lineTo(n, r);
      c.moveTo(-r, n);
      c.lineTo(r, n);
    }
    c.stroke();
    c.restore();
    label(c, '!', x, y, 17, '#fff0a9', '#b34419');
  }
  for (const e of g.enemies) {
    const { x, y, radius: r } = e;
    if (Math.abs(x - g.x) > w * 0.5 + 55 || Math.abs(y - g.y) > h * 0.5 + 55) continue;
    disk(c, x + 2, y + 6, r, '#081e2480');
    c.save();
    c.translate(x, y);
    if (e.kind === 1 || e.kind === 2) c.rotate(Math.atan2(g.y - y, g.x - x) - Math.PI * 0.5);
    if (!sprite(c, assets, 'space-' + (e.kind === 5 ? 3 : e.kind), 0, 0, r * 2.7))
      disk(c, 0, 0, r, '#ee865f');
    if (e.flash > 0) disk(c, 0, 0, r, '#fffacaaa');
    c.restore();
    if (e.ice > 0 || g.freeze > 0) ring(c, e, r + 3, '#75efff', 2);
    if (e.kind >= 4) {
      ring(c, e, r + 3, e.kind === 4 ? '#ff8c50' : '#ffde6d', 2);
      rect(c, x - r, y - r - 10, r * 2, 4, 2, '#301d14');
      rect(c, x - r, y - r - 10, (r * 2 * Math.max(0, e.hp)) / e.max, 4, 2, '#ff7b4c');
    }
  }
  for (const b of g.bolts) {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(Math.atan2(b.dy, b.dx));
    const color = b.type === 4 ? '#ff844b' : b.type === 6 ? '#fff475' : b.type === 2 ? '#8cfc96' : '#fed66b';
    c.fillStyle = color + '86';
    c.beginPath();
    c.moveTo(-26, 0);
    c.lineTo(3, -b.radius);
    c.lineTo(3, b.radius);
    c.fill();
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(0, 0, b.radius * 1.8, b.radius * 0.79, b.type === 4 ? b.age * 15 : 0, 0, TAU);
    c.fill();
    c.fillStyle = '#fff';
    c.fillRect(-11, -0.9, 18, 1.8);
    c.restore();
  }
  if (g.birdCount) ring(c, g, 68 * g.range, '#c5ff9059', 1.5);
  for (let i = 0; i < g.birdCount; i++) {
    const p = g.companion(i);
    disk(c, p.x, p.y, 16, '#d4ff7c43');
    birdFlight(c, assets, p.id, p.x, p.y, 43, time + i * 0.33, Math.sin(p.a) > 0);
  }
  disk(c, g.x, g.y + 10, 17, '#061c2480');
  if (g.immune > 0 || g.shield > 0 || g.slow > 0) {
    const color = g.slow > 0 ? '#ff9c77' : g.shield > 0 ? '#95eaff' : '#ffdd87';
    disk(c, g.x, g.y, 26, color + '48');
    ring(c, g, 26, color, 2);
  }
  birdFlight(c, assets, g.leader, g.x, g.y, 69, time, g.px < 0);
  rect(c, g.x - 22, g.y + 27, 44, 5, 2, '#0d302b');
  rect(c, g.x - 22, g.y + 27, g.hp * 0.44, 5, 2, g.hp > 33 ? '#baf174' : '#ff885a');
  if (g.shield > 0) rect(c, g.x - 22, g.y + 25, g.shield * 0.44, 2, 1, '#a1edff');
  c.save();
  for (const e of g.effects) {
    const progress = 1 - e.life / e.time;
    c.globalAlpha = Math.min(1, (1 - progress) * 1.7);
    if (e.kind === 'text') {
      if (!reduced) label(c, e.tag, e.x, e.y - 10 - progress * 24, e.radius, e.color, '#183327');
    } else if (e.kind === 'arc') {
      c.strokeStyle = e.color;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(e.x, e.y);
      for (let k = 1; k <= 7; k++)
        c.lineTo(
          e.x + ((e.tx - e.x) * k) / 8 + Math.sin(k * 9) * 9,
          e.y + ((e.ty - e.y) * k) / 8 + Math.cos(k * 8) * 7,
        );
      c.lineTo(e.tx, e.ty);
      c.stroke();
      ring(c, e, 7, '#ffffdd', 2);
    } else if (e.kind === 'ring') {
      const r = e.radius * (1 - (1 - progress) ** 3);
      disk(c, e.x, e.y, r, e.color + '22');
      ring(c, e, r, e.color, 3);
      ring(c, e, r * 0.87, '#fff8d5bb', 1.5);
    } else {
      if (!reduced)
        for (let k = 0; k < 7; k++) {
          disk(
            c,
            e.x + Math.cos((k * TAU) / 7) * e.radius * progress,
            e.y + Math.sin((k * TAU) / 7) * e.radius * progress,
            3.4 * (1 - progress),
            e.color,
          );
        }
      disk(c, e.x, e.y, e.radius * (1 - progress) * 0.7, '#fff5cb');
    }
  }
  c.restore();
  c.restore();
  if (stick) {
    const { sx, sy, dx, dy } = stick;
    disk(c, sx, sy, 43, '#0629257a');
    ring(c, { x: sx, y: sy }, 42, '#ffffd986', 2);
    disk(c, sx + dx * 34, sy + dy * 34, 17, '#fffbd4ce');
  } else if (g.time < 5) label(c, '按住任意位置滑动 · 自动攻击', w / 2, h * 0.76, 14, '#fff8df', '#12362d');
}
