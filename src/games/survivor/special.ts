import { TAU } from '../arcade/core';
import type { Survival, Pt, Foe } from './game';
import { ALT_LEVEL, PRIMARY_LEVEL, linked, crossed } from './loadout';
import { angle, at, inRange, line, place, powers, volley, type Field } from './field';

export function cross(g: Survival, t: Pt, power: number) {
  const a = angle(g, t);
  for (const offset of [Math.PI / 4, -Math.PI / 4]) {
    const start = at(t, offset + a, -280);
    line(g, start, offset + a, 14 * g.range, power, 23);
  }
  if (linked(g.levels, 16)) {
    for (const off of [-1, 1]) place(g, 'stone', at(t, a + off, 56), 1, 8, 11, 0.34).count = 2;
  }
}

export function spike(g: Survival, counter = false) {
  const form = g.levels[12];
  if (!form) return;
  const lv = Math.min(5, form),
    n = (5 + lv) * (form === PRIMARY_LEVEL ? 2 : 1);
  const t = g.nearest(g);
  const power = powers[lv - 1] * (form === ALT_LEVEL && counter ? 34 : 17);
  const fan = (p: Pt, count: number, strength: number) => {
    const aim = t ? angle(p, t) : g.aim;
    for (let i = 0; i < count; i++) g.dart(aim + (TAU * i) / count, strength, 3, 11, p, 12);
  };
  fan(g, n, power);
  if (form === ALT_LEVEL && !counter) g.shield = Math.min(45, g.shield + 3);
  if (linked(g.levels, 12)) for (const f of g.fields) if (f.kind === 'shade') fan(f, 8, power * 0.7);
  if (counter && form === PRIMARY_LEVEL) g.ring(g, 146 * g.range, power, 12, 0.3);
  if (counter && linked(g.levels, 23)) cross(g, t ?? g, power * 0.6);
}

function moths(g: Survival, p: Pt, count: number, power: number, form: number) {
  const weak = g.enemies.filter((e) => e.hp > 0 && e.hp < e.max);
  const t = weak.length ? weak[0] : g.nearest(p);
  if (!t) return;
  const a = angle(p, t);
  for (let i = 0; i < count; i++) {
    const origin = at(p, a + (i * TAU) / count, 22);
    g.dart(
      angle(origin, weak.length ? weak[i % weak.length] : t),
      power,
      form === PRIMARY_LEVEL ? 4 : 1,
      form === ALT_LEVEL ? 13 : 8,
      origin,
      13,
    );
  }
}

export function petals(g: Survival, p: Pt, count: number, power: number, form: number) {
  for (let i = 0; i < count; i++) {
    const start = { x: p.x + (i - Math.floor(count / 2)) * 38, y: p.y - 156 - (i % 3) * 23 };
    g.dart(
      Math.PI / 2 + (form === ALT_LEVEL ? (i - Math.floor(count / 2)) * 0.13 : 0),
      power,
      5,
      form === ALT_LEVEL ? 10 : 9,
      start,
      19,
    );
  }
}

export function whistleAttack(g: Survival) {
  const form = g.levels[20];
  if (!form) return;
  const n =
    form === PRIMARY_LEVEL
      ? 3 + Math.min(4, g.rescued.length)
      : form === ALT_LEVEL
        ? 4
        : 2 + Math.floor(form / 3);
  const power = (form < 5 ? 17 : 22) * powers[Math.min(5, form) - 1];
  for (let i = 0; i < n; i++) {
    const t = form === ALT_LEVEL ? g.strongest() : g.nearest(g);
    if (!t) break;
    const id = g.team[(1 + i) % g.team.length];
    const start = at(g, angle(g, t) + (i + 1) * 2.3, 62);
    g.shine('flock', start, 32, '#ffde90', 0.31 + i * 0.04, String(id), t);
    g.hurt(t, power, 18, 0, 20);
    g.ring(t, 55 * g.range, power * 0.35, 20);
  }
  if (form === ALT_LEVEL) g.captainIn = Math.max(0, g.captainIn - 0.48);
  if (crossed(g.levels, 2)) {
    for (let i = 0; i < g.birdCount; i++) {
      const bird = g.companion(i),
        t = g.nearest(bird);
      if (t) g.dart(angle(bird, t), power * 0.52, 3, 2, bird, 2);
    }
  }
  if (linked(g.levels, 20)) place(g, 'sting', g, 1, 16, 9, 0.73).bird = 46;
  if (linked(g.levels, 21)) {
    for (const f of g.fields) {
      if (f.kind !== 'shade') continue;
      const t = g.nearest(f);
      if (t) volley(g, angle(f, t), 3, 0.23, power * 0.46, 4, 2, 21, f);
    }
  }
}

