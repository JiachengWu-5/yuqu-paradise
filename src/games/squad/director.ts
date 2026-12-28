import { clamp } from '../arcade/core';
import type { Stats } from './gear';

export interface Pace {
  pressure: number;
  previousPower: number;
}
export type Report = {
  kills: number;
  loss: number;
  size: number;
  near: number;
};
// Most of the army remains expendable. Raise the next wave's reserves and
// flank pressure when the vanguard dies far from the squad; never rewrite
// a live foe's stats, or use a transient combo as the enemy power floor.
export function reportWave(pace: Pace, report: Report, stats: Stats, basePower: number): Pace {
  const { loss, kills, size, near } = report;
  const ratio = clamp(kills / Math.max(1, size), 0, 1);
  const squeezed = stats.count + stats.armor <= 3 || loss >= 3;
  const urgency = squeezed
    ? -0.92
    : loss > 0
      ? -0.32
      : ratio > 0.84 && near < 3
        ? 0.58
        : ratio > 0.68
          ? 0.3
          : near > 6
            ? -0.28
            : 0.035;
  return { previousPower: basePower, pressure: clamp(0.76 * pace.pressure + urgency, -1, 1) };
}
export function nextWave(cleared: number, pace: Pace, level: number) {
  const curve = [32, 50, 65, 78, 83, 96, 106, 114, 121, 132, 141, 153];
  const step = Math.min(cleared, 11),
    season = Math.floor(cleared / 12);
  const pressure = cleared < 2 ? 0 : pace.pressure;
  // The first two gates are the only time the player has no wing equipment.
  const ramp = level > 2 && cleared < 3 ? 2 : level;
  const size = Math.round(
    (curve[step] + 12 * season) * (1 + pressure * 0.24) * [0.95, 1, 1.064, 1.16, 1.26][ramp],
  );
  // Increase the strength of later ranks. A section changes one gate behind
  // the player, so an upgrade has time to chew through familiar opponents.
  const mobile =
    cleared < 2
      ? [4, 7][step]
      : Math.max(8, pace.previousPower * (cleared < 5 ? 0.034 : 0.019) * (1 + pressure * 0.24));
  const tier = Math.floor(cleared / 4) + 1;
  const baseHP = mobile * [0.79, 1, 1.32, 1.65, 2.06][ramp];
  const speed = (5.16 + step * 0.17) * [0.94, 1, 1.06, 1.093, 1.15][ramp] * (1 + pressure * 0.068);
  return { size, baseHP, speed, tier, pressure };
}
export function convoyHull(station: number, level: number, pace: Pace, permanentPower: number) {
  const tutorial = [2100, 8300, 20000];
  // Use the previous section's normal firepower, with predictable milestones
  // for each encounter. A recent fourfold gate or a bird combo stays valuable.
  const base = pace.previousPower || permanentPower;
  const budget = base * (4.8 + station * 0.68) * (1 + 0.23 * pace.pressure);
  return Math.round(Math.max(budget, tutorial[station] ?? 30000) * [0.79, 1, 1.21, 1.48, 1.82][level]);
}
