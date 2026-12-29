import { TAU } from '../arcade/core';
import type { Pt, Survival } from './game';
import { ALT_LEVEL, PRIMARY_LEVEL, linked, crossed } from './loadout';

import { angle, at, inRange, line, place, powers, volley, type Field } from './field';
import { castSpecial, advanceSpecial, cross, petals } from './special';

function dive(g: Survival, form: number, power: number) {
  const target = g.strongest();
  if (!target) return;
  const a = angle(g, target);
  const start = at(g, a, -112);
  const r = (14 + 3 * Math.min(form, 5)) * g.range;
  const offsets = form === PRIMARY_LEVEL ? [-r * 1.5, 0, r * 1.5] : [0];
  for (const offset of offsets) line(g, at(start, a + Math.PI / 2, offset), a, r, power, 8);
  if (form === ALT_LEVEL) g.ring(target, 78 * g.range, power * 0.54, 8, 0.35);
  if (crossed(g.levels, 8)) cross(g, target, power * 0.33);
  if (linked(g.levels, 8)) g.chain(3, power * 0.32, false, target);
  if (linked(g.levels, 0)) volley(g, a, 3, 0.14, 9 * powers[Math.min(5, g.levels[0]) - 1], 3, 6, 0);
}

function frost(g: Survival, p: Pt, radius: number, power: number) {
  g.ring(p, radius, power, 5);
  if (
    linked(g.levels, 5) &&
    g.fields.some((f) => (f.kind === 'fire' || f.kind === 'ember') && inRange(f, p, f.radius + radius))
  ) {
    g.ring(p, radius * 1.25, power * 0.7, 6);
    g.shine('burst', p, radius, '#fff0c2', 0.4);
  }
}