export function castSpecial(g: Survival, w: number, form: number, target: Foe) {
  const level = Math.min(5, form),
    p = powers[level - 1];
  const ultra = form === PRIMARY_LEVEL,
    alt = form === ALT_LEVEL;
  const strong = g.strongest() ?? target;
  const aim = angle(g, target);
  switch (w) {
    case 12:
      spike(g);
      break;
    case 13:
      moths(g, g, alt ? 2 : ultra ? 8 : 1 + level, p * (alt ? 25 : 12), form);
      break;
    case 14:
      for (let i = 0; i < (ultra ? 3 : 1); i++) {
        const pos = at(g, g.aim + Math.PI + (i === 1 ? 1.18 : i === 2 ? -1.18 : 0), 24 + 20 * i);
        place(g, 'trail', pos, form, (52 + level * 6) * g.range, p * 26, 4.6);
      }
      break;
    case 15:
      for (let i = 0; i < (ultra ? 2 : 1); i++) {
        const pos = alt ? g : i === 0 ? target : strong;
        place(g, 'vine', pos, form, (63 + 6 * level) * g.range, p * (alt ? 13 : 9.5), 1.62);
        if (crossed(g.levels, 5)) g.ring(pos, 92 * g.range, 13 * p, 5);
        if (linked(g.levels, 19)) petals(g, pos, 5, 10 * p, 1);
      }
      break;
    case 16:
      for (let i = 0; i < (alt ? 3 : 1); i++) {
        const f = place(g, 'stone', at(g, aim + 2 * i, 24), form, 9, p * (alt ? 8 : 13), 1.6);
        f.count = ultra ? 12 : alt ? 4 : 2 + level;
        f.target = -1;
      }
      break;
    case 17: {
      const n = ultra ? 6 : 2 + Math.floor(level / 2);
      for (let i = 0; i < n; i++) {
        const f = place(g, 'moon', g, form, (19 + level * 2) * g.range, p * 15, 1.62);
        f.dx = aim + (i * TAU) / n;
      }
      if (linked(g.levels, 14)) place(g, 'trail', g, 1, 72 * g.range, 18 * p, 3.4);
      break;
    }
    case 18:
      for (let i = 0; i < (ultra ? 3 : 1); i++) {
        const f = place(g, 'sting', g, form, 16, p * (alt ? 9.5 : 7), 0.88 + level * 0.09);
        f.bird = 46;
        f.dx = (i * TAU) / 3;
      }
      break;
    case 19:
      petals(g, alt ? strong : target, ultra ? 12 : level + 3, p * 26, form);
      break;
    case 20:
      whistleAttack(g);
      break;
    case 21:
      for (const a of ultra ? [aim - 0.91, aim + 0.91] : [aim]) {
        const f = place(g, 'shade', at(g, a, 76), form, (93 + level * 8) * g.range, p * 35, 1.72);
        f.bird = g.leader;
        g.ring(f, f.radius, f.power * 0.46, 21);
      }
      break;
    case 22:
      for (let i = 0; i < (ultra ? 3 : alt ? 1 : 2); i++) {
        const t =
          alt || i === 1 ? strong : i === 0 ? target : g.enemies[Math.floor(g.random() * g.enemies.length)];
        place(
          g,
          'star',
          t,
          form,
          (alt ? 136 : 85 + level * 5) * g.range,
          p * (alt ? 81 : ultra ? 51 : 33),
          0.36 + i * 0.11,
        );
      }
      break;
    case 23:
      if (alt) {
        for (let i = 0; i < 8; i++) line(g, g, aim + (TAU * i) / 8, 21 * g.range, 18 * p, 23);
      } else {
        cross(g, target, 13 * p);
        if (ultra) cross(g, strong, 13 * p);
      }
      break;
  }
}

function bounce(g: Survival, f: Field) {
  if (f.tick > 0) return;
  f.tick += 0.115;
  const t = g.nearest(f, [f.target]) ?? g.nearest(f);
  if (!t) return;
  g.shine('stone', f, 8, '#ffdf88', 0.13, '', t);
  g.hurt(t, f.power, 12, 0, 16);
  if (f.form === PRIMARY_LEVEL) f.power *= 1.06;
  if (f.form === ALT_LEVEL) volley(g, angle(f, t), 2, 0.48, f.power * 0.4, 2, 12, 16, t);
  f.x = t.x;
  f.y = t.y;
  f.target = t.id;
  if (--f.count <= 0) {
    f.life = 0;
    if (linked(g.levels, 17)) g.ring(t, 84 * g.range, 1.5 * f.power, 17);
  }
}

