import { describe, expect, it } from 'vitest';
import {
  canPlaceBird,
  collectDewAt,
  createMeadowState,
  placeBird,
  spawnEnemy,
  stepMeadow,
} from '../src/games/meadow/engine';

describe('鸟儿大战盗猎者 · PVZ 塔防', () => {
  it('enforces water-lane placement rules with heron carriers and amphibious birds', () => {
    const s = createMeadowState(5); // 荷塘浅滩, water rows [2,3]
    s.dew = 500;
    expect(canPlaceBird(s, 'woodpecker', 2, 3)).toBe(false);
    expect(canPlaceBird(s, 'kingfisher', 2, 3)).toBe(true);
    expect(placeBird(s, 'lotus', 2, 4)).toBe(true);
    expect(canPlaceBird(s, 'woodpecker', 2, 4)).toBe(true);
    expect(placeBird(s, 'woodpecker', 2, 4)).toBe(true);
  });

  it('breaks birdcages to drop bonus dew and lets peacock pop armored vans', () => {
    const s = createMeadowState(6);
    s.dew = 500;
    placeBird(s, 'peacock', 1, 4);
    spawnEnemy(s, 'van', 1, 4.5);
    for (let i = 0; i < 60; i++) stepMeadow(s, 1 / 30);
    expect(s.enemies.some((e) => e.kind === 'van')).toBe(false);

    spawnEnemy(s, 'cage', 0, 5);
    s.enemies[0].hp = 10;
    placeBird(s, 'eagle', 0, 1);
    expect(s.cagesSaved).toBe(1);
    expect(collectDewAt(s, 5, 0.5, 1.5)).toBe(50);
  });

  it('supports magnetic sun-dew collection and hoopoe defog/knockback', () => {
    const s = createMeadowState(7); // fog stage
    s.dew = 300;
    spawnEnemy(s, 'basic', 2, 5.0);
    const startX = s.enemies[0].x;
    placeBird(s, 'hoopoe', 2, 2);
    expect(s.defogTimer).toBeGreaterThan(0);
    expect(s.enemies[0].x).toBeGreaterThan(startX);
  });
});
