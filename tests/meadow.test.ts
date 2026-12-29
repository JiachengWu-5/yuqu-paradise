import { describe, expect, it } from 'vitest';
import {
  BIRD_DEFS,
  awakenBird,
  canPlaceBird,
  collectDewAt,
  createMeadowState,
  placeBird,
  spawnEnemy,
  stepMeadow,
} from '../src/games/meadow/engine';

describe('鸟儿大战盗猎者 · PVZ 塔防', () => {
  it('requires the matching conveyor card and consumes it only on success', () => {
    const s = createMeadowState(10);
    const before = [...s.conveyor];
    expect(placeBird(s, 'kingfisher', 2, 1)).toBe(false);
    expect(placeBird(s, 'kingfisher', 2, 1, 1)).toBe(false);
    expect(placeBird(s, 'kingfisher', 2, 1, 14)).toBe(false);
    expect(s.conveyor).toEqual(before);
    expect(placeBird(s, 'kingfisher', 2, 1, 0)).toBe(true);
    expect(s.conveyor).toEqual(before.slice(1));
  });
  it('protects the platform while a bird is on it', () => {
    const s = createMeadowState(5);
    s.dew = 500;
    placeBird(s, 'lotus', 2, 4);
    placeBird(s, 'woodpecker', 2, 4);
    const [base, bird] = s.plants.map(p => p.hp);
    spawnEnemy(s, 'basic', 2, 4.5);
    stepMeadow(s, 0.05);
    expect(s.plants[0].hp).toBe(base);
    expect(s.plants[1].hp).toBeLessThan(bird);
  });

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

  it('provides non-empty desc, habitat, and role metadata for every bird', () => {
    for (const def of BIRD_DEFS) {
      expect(def.desc.length).toBeGreaterThan(5);
      expect(def.habitat.length).toBeGreaterThan(0);
      expect(def.role.length).toBeGreaterThan(0);
    }
  });

  it('awakens birds with role-specific bursts and refunds awaken charges from cages', () => {
    const s = createMeadowState(0);
    s.dew = 400;
    expect(s.awakens).toBe(1);
    placeBird(s, 'sunbird', 1, 1);
    expect(awakenBird(s, 1, 1)).toBe(true);
    expect(s.awakens).toBe(0);
    expect(s.orbs.filter((o) => o.value === 50)).toHaveLength(3);

    // Breaking a cage restores +1 awaken charge
    spawnEnemy(s, 'cage', 0, 5);
    s.enemies[0].hp = 10;
    placeBird(s, 'eagle', 0, 1);
    expect(s.awakens).toBe(1);
    placeBird(s, 'kingfisher', 2, 2);
    expect(awakenBird(s, 2, 2)).toBe(true);
    expect(s.bullets.length).toBeGreaterThanOrEqual(6);
  });
});
