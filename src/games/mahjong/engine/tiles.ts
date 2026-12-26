import type { Tile, TileKind, TileSuit } from './types';

const NUM_CHARS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WIND_CHARS = ['东', '南', '西', '北'];
const DRAGON_CHARS = ['中', '發', '白'];

export const ORPHAN_KINDS: readonly TileKind[] = [
  0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33,
];

export function tileSuit(kind: TileKind): TileSuit {
  if (kind <= 8) return 'wan';
  if (kind <= 17) return 'tong';
  if (kind <= 26) return 'tiao';
  if (kind <= 30) return 'wind';
  return 'dragon';
}

export function tileNumber(kind: TileKind): number {
  if (kind <= 26) return (kind % 9) + 1;
  return 0;
}

export function isHonor(kind: TileKind): boolean {
  return kind >= 27;
}

export function isTerminal(kind: TileKind): boolean {
  if (kind >= 27) return false;
  const n = kind % 9;
  return n === 0 || n === 8;
}

export function isTerminalOrHonor(kind: TileKind): boolean {
  return isHonor(kind) || isTerminal(kind);
}

export function tileLabel(kind: TileKind): string {
  if (kind <= 8) return `${NUM_CHARS[kind]}万`;
  if (kind <= 17) return `${NUM_CHARS[kind - 9]}筒`;
  if (kind <= 26) return `${NUM_CHARS[kind - 18]}条`;
  if (kind <= 30) return `${WIND_CHARS[kind - 27]}风`;
  return DRAGON_CHARS[kind - 31];
}

export function tileShortGlyph(kind: TileKind): { top: string; bot: string } {
  if (kind <= 8) return { top: NUM_CHARS[kind], bot: '万' };
  if (kind <= 17) return { top: String(kind - 9 + 1), bot: '筒' };
  if (kind <= 26) return { top: String(kind - 18 + 1), bot: '条' };
  if (kind <= 30) return { top: WIND_CHARS[kind - 27], bot: '' };
  return { top: DRAGON_CHARS[kind - 31], bot: '' };
}

export function createDeck(): Tile[] {
  const tiles: Tile[] = [];
  for (let kind = 0; kind < 34; kind++) {
    for (let copy = 0; copy < 4; copy++) {
      tiles.push({
        id: `MJ-${kind}-${copy}`,
        kind,
      });
    }
  }
  return tiles;
}

export function createWall(rng: () => number = Math.random): Tile[] {
  const deck = createDeck();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i];
    deck[i] = deck[j];
    deck[j] = tmp;
  }
  return deck;
}

export function sortTiles(tiles: Tile[]): Tile[] {
  return tiles.slice().sort((a, b) => {
    if (a.kind !== b.kind) return a.kind - b.kind;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

export function toCounts(tiles: Tile[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) {
    counts[t.kind] += 1;
  }
  return counts;
}

export function removeTilesByKinds(
  hand: Tile[],
  kindsToRemove: readonly TileKind[],
): { remaining: Tile[]; removed: Tile[] } {
  const remaining = hand.slice();
  const removed: Tile[] = [];
  for (const kind of kindsToRemove) {
    const idx = remaining.findIndex((t) => t.kind === kind);
    if (idx >= 0) {
      removed.push(remaining.splice(idx, 1)[0]);
    }
  }
  return { remaining, removed };
}
