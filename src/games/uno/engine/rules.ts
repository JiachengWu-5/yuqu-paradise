import type { UnoCard, UnoColor, UnoState } from './types';

export function canPlayUnoCard(
  card: UnoCard,
  topCard: UnoCard | undefined,
  activeColor: UnoColor,
  pendingDraw: number,
): boolean {
  if (!topCard) return true;

  // Stacking rules when pendingDraw > 0
  if (pendingDraw > 0) {
    if (topCard.value === 'draw2') {
      return card.value === 'draw2' || card.value === 'wild4';
    }
    if (topCard.value === 'wild4') {
      return card.value === 'wild4';
    }
    return false;
  }

  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export function getPlayableCardIds(
  hand: UnoCard[],
  state: Pick<UnoState, 'discardPile' | 'activeColor' | 'pendingDraw' | 'drawnPlayableId'>,
): Set<string> {
  const top = state.discardPile[state.discardPile.length - 1];
  const playable = new Set<string>();
  for (const c of hand) {
    if (state.drawnPlayableId && c.id !== state.drawnPlayableId) continue;
    if (canPlayUnoCard(c, top, state.activeColor, state.pendingDraw)) {
      playable.add(c.id);
    }
  }
  return playable;
}
