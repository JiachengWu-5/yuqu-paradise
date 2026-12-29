import { COLS, ARENA_ROWS } from './board';
import type { Flash } from './battle';

// Keep a short volley readable. All arrows still play, but hits on the same
// target share one total. Older labels move out of the way of newer ones.
export function combatLabels(effects: readonly Flash[]) {
  const latest = new Map<number, Flash>();
  for (let n = effects.length - 1; n >= 0; n--) {
    const f = effects[n];
    if (f.tag === '✦') continue;
    const prev = latest.get(f.target);
    if (!prev) latest.set(f.target, { ...f });
    else if (prev.tag.startsWith('−') && f.tag.startsWith('−')) {
      prev.tag = '−' + (Number(prev.tag.slice(1)) + Number(f.tag.slice(1)));
      prev.big ||= f.big;
    }
  }
  const visible: Flash[] = [];
  const labels = [...latest.values()].sort((a, b) => Number(b.bonus) - Number(a.bonus));
  for (const f of labels) {
    if (visible.length >= 10) break;
    const x = Math.min(COLS - 1, Math.max(0, f.tx)),
      y = f.ty + (f.ttl / f.duration) * 0.8 - 1.12;
    for (const [dx, dy] of lanes) {
      const tx = Math.min(COLS - 1, Math.max(0, x + dx)),
        ty = Math.max(-0.15, Math.min(ARENA_ROWS - 1, y + dy));
      if (visible.some((t) => Math.abs(tx - t.tx) < 0.95 && Math.abs(ty - t.ty) < 0.58)) continue;
      visible.push({ ...f, tx, ty });
      break;
    }
  }
  return visible;
}
const lanes = [
  [0, 0],
  [0, -0.64],
  [-0.8, 0],
  [0.8, 0],
  [0, 0.64],
  [-0.85, -0.64],
  [0.85, -0.64],
  [-0.85, 0.64],
  [0.85, 0.64],
];
