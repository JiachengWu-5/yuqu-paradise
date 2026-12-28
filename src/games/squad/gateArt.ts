import type { Squad } from './Squad';
import { screenX } from './projection';
import { digits } from './gear';
import { clamp, disk, label, rect, TAU, type Paint } from '../arcade/core';

// Split the panel at the player's actual lane. Its fragments curve up the
// road while the standing squad grows. Use deterministic paths so rendering
// (including reduced-motion mode) never consumes gameplay randomness.
export function breakGate(g: Squad, c: Paint) {
  const fx = g.surgeFx;
  if (!fx) return;
  const p = clamp(fx.age / 1.16, 0, 1);
  const burst = fx.factor === 4;
  const x = screenX(g.w, g.x, 0),
    cx = g.w / 2;
  const ease = 1 - (1 - Math.min(1, p * 3)) ** 3;
  c.save();
  if (!g.reduced) {
    if (p < 0.65) {
      c.save();
      c.globalAlpha = clamp(1 - p / 0.65, 0, 1);
      const beam = c.createLinearGradient(0, 73, 0, 455);
      beam.addColorStop(0, fx.color + '00');
      beam.addColorStop(0.84, fx.color + '36');
      beam.addColorStop(1, fx.color + '00');
      c.fillStyle = beam;
      c.fillRect(0, 73, g.w, 382);
      for (let n = 0; n < 2; n++) {
        const q = clamp(p * 2.55 - 0.16 * n, 0, 1);
        const r = 14 + (1 - (1 - q) ** 2) * (burst ? 209 : 166);
        c.beginPath();
        c.ellipse(x, 396, r, r * 0.52, 0, 0, TAU);
        c.strokeStyle = n ? '#fff8d6' : fx.color;
        c.lineWidth = 1 + (1 - q) * 6;
        c.stroke();
      }
      const total = g.eco ? 13 : burst ? 40 : 27;
      for (let i = 0; i < total; i++) {
        const angle = i * 2.399;
        const speed = (0.4 + (i % 9) * 0.09) * (burst ? 1.3 : 1);
        const dist = 75 + 262 * p;
        const xx = x + Math.cos(angle) * dist * speed,
          yy = 379 - Math.abs(Math.sin(angle)) * dist * 1.48 * speed + 100 * p * p;
        const s = ((i % 3) + 1) * 1.24;
        c.save();
        c.translate(xx, yy);
        c.rotate(angle + p * 7);
        if (i % 3 === 0) disk(c, 0, 0, s * 0.72, '#fff4dc');
        else {
          c.fillStyle = i % 2 ? fx.color : '#fff4c4';
          c.beginPath();
          c.moveTo(-3 * s, 0);
          c.quadraticCurveTo(s, -2 * s, 4 * s, 0);
          c.quadraticCurveTo(s, 1.8 * s, -3 * s, 0);
          c.fill();
        }
        c.restore();
      }
      c.restore();
    }
  }
  c.globalAlpha = clamp((1 - p) * 4, 0, 1);
  const middle = 217 - (g.reduced ? 0 : 36 * ease + p * 16);
  const size = g.reduced ? 1 : 0.72 + 0.28 * ease + 0.17 * Math.sin(Math.min(1, p * 4) * Math.PI);
  c.translate(cx, middle);
  c.scale(size, size);
  const ink = burst ? '#693623' : '#14342c';
  const shown = Math.round(fx.oldPower + (fx.targetPower - fx.oldPower) * (g.reduced ? 1 : ease));
  const name =
    fx.before !== fx.after
      ? '队员 ' + fx.before + ' → ' + fx.after
      : '基础 ' + digits(fx.oldPower) + ' → ' + digits(shown);
  rect(c, -85, 8, 170, 24, 10, '#092626f0');
  label(c, fx.label, 0, -10, burst ? 28 : 24, '#fff0a7', ink);
  label(c, name, 0, 21, 14, fx.color, '');
  c.restore();
}
