import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DRESSUP_FACES, DRESSUP_OUTFITS } from '../src/games/dressup/engine/catalog';
import {
  applyInspirationFromCatalog,
  createDefaultLook,
  DRESS_ITEMS,
  evaluateLook,
  HAIR_BACK_STYLES,
  STYLING_CHALLENGES,
} from '../src/games/dressup/engine/dressupEngine';

describe('Dress-Up Studio 10-layer Paper-Doll & local catalog', () => {
  it('verifies all curated D:\\nvzhuang WebP assets exist on disk', () => {
    expect(DRESSUP_FACES.length).toBeGreaterThanOrEqual(12);
    expect(DRESSUP_OUTFITS.length).toBeGreaterThanOrEqual(40);
    expect(HAIR_BACK_STYLES.length).toBeGreaterThanOrEqual(6);
    expect(DRESS_ITEMS.length).toBeGreaterThanOrEqual(7);

    const publicDir = path.resolve(__dirname, '../public');
    for (const f of DRESSUP_FACES) {
      expect(fs.existsSync(path.join(publicDir, f.src.replace(/^\.\//, '')))).toBe(true);
    }
    for (const o of DRESSUP_OUTFITS) {
      expect(fs.existsSync(path.join(publicDir, o.src.replace(/^\.\//, '')))).toBe(true);
    }
  });

  it('maps D:\\nvzhuang inspiration outfits seamlessly onto paper-doll presets', () => {
    const base = createDefaultLook();
    const partyOutfit = DRESSUP_OUTFITS.find((o) => o.season === 'party' && o.kind === 'real')!;
    const mapped = applyInspirationFromCatalog(partyOutfit, base);
    expect(mapped.backdrop).toBe('redcarpet');
    expect(mapped.inspirationNote).toBe(partyOutfit.name);

    const animeOutfit = DRESSUP_OUTFITS.find((o) => o.kind === 'anime')!;
    const mappedAnime = applyInspirationFromCatalog(animeOutfit, base);
    expect(mappedAnime.backdrop).toBe('starlight');
    expect(mappedAnime.hairBack).toBe('twin_tails');
  });

  it('scores paper-doll looks deterministically and supports SSS cheat mode', () => {
    const look = createDefaultLook(); // lolita_pink + sakura + ribbon + heart_bag
    const springChal = STYLING_CHALLENGES[0];
    const res = evaluateLook(look, springChal, false);
    expect(res.score).toBeGreaterThanOrEqual(92);
    expect(['S', 'SSS']).toContain(res.grade);

    const cheated = evaluateLook(look, springChal, true);
    expect(cheated.score).toBe(100);
    expect(cheated.grade).toBe('SSS');
  });
});