export function castWeapon(g: Survival, w: number, form: number, echo = false) {
  const target = g.nearest(g);
  if (!target) return;
  const level = Math.min(5, form);
  const p = powers[level - 1],
    ultra = form === PRIMARY_LEVEL,
    alt = form === ALT_LEVEL;
  const aim = angle(g, target);
  if (w >= 12) {
    castSpecial(g, w, form, target);
    return;
  }
  switch (w) {
    case 0: {
      const bounce = crossed(g.levels, 0);
      if (alt) {
        line(g, g, angle(g, g.strongest()!), 12 * g.range, 26 * p, 0);
        if (bounce) place(g, 'stone', target, 1, 8, 10 * p, 0.52).count = 4;
      } else {
        const hits = (ultra ? 6 : 1 + Math.floor(level / 3)) + (bounce ? 2 : 0);
        volley(g, aim, level + (ultra ? 3 : 0), 0.135, 12 * p, hits, ultra || bounce ? 6 : 0, 0);
      }
      break;
    }
    case 1: {
      const radius = (73 + level * 14) * g.range;
      const power = (alt ? 32 : 21) * p * (g.art.base === 7 ? 1.35 : 1);
      g.ring(g, radius, power);
      if (ultra) g.nextEcho = 0.38;
      if (alt) {
        if (g.sweep) {
          g.sweep = null;
          g.ring(g, radius * 1.25, power);
        }
        g.traps = g.traps.filter((net) => {
          if (!inRange(net, g, radius + net.radius)) return true;
          g.ring(net, 104 * g.range, power);
          g.shine('burst', net, net.radius, '#ffdd8d', 0.36);
          return false;
        });
      }
      if (linked(g.levels, 1)) {
        for (const f of g.fields) if (f.kind === 'nest') g.ring(f, 88 * g.range, power * 0.4);
      }
      break;
    }
    case 2:
      if (alt) {
        const strong = g.strongest()!;
        for (let i = 0; i < g.birdCount; i++) {
          const origin = g.companion(i);
          g.dart(angle(origin, strong), 15 * p, 5, 2, origin, 2);
        }
      } else if (ultra || echo) {
        for (let i = 0; i < 4; i++) g.dart(aim + (i * Math.PI) / 2, p * 15, 4, 2, g.companion(i), 2);
      }
      break;
    case 3:
      if (alt) place(g, 'thunder', g.strongest()!, form, 82 * g.range, 17 * p, 0.65);
      else g.chain(1 + level + (ultra ? 4 : 0), 14 * p, ultra);
      break;
    case 4: {
      const count = 4 + level;
      for (let i = 0; i < count; i++) g.dart(aim + (TAU * i) / count, 11 * p, 2 + level, alt ? 7 : 4, g, 4);
      if (crossed(g.levels, 4)) {
        for (const a of [aim, aim + Math.PI]) place(g, 'moon', g, 1, 25, 11 * p, 1.42).dx = a;
      }
      if (linked(g.levels, 4)) volley(g, aim, 3, 0.19, 8 * p, 3, 0, 0);
      break;
    }
    case 5: {
      const radius = (56 + level * 7) * g.range * (g.art.base === 5 ? 1.32 : 1);
      if (alt) {
        const t = g.strongest()!;
        frost(g, t, radius * 1.35, 26 * p);
        place(g, 'ember', t, form, radius, 8 * p, 1.85).source = 5;
      } else {
        const count = ultra ? 4 : level >= 3 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const t = i === 0 ? target : g.enemies[Math.floor(g.random() * g.enemies.length)];
          frost(g, t, radius, 19 * p);
        }
      }
      break;
    }
    case 6:
      for (let i = 0; i < (ultra ? 3 : 1); i++) {
        const spot = i === 0 ? target : g.enemies[Math.floor(g.random() * g.enemies.length)];
        place(g, 'fire', spot, form, (49 + 6 * level) * g.range, 9.5 * p, 1.6 + 0.12 * level);
      }
      break;
    case 7: {
      const burning = linked(g.levels, 6);
      const radius = (alt ? 132 : 51 + 6 * level) * g.range * (burning ? 1.2 : 1);
      for (const a of ultra ? [aim - 0.44, aim + 0.44] : [aim]) {
        const f = place(
          g,
          'wind',
          alt ? g.strongest()! : g,
          form,
          radius,
          (burning ? 15 : 10) * p,
          alt ? 1.85 : 2.32,
        );
        f.dx = Math.cos(a) * (ultra ? 198 : 147);
        f.dy = Math.sin(a) * (ultra ? 198 : 147);
      }
      break;
    }
    case 8:
      dive(g, form, 29 * p);
      if (alt) place(g, 'dive', g, form, 0, 29 * p, 0.25);
      break;
    case 9:
      for (let i = 0; i < (level >= 3 && !alt ? 2 : 1); i++) {
        const t = i === 0 ? target : g.strongest()!;
        place(g, 'nut', t, form, (64 + level * 6) * g.range, 29 * p, 0.39);
      }
      break;
    case 10: {
      const r = (6 + level * 2) * g.range;
      if (alt) place(g, 'ray', g, form, r, 17 * p, 0.53);
      else {
        const count = ultra ? 5 : level >= 3 ? 2 : 1;
        for (let i = 0; i < count; i++)
          line(g, g, aim + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.32, r, 23 * p, 10);
      }
      if (crossed(g.levels, 10)) {
        const strong = g.strongest() ?? target;
        const bee = g.fields.find((f) => f.kind === 'sting') ?? at(g, aim + 1.57, 39);
        line(g, bee, angle(bee, strong), r, 15 * p, 10);
      }
      if (linked(g.levels, 2)) {
        for (let i = 0; i < 2; i++) {
          const bird = g.companion(i);
          line(g, bird, angle(bird, target), r * 0.7, 8 * p, 10);
        }
      }
      break;
    }
    case 11:
      if (crossed(g.levels, 11)) {
        for (const f of g.fields)
          if (f.kind === 'shade') volley(g, angle(f, target), 3, 0.25, p * 10, 5, 2, 11, f);
      }
      for (let i = 0; i < (ultra ? 2 : 1); i++) {
        const origin = at(g, aim + (i ? 1.57 : -1.57), 36);
        const f = place(g, 'nest', origin, form, 22, 12 * p, 3.6 + level * 0.36);
        f.bird = alt ? 6 : g.team[1 + (g.fields.length % (g.team.length - 1))];
        if (alt) g.shield = Math.min(45, g.shield + 4);
      }
      break;
  }
}

