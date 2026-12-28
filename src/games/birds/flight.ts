import { drawPortrait } from './skills';
import { clamp, type Paint, type Sprites } from '../arcade/core';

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
  const image = assets.get('birdside');
  if (!image?.naturalWidth) return;
  c.save();
  c.translate(x, y);
  if (left) c.scale(-1, 1);
  c.drawImage(
    image,
    196 * (Math.floor(time * 39) % 14),
    196 * (bird % 3),
    196,
    196,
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
      if (f.bird < 3) birdFlight(c, assets, f.bird, x, y, 92, reduced ? 0 : age, left);
      else drawPortrait(c, assets, f.bird, x, y, 76, true);
      c.restore();
    }
  }
}
