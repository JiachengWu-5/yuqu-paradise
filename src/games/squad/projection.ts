import { clamp } from '../arcade/core';

// Positive Z goes into the scene. The squad and the choice line stay planted
// in road space when the device rotates or the safe area changes.
export const horizon = -236;
export const zoomAt = (z: number) => 1 / (1 + 0.027 * z);
export const groundY = (z: number) => horizon + 656 * zoomAt(z);
export const scaleAt = (w: number, z: number) => Math.min(w * 0.093, 32) * zoomAt(z);
export const screenX = (w: number, x: number, z: number) => w / 2 + x * scaleAt(w, z);
export function pointerX(w: number, x: number) {
  return clamp((x - w / 2) / scaleAt(w, 0), -4.25, 4.25);
}
export function formation(n: number) {
  const columns = Math.min(6, Math.ceil(Math.sqrt(n * 1.47)));
  const team: { x: number; z: number }[] = [];
  let row = 0;
  for (let i = 0; i < n; ) {
    const size = Math.min(n - i, columns);
    // Captain stands in the middle of the first row. Other units fan out.
    for (let j = 0; j < size; j++) {
      const col = (j + Math.floor(size / 2)) % size;
      team.push({ x: (col - (size - 1) * 0.5) * 0.884, z: -row * 1.227 });
    }
    i += size;
    row++;
  }
  return team;
}