function burstNut(g: Survival, f: Field) {
  g.ring(f, f.radius, f.power, 9);
  g.shine('burst', f, f.radius * 0.8, '#ffe692', 0.35);
  if (f.kind === 'seed') return;
  if (linked(g.levels, 9)) {
    for (let i = 0; i < 6; i++) g.dart((TAU * i) / 6, 0.31 * f.power, 2, 4, f, 4);
  }
  const strong = g.strongest();
  if (strong && linked(g.levels, 10)) line(g, f, angle(f, strong), 11, f.power * 0.54, 10);
  if (f.form === PRIMARY_LEVEL) {
    for (let i = 0; i < 3; i++)
      place(g, 'seed', at(f, (TAU * i) / 3, f.radius * 0.66), f.form, f.radius * 0.72, f.power * 0.48, 0.29);
  } else if (f.form === ALT_LEVEL && strong && ++f.count < 4) {
    f.age = 0;
    f.life = 0.24;
    f.x = strong.x;
    f.y = strong.y;
  }
}

function current(g: Survival, f: Field, dt: number) {
  if (f.form !== ALT_LEVEL) {
    const returning = f.form === PRIMARY_LEVEL && f.age > f.life * 0.5;
    const a = returning ? angle(f, g) : 0;
    f.x += (returning ? 198 * Math.cos(a) : f.dx) * dt;
    f.y += (returning ? 198 * Math.sin(a) : f.dy) * dt;
  }
  if (crossed(g.levels, 7) && f.age >= f.count + 0.52) {
    f.count++;
    petals(g, f, 5, f.power * 0.75, 1);
  }
  if (f.tick > 0) return;
  f.tick += 0.24;
  for (const e of g.enemies) {
    if (!inRange(f, e, f.radius + e.radius)) continue;
    g.hurt(e, f.power, 0, 0, 7);
    if (e.kind < 4) {
      e.kx = (f.x - e.x) * 5;
      e.ky = (f.y - e.y) * 5;
    }
  }
}
function scorch(g: Survival, f: Field, dt: number) {
  const moving = f.kind === 'fire' && f.form === ALT_LEVEL;
  if (moving) {
    const t = g.strongest();
    if (t) {
      const step = Math.min(1, dt * 4.2);
      f.x += (t.x - f.x) * step;
      f.y += (t.y - f.y) * step;
    }
  }
  if (f.tick > 0) return;
  f.tick += 0.31;
  if (moving && f.count++ % 2 === 0) place(g, 'ember', f, f.form, f.radius * 0.72, f.power * 0.58, 1.06);
  for (const e of g.enemies) if (inRange(f, e, f.radius + e.radius)) g.hurt(e, f.power, 0, 0, f.source);
}
export function advanceFields(g: Survival, dt: number) {
  const n = g.fields.length;
  if (!n) return;
  for (let i = 0; i < n; i++) {
    const f = g.fields[i];
    f.age += dt;
    f.tick -= dt;
    if (f.kind === 'wind') current(g, f, dt);
    else if (f.kind === 'fire' || f.kind === 'ember') scorch(g, f, dt);
    else if (f.kind === 'nest' && f.tick <= 0) {
      const t = g.nearest(f);
      f.tick += linked(g.levels, 11) ? 0.33 : 0.66;
      if (t)
        volley(
          g,
          angle(f, t),
          f.form === ALT_LEVEL ? 3 : 1,
          0.21,
          f.power,
          3,
          f.form === PRIMARY_LEVEL ? 6 : 2,
          11,
          f,
        );
    } else if ((f.kind === 'ray' || f.kind === 'thunder') && f.tick <= 0 && f.count < 3) {
      const t = g.strongest();
      if (f.kind === 'ray') {
        if (t) line(g, g, angle(g, t), f.radius, f.power * (1 + 0.5 * f.count), 10);
      } else {
        if (t) {
          f.x = t.x;
          f.y = t.y;
        }
        g.shine('arc', { x: f.x + 6, y: f.y - 210 }, 3, '#c9efff', 0.26, '', f);
        const frozen = t && (t.ice > 0 || g.freeze > 0);
        g.ring(f, f.radius, f.power * (frozen && linked(g.levels, 3) ? 2 : 1), 3, 0.7);
      }
      f.count++;
      f.tick += 0.19;
    }
    advanceSpecial(g, f, dt);
    if (f.age < f.life) continue;
    if (f.kind === 'nut' || f.kind === 'seed') burstNut(g, f);
    if (f.kind === 'dive') dive(g, f.form, f.power);
    if (f.kind === 'fire' && f.form === PRIMARY_LEVEL) g.ring(f, f.radius * 1.21, f.power * 2.6, 6);
    if (f.kind === 'wind' && linked(g.levels, 7)) g.ring(f, f.radius * 1.35, f.power * 2.5);
  }
  g.fields = g.fields.filter((f) => f.age < f.life);
}
