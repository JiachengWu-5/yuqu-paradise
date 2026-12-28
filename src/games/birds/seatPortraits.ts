import { speciesNames } from './species';
// Draw a new, non-repeating cast per hand without consuming any randomness
// from the card engine. A redeal of the same match keeps all seats stable.
export function portraitDeck(random: () => number = Math.random) {
  const deck = speciesNames.map((_, i) => i);
  for (let i = deck.length - 1; i > 0; i--) {
    const next = Math.floor(random() * (i + 1));
    [deck[i], deck[next]] = [deck[next], deck[i]];
  }
  return deck;
}
export function castFor(deck: readonly number[], match: number, people: number) {
  return Array.from({ length: people }, (_, i) => deck[(match * people + i) % deck.length]);
}
