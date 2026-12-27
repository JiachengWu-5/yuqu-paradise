import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DRESSUP_FACES, DRESSUP_OUTFITS } from '../src/games/dressup/engine/catalog';
import {
  createDefaultLook,
  evaluateLook,
  STYLING_CHALLENGES,
} from '../src/games/dressup/engine/dressupEngine';

describe('Dress-Up Studio catalog & scoring', () => {
  it('loads curated local assets and verifies every referenced WebP exists on disk', () => {
    expect(DRESSUP_FACES.length).toBeGreaterThanOrEqual(12);
    expect(DRESSUP_OUTFITS.length).toBeGreaterThanOrEqual(40);
    expect(DRESSUP_OUTFITS.some((o) => o.kind === 'real')).toBe(true);
    expect(DRESSUP_OUTFITS.some((o) => o.kind === 'anime')).toBe(true);

    const publicDir = path.resolve(__dirname, '../public');
    for (const f of DRESSUP_FACES) {
      const full = path.join(publicDir, f.src.replace(/^\.\//, ''));
      expect(fs.existsSync(full)).toBe(true);
    }
    for (const o of DRESSUP_OUTFITS) {
      const full = path.join(publicDir, o.src.replace(/^\.\//, ''));
      expect(fs.existsSync(full)).toBe(true);
    }
  });

  it('scores looks deterministically and supports SSS cheat mode', () => {
    const look = createDefaultLook();
    const springChal = STYLING_CHALLENGES[0];
    const springOutfit = DRESSUP_OUTFITS.find((o) => o.season === 'spring' && o.kind === 'real')!;
    const goodLook = {
      ...look,
      outfitId: springOutfit.id,
      backdrop: 'sakura' as const,
      accessory: 'flower_crown' as const,
    };
    const res = evaluateLook(goodLook, springChal, false);
    expect(res.score).toBeGreaterThanOrEqual(90);
    expect(['S', 'SSS']).toContain(res.grade);

    const cheated = evaluateLook(look, springChal, true);
    expect(cheated.score).toBe(100);
    expect(cheated.grade).toBe('SSS');
  });
});
