import { clamp, TAU, type Paint } from '../arcade/core';
import { groundY, screenX, scaleAt } from './projection';
import { weapons } from './gear';
import type { Bot } from './types';

export type ToolSlot = { gun: number; rank: number };
export type WingArc = {
  gun: number;
  x: number;
  z: number;
  tx: number;
  tz: number;
  age: number;
  rank: number;
};
export const sideRank = 3;
export const sideId = (gun: number) => 'flank-' + gun;
export const toolShare = (rank: number) => 0.08 + rank * 0.1;
export const flankRate = (kit: ToolSlot[]) => 1 + kit.reduce((n, x) => n + toolShare(x.rank), 0);
export const cooldowns = [0.82, 1.52, 1.39, 1.72, 1.19, 1.65];
// Side instruments cast independently. Their reference is single-target
// sustained firepower. Multiple targets or bird relays can raise actual damage.
export function toolChoices(main: number, kit: ToolSlot[]) {
  return weapons.flatMap((_, gun) => {
    if (gun === main) return [];
    const here = kit.find((s) => s.gun === gun);
    return (here ? here.rank < sideRank : kit.length < 2) ? [sideId(gun)] : [];
  });
}
export function toolLabel(gun: number, rank: number) {
  return [
    '四连啄，优先击破护甲',
    '撒出 ' + (4 + rank * 2) + ' 枚扇羽',
    '冰蓝光梭贯穿整列',
    '月轮爆开，范围减速 ' + (1 + rank * 0.5) + ' 秒',
    '回声跳向附近 ' + (3 + rank * 2) + ' 个目标',
    '双风刃横扫一整排',
  ][gun];
}
export function sideChoice(kit: ToolSlot[], gun: number) {
  const prior = kit.find((x) => x.gun === gun)?.rank ?? 0;
  const rank = prior + 1;
  const w = weapons[gun];
  return {
    id: sideId(gun),
    title: w.name + (prior ? ' ' + prior + ' → ' + rank + ' 级' : ''),
    color: w.color,
    text:
      toolLabel(gun, rank) +
      '。' +
      (prior ? '威力 ' + Math.round(toolShare(prior) * 100) + '% → ' : '独立出手，主火力的 ') +
      Math.round(toolShare(rank) * 100) +
      '%。',
  };
}
export function validTools(main: number, slots: ToolSlot[]) {
  return (
    Array.isArray(slots) &&
    slots.length <= 2 &&
    slots.every(
      (t) =>
        t &&
        Number.isInteger(t.gun) &&
        !!weapons[t.gun] &&
        t.gun !== main &&
        Number.isInteger(t.rank) &&
        t.rank >= 1 &&
        t.rank <= sideRank,
    ) &&
    new Set(slots.map((t) => t.gun)).size === slots.length
  );
}
export function pickFoe(enemies: Bot[], gun: number, x: number, reach: number) {
  let target: Bot | undefined,
    best = Infinity;
  for (const b of enemies) {
    if (b.health <= 0 || b.z > reach || b.z < -0.15) continue;
    const heavy = b.boss || b.type === 2 || b.type === 8;
    const score = b.z + Math.abs(b.x - x) * 0.9 - (gun === 0 && heavy ? 9 : 0);
    if (score < best) {
      best = score;
      target = b;
    }
  }
  return target;
}

export function paintStrokes(c: Paint, w: number, strokes: WingArc[], eco: boolean) {
  if (!strokes.length) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const arc of strokes) {
    const { gun, age, rank } = arc;
    const tone = ['#ffaf59', '#47ffc5', '#31dfe4', '#b6daff', '#ffd769', '#ff785a'][gun];
    const t = clamp(age / 0.38, 0, 1);
    const x = screenX(w, arc.x, arc.z),
      y = groundY(arc.z) - 28;
    const tx = screenX(w, arc.tx, arc.tz),
      ty = groundY(arc.tz) - 14;
    const width = scaleAt(w, arc.tz);
    c.globalAlpha = Math.min(1, (1 - t) * 1.64);
    const ray = (start: number, end: number, tx1 = tx, ty1 = ty) => {
      const x0 = x + (tx1 - x) * start,
        y0 = y + (ty1 - y) * start;
      const x1 = x + (tx1 - x) * end,
        y1 = y + (ty1 - y) * end;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      if (!eco) {
        c.lineWidth = gun === 2 ? 14 + rank * 2 : 8;
        c.strokeStyle = tone + '55';
        c.stroke();
      }
      c.lineWidth = gun === 2 ? 7 + rank : 4;
      c.strokeStyle = tone;
      c.stroke();
      c.lineWidth = gun === 2 ? 3 : 1.8;
      c.strokeStyle = '#fff9db';
      c.stroke();
    };
    if (gun === 0) {
      for (let k = 0; k < 4; k++) {
        const p = Math.min(1, t * 2.1 + 0.36 - 0.19 * k);
        if (p > 0 && p < 1) ray(Math.max(0, p - 0.16), p, tx + (k % 2 ? 4 : -4));
      }
    } else if (gun === 2) {
      ray(t * 0.62, 1);
    } else if (gun === 5) {
      ray(0, Math.min(1, 0.6 + t * 3));
      for (const side of [-1, 1]) {
        const shift = tx + side * width * t * 7;
        c.beginPath();
        c.ellipse(shift, ty, width * 0.83, width * 0.41, side * t * 6, 0, TAU * 0.81);
        c.lineWidth = 7;
        c.strokeStyle = tone;
        c.stroke();
        c.lineWidth = 2.9;
        c.strokeStyle = '#fff4d0';
        c.stroke();
      }
    } else if (gun === 3) {
      ray(t, 1);
      c.beginPath();
      c.ellipse(tx, ty, width * (1.3 + rank * 0.33) * t, width * (0.7 + rank * 0.2) * t, 0, 0, TAU);
      c.lineWidth = 6;
      c.strokeStyle = '#8adff9';
      c.stroke();
      c.lineWidth = 2;
      c.strokeStyle = '#fff';
      c.stroke();
    } else if (gun === 1) {
      const a = Math.atan2(ty - y, tx - x);
      c.beginPath();
      c.arc(x, y, 15 + 32 * t, a - 0.85, a + 0.85);
      c.lineWidth = 4;
      c.strokeStyle = tone;
      c.stroke();
    } else {
      ray(0.15 + t * 0.65, 1);
      for (const s of [1, 1.6]) {
        c.beginPath();
        c.arc(tx, ty, (5 + 18 * t) * s, 0, TAU);
        c.lineWidth = 2.8;
        c.strokeStyle = tone;
        c.stroke();
      }
    }
  }
  c.restore();
}
