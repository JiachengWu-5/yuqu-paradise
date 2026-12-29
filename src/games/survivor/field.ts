import type { Pt, Survival } from './game';
import { arsenal } from './loadout';

export const powers = [1, 1.22, 1.56, 1.95, 2.82];
export const fieldKinds = [
  'fire',
  'ember',
  'wind',
  'nut',
  'seed',
  'nest',
  'ray',
  'dive',
  'thunder',
  'trail',
  'vine',
  'stone',
  'moon',
  'sting',
  'shade',
  'star',
] as const;
export const FIELD_LIMIT = 64;
export type Field = Pt & {
  kind: (typeof fieldKinds)[number];
  form: number;
  radius: number;
  power: number;
  age: number;
  life: number;
  tick: number;
  dx: number;
  dy: number;
  count: number;
  bird: number;
  source: number;
  target: number;
};

export const angle = (p: Pt, q: Pt) => Math.atan2(q.y - p.y, q.x - p.x);
export const at = (p: Pt, a: number, r: number) => ({ x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r });
export const inRange = (a: Pt, b: Pt, r: number) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r * r;
export function place(
  g: Survival,
  kind: Field['kind'],
  p: Pt,
  form: number,
  radius: number,
  power: number,
  life: number,
) {
  const f: Field = {
    kind,
    form,
    x: p.x,
    y: p.y,
    radius,
    power,
    life,
    age: 0,
    tick: 0,
    count: 0,
    dx: 0,
    dy: 0,
    bird: 0,
    source: 6,
    target: -1,
  };
  // New fire trails and fragments are processed starting on the next frame.
  if (g.fields.length < FIELD_LIMIT) g.fields.push(f);
  return f;
}

export function line(g: Survival, p: Pt, a: number, radius: number, power: number, w: number) {
  const ux = Math.cos(a),
    uy = Math.sin(a);
  const end = at(p, a, 560);
  const tint = w === 0 ? '#fff3a7' : arsenal[w].color;
  g.shine(w === 8 ? 'swoop' : w === 23 ? 'slash' : 'beam', p, radius, tint, w === 8 ? 0.34 : 0.21, '', end);
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    const dx = e.x - p.x,
      dy = e.y - p.y,
      along = dx * ux + dy * uy;
    if (along >= -e.radius && along <= 560 + e.radius && Math.abs(dx * uy - dy * ux) <= radius + e.radius)
      g.hurt(e, power, 22, 0, w, w === 0);
  }
}

export function volley(
  g: Survival,
  a: number,
  count: number,
  spread: number,
  power: number,
  hits: number,
  type: number,
  w: number,
  p: Pt = g,
) {
  for (let i = 0; i < count; i++)
    g.dart(a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * spread, power, hits, type, p, w);
}
