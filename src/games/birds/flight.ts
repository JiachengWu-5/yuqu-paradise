import { drawPortrait } from './skills';
import { clamp, type Paint, type Sprites } from '../arcade/core';

export const profileSheets = Array.from({ length: 6 }, (_, i) => 'profile-' + i);
export const soarSheets = Array.from({ length: 5 }, (_, i) => 'soar-' + (i + 1));

// Short side-view flights use the same articulated wing cycle as the migration game.
export function birdFlight(
  c: Paint,
  assets: Sprites,
  bird: number,
  x: number,
  y: number,
  size: number,
  time: number,
  left = false,
) {
  const page = assets.get(profileSheets[Math.floor(bird / 12)]);
  const image = page ?? assets.get('birdside');
  if (!image?.naturalWidth || (!page && bird >= 3)) {
    drawPortrait(c, assets, bird, x, y, size * 0.8);
    return;
  }
  const cell = page ? 104 : 196;
  const frames = page ? 10 : 14;
  const speed = bird === 0 || bird === 6 || bird >= 58 ? 2.15 : bird === 46 ? 4.5 : 2.85;
  c.save();
  c.translate(x, y);
  if (left) c.scale(-1, 1);
  c.drawImage(
    image,
    cell * (Math.floor(time * frames * speed) % frames),
    cell * (bird % 12),
    cell,
    cell,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  c.restore();
}

export class ReleasedBirds {
  private flights: { x: number; y: number; at: number; bird: number }[] = [];
  count = 0;
  add(x: number, y: number, at: number, bird = this.count % 3) {
    this.count++;
    this.flights.push({ x, y, at, bird });
    if (this.flights.length > 8) this.flights.shift();
    return bird;
  }
  draw(c: Paint, assets: Sprites, time: number, width: number, reduced: boolean) {
    this.flights = this.flights.filter((f) => time - f.at < 1.04);
    for (const f of this.flights) {
      const age = clamp((time - f.at) / 1.04, 0, 1);
      // Fly towards open space, keeping a newly freed bird visible at the edges.
      const left = f.x > width * 0.5;
      const x = f.x + (left ? -1 : 1) * age * (reduced ? 0 : 188);
      const y = f.y - (reduced ? 0 : Math.min(f.y + 60, 180) * (age * 0.63 + age * age * 0.37));
      c.save();
      c.globalAlpha = Math.min(1, 4 * (1 - age));
      birdFlight(c, assets, f.bird, x, y, 92, reduced ? 0 : age, left);
      c.restore();
    }
  }
}

export function rearFlight(
  c: Paint,
  assets: Sprites,
  id: number,
  x: number,
  y: number,
  size: number,
  time: number,
  bank = 0,
  i = 0,
) {
  const sheet = assets.get(id < 12 ? 'squad-flight' : 'soar-' + Math.floor(id / 12));
  const cell = id < 12 ? 128 : 104;
  if (!sheet) {
    drawPortrait(c, assets, id, x, y, size * 0.72);
    return;
  }
  const col = Math.floor(time * (id === 0 || id === 6 ? 21 : 30) + i * 4) % 10;
  c.save();
  c.translate(x, y);
  c.rotate(bank);
  c.drawImage(sheet, col * cell, (id % 12) * cell, cell, cell, -size / 2, -size / 2, size, size);
  c.restore();
}
