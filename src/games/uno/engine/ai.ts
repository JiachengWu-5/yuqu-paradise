import { unoCardPoints } from './deck';
import { getPlayableCardIds } from './rules';
import {
  stepUnoSeat,
  UNO_COLORS,
  type UnoCard,
  type UnoColor,
  type UnoSeat,
  type UnoState,
} from './types';

export type UnoAiDecision =
  | { type: 'play'; cardId: string; chosenColor?: UnoColor }
  | { type: 'draw' }
  | { type: 'pass' };

function isAttackCard(card: UnoCard): boolean {
  return (
    card.value === 'skip' ||
    card.value === 'reverse' ||
    card.value === 'draw2' ||
    card.value === 'wild4'
  );
}

function pickBestColor(hand: UnoCard[], excludeId?: string): UnoColor {
  const counts: Record<UnoColor, number> = {
    red: 0,
    yellow: 0,
    green: 0,
    blue: 0,
  };
  for (const c of hand) {
    if (c.id === excludeId || c.color === 'wild') continue;
    counts[c.color] += 1;
  }
  let best: UnoColor = 'red';
  let bestCount = -1;
  for (const color of UNO_COLORS) {
    if (counts[color] > bestCount) {
      bestCount = counts[color];
      best = color;
    }
  }
  return best;
}

export function chooseUnoAiAction(
  state: UnoState,
  seat: UnoSeat,
  freezeAi = false,
): UnoAiDecision {
  const hand = state.hands[seat];
  const playableIds = getPlayableCardIds(hand, state);
  const playable = hand.filter((c) => playableIds.has(c.id));

  if (playable.length === 0) {
    return state.drawnPlayableId ? { type: 'pass' } : { type: 'draw' };
  }

  // Cheat: Freeze AI avoids playing attack cards (+2 / +4 / skip / reverse)
  let pool = playable;
  if (freezeAi && seat !== 0) {
    const harmless = playable.filter((c) => !isAttackCard(c));
    if (harmless.length === 0) {
      return state.drawnPlayableId ? { type: 'pass' } : { type: 'draw' };
    }
    pool = harmless;
  }

  const diff = state.difficulty;

  if (diff === 'easy') {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return {
      type: 'play',
      cardId: pick.id,
      chosenColor: pick.color === 'wild' ? pickBestColor(hand, pick.id) : undefined,
    };
  }

  const nextSeat = stepUnoSeat(seat, state.direction, 1);
  const nextThreat = state.hands[nextSeat].length <= 2;

  const scored = pool.map((card) => {
    let score = unoCardPoints(card);
    if (card.color === 'wild') {
      // Save wild cards unless threatening or almost out
      score -= nextThreat && card.value === 'wild4' ? -60 : 35;
    }
    if (card.color === state.activeColor) score += 6;
    if (nextThreat && !freezeAi && isAttackCard(card)) {
      if (card.value === 'draw2' || card.value === 'wild4') score += 55;
      else score += 32;
    }
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored[0].card;
  return {
    type: 'play',
    cardId: chosen.id,
    chosenColor:
      chosen.color === 'wild' ? pickBestColor(hand, chosen.id) : undefined,
  };
}
