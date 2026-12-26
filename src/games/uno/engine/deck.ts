import { UNO_COLORS, type UnoCard, type UnoCardColor, type UnoValue } from './types';

const NUMBER_VALUES: readonly UnoValue[] = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
];
const ACTION_VALUES: readonly UnoValue[] = ['skip', 'reverse', 'draw2'];

const COLOR_ORDER: Record<UnoCardColor, number> = {
  red: 0,
  yellow: 1,
  green: 2,
  blue: 3,
  wild: 4,
};

const VALUE_ORDER: Record<UnoValue, number> = {
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  skip: 10,
  reverse: 11,
  draw2: 12,
  wild: 13,
  wild4: 14,
};

/** Official 108-card UNO deck */
export function createUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  for (const color of UNO_COLORS) {
    // 1x zero per color
    deck.push({ id: `U-${color}-0-0`, color, value: '0' });
    // 2x 1..9 per color
    for (const val of NUMBER_VALUES.slice(1)) {
      deck.push({ id: `U-${color}-${val}-0`, color, value: val });
      deck.push({ id: `U-${color}-${val}-1`, color, value: val });
    }
    // 2x Skip / Reverse / Draw 2 per color
    for (const val of ACTION_VALUES) {
      deck.push({ id: `U-${color}-${val}-0`, color, value: val });
      deck.push({ id: `U-${color}-${val}-1`, color, value: val });
    }
  }
  // 4x Wild & 4x Wild Draw 4
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `U-wild-w-${i}`, color: 'wild', value: 'wild' });
    deck.push({ id: `U-wild-w4-${i}`, color: 'wild', value: 'wild4' });
  }
  return deck;
}

export function shuffleUnoDeck(
  deck: UnoCard[],
  rng: () => number = Math.random,
): UnoCard[] {
  const copy = deck.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function unoCardPoints(card: UnoCard): number {
  if (card.value === 'wild' || card.value === 'wild4') return 50;
  if (
    card.value === 'skip' ||
    card.value === 'reverse' ||
    card.value === 'draw2'
  ) {
    return 20;
  }
  return Number(card.value);
}

export function unoValueLabel(value: UnoValue): string {
  switch (value) {
    case 'skip':
      return '禁';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return '🌈';
    case 'wild4':
      return '+4';
    default:
      return value;
  }
}

export function unoCardFullName(card: UnoCard): string {
  if (card.value === 'wild') return '万能变色';
  if (card.value === 'wild4') return '王牌 +4';
  const colorMap: Record<Exclude<UnoCardColor, 'wild'>, string> = {
    red: '红',
    yellow: '黄',
    green: '绿',
    blue: '蓝',
  };
  const valMap: Record<string, string> = {
    skip: '跳过',
    reverse: '反转',
    draw2: '+2',
  };
  return `${colorMap[card.color as Exclude<UnoCardColor, 'wild'>]}${valMap[card.value] ?? card.value}`;
}

export function sortUnoHand(cards: UnoCard[]): UnoCard[] {
  return cards.slice().sort((a, b) => {
    const cDiff = COLOR_ORDER[a.color] - COLOR_ORDER[b.color];
    if (cDiff !== 0) return cDiff;
    const vDiff = VALUE_ORDER[a.value] - VALUE_ORDER[b.value];
    if (vDiff !== 0) return vDiff;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
