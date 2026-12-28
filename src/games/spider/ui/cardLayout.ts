import type { SpiderCard } from '../engine/spiderEngine';

/** Standard poker proportions. The column spacing, never the card, stretches. */
export const CARD_RATIO = 5 / 7;
export function spiderLayout(width: number, height: number, columns: SpiderCard[][]) {
  const cardWidth = Math.floor(Math.min(width / 11.3, height * 0.211, 108));
  const cardHeight = Math.round(cardWidth / CARD_RATIO);
  const stacks = columns.map((col) => {
    // Only the cards before the last one contribute an overlap. This also
    // keeps intermediate deal/flip frames inside the play area.
    const hidden = col.slice(0, -1).filter((c) => !c.faceUp).length;
    const open = Math.max(0, col.length - hidden - 1);
    const space = Math.max(0, height - cardHeight - 6);
    const back = Math.min(Math.round(cardWidth * 0.183), space / Math.max(1, hidden + open * 3.2));
    const face = Math.min(Math.round(cardWidth * 0.38), (space - hidden * back) / Math.max(1, open));
    let y = 0;
    const offsets = col.map((card) => {
      const pos = Math.round(y);
      y += card.faceUp ? face : back;
      return pos;
    });
    return { offsets, face, back };
  });
  return { cardWidth, cardHeight, stacks };
}