export function advanceSpecial(g: Survival, f: Field, dt: number) {
  const ultra = f.form === PRIMARY_LEVEL,
    alt = f.form === ALT_LEVEL;
  switch (f.kind) {
    case 'trail':
      if (
        f.tick <= 0 &&
        (f.count > 0 ||
          f.age >= f.life ||
          g.enemies.some((e) => e.hp > 0 && inRange(e, f, f.radius + e.radius)))
      ) {
        g.ring(f, f.radius * 1.54, f.power, 14, linked(g.levels, 15) ? 1.25 : 0);
        if (crossed(g.levels, 9)) place(g, 'seed', f, 1, f.radius * 1.2, f.power * 0.75, 0.35);
        if (alt) for (let i = 0; i < 8; i++) g.dart((i * TAU) / 8, f.power * 0.58, 3, 7, f, 14);
        if (ultra && !f.count) {
          f.count++;
          f.tick = 0.28;
          f.life = f.age + 0.4;
        } else f.life = 0;
      }
      break;
    case 'vine':
      if (alt) {
        f.x = g.x;
        f.y = g.y;
      }
      if (f.tick <= 0) {
        f.tick += 0.34;
        for (const e of g.enemies)
          if (inRange(f, e, f.radius + e.radius))
            g.hurt(e, f.power, 0, crossed(g.levels, 5) ? 0.78 : 0.37, 15);
      }
      if (ultra && f.age >= f.life) g.ring(f, f.radius * 1.28, f.power * 2.4, 15);
      break;
    case 'stone':
      bounce(g, f);
      break;
    case 'moon': {
      const progress = f.age / f.life;
      const r = 35 + (ultra ? Math.sin(Math.PI * progress) * 142 : progress * (alt ? 295 : 185)) * g.range;
      const a = f.dx + progress * TAU * 1.76;
      f.x = g.x + Math.cos(a) * r;
      f.y = g.y + Math.sin(a) * r;
      if (f.tick > 0) break;
      for (const e of g.enemies) {
        if (e.hp <= 0 || !inRange(e, f, f.radius + e.radius)) continue;
        f.tick = 0.13;
        g.hurt(e, f.power, 24, 0, 17);
        if (alt) volley(g, a, 3, 0.53, f.power * 0.55, 3, 12, 17, f);
        break;
      }
      break;
    }
    case 'sting': {
      const t = f.form >= PRIMARY_LEVEL ? g.strongest() : g.nearest(f);
      if (!t) break;
      const a = f.dx + f.age * 8;
      f.x = t.x + Math.cos(a) * (18 + t.radius);
      f.y = t.y + Math.sin(a) * (18 + t.radius);
      if (f.tick <= 0) {
        f.tick += alt ? 0.1 : 0.21;
        g.hurt(t, f.power * (alt ? 2 - t.hp / t.max : 1), 0, 0, 18);
        g.shine('stone', f, 4, '#ffabd9', 0.1, '', t);
      }
      break;
    }
    case 'shade':
      if (f.age >= f.life) {
        g.ring(f, f.radius * 1.25, f.power, 21, alt ? 1.5 : 0);
        if (alt) g.shield = Math.min(45, g.shield + 6);
      }
      break;
    case 'star':
      if (alt) {
        const t = g.strongest();
        if (t) {
          f.x += (t.x - f.x) * Math.min(1, 6 * dt);
          f.y += (t.y - f.y) * Math.min(1, 6 * dt);
        }
      }
      if (f.age >= f.life) {
        g.ring(f, f.radius, f.power, 22);
        g.shine('burst', f, 75, '#ffcb6a', 0.53);
        if (alt || crossed(g.levels, 6)) {
          const size = alt && crossed(g.levels, 6) ? 1.2 : 0.72;
          place(g, 'ember', f, f.form, f.radius * size, f.power * 0.14, 1.63).source = alt ? 22 : 6;
        }
        if (linked(g.levels, 13)) moths(g, f, 4, 13, 1);
        if (linked(g.levels, 22)) petals(g, f, 7, f.power * 0.37, 1);
      }
      break;
  }
}
