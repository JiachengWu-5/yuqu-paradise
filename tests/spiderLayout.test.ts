import { describe, expect, it } from 'vitest';
import { spiderLayout } from '../src/games/spider/ui/cardLayout';
import { createSpiderState, dealSpiderStock } from '../src/games/spider/engine/spiderEngine';

describe('Spider landscape geometry', () => {
  for (const [w, h] of [
    [535, 218],
    [694, 288],
    [1160, 595],
    [1260, 820],
  ]) {
    it('keeps every column inside ' + w + '×' + h + ' and does not stretch the cards', () => {
      let state = createSpiderState(4);
      for (let round = 0; round < 6; round++) {
        const columns = [...state.tableau, state.tableau.flat().slice(0, 28)];
        const { cardWidth, cardHeight, stacks } = spiderLayout(w, h, columns);
        expect(cardWidth * 10).toBeLessThan(w);
        expect(Math.abs(cardWidth / cardHeight - 5 / 7)).toBeLessThan(0.01);
        for (const stack of stacks) {
          expect(stack.offsets.at(-1)! + cardHeight).toBeLessThanOrEqual(h);
          expect(stack.offsets).toEqual([...stack.offsets].sort((a, b) => a - b));
        }
        state = dealSpiderStock(state);
      }
    });
  }
});
