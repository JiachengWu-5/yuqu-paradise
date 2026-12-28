import { speciesNames } from '../birds/species';
import type { AppSettings } from '../../platform/types';

type Difficulty = AppSettings['difficulty'];
export const capacity = 7;
export const fields = {
  easy: { name: '清晨芦荡', columns: 9, rows: 4, layers: 2, kinds: 8 },
  medium: { name: '雨后山谷', columns: 9, rows: 5, layers: 3, kinds: 12 },
  hard: { name: '星夜湿地', columns: 10, rows: 5, layers: 4, kinds: 16 },
};
export type Tile = { id: number; x: number; y: number; layer: number; above: number[]; below: number[] };
export interface Board {
  level: Difficulty;
  tiles: Tile[];
  birds: number[];
  removed: boolean[];
  tray: number[];
  route: number[];
  score: number;
  matches: number;
  moves: number;
  shuffles: number;
}
export type PickResult =
  | { ok: false; reason: 'covered' | 'danger' | 'full' }
  | { ok: true; next: Board; triple: boolean; slot: number; points: number };

function shuffled<T>(list: T[], random: () => number) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function layout(level: Difficulty) {
  const { columns, rows, layers } = fields[level];
  const tiles: Tile[] = [];
  for (let l = 0; l < layers; l++) {
    for (let i = 0; i < rows - l; i++)
      for (let j = 0; j < columns - l; j++) {
        // The top layer has separate islands so multiple moves are open at once.
        if (level === 'easy' && l === 1 && (j === 0 || j === 7)) continue;
        if (level === 'medium' && l === 2 && !(j % 2 === 0 && i === 1)) continue;
        if (level === 'hard' && l === 3 && (j === 1 || j === 5)) continue;
        const x = j + l * 0.5,
          y = i + l * 0.5;
        const id = tiles.length,
          below = [];
        for (const tile of tiles) {
          if (tile.layer < l && Math.abs(tile.x - x) < 1 && Math.abs(tile.y - y) < 1) {
            below.push(tile.id);
            tile.above.push(id);
          }
        }
        tiles.push({ id, x, y, layer: l, above: [], below });
      }
  }
  return tiles;
}
export function exposed(board: Pick<Board, 'tiles' | 'removed'>, i: number) {
  return !!board.tiles[i] && !board.removed[i] && board.tiles[i].above.every((id) => board.removed[id]);
}

// Select a random topological order first. Deal a valid seven-slot sequence
// into that order, and retain it as a complete witness for hints and undo.
function openingOrder(tiles: Tile[], removed: boolean[], random: () => number) {
  const blocks = tiles.map((t) => t.above.reduce((n, i) => n + Number(!removed[i]), 0));
  const open = tiles.filter((t) => !removed[t.id] && !blocks[t.id]).map((t) => t.id);
  const result: number[] = [];
  while (open.length) {
    const i = open.splice(Math.floor(random() * open.length), 1)[0];
    result.push(i);
    for (const j of tiles[i].below) if (!removed[j] && !--blocks[j]) open.push(j);
  }
  return result;
}
function sequence(count: number, level: Difficulty, random: () => number) {
  const k = fields[level].kinds;
  const identities = [
    0,
    1,
    2,
    ...shuffled(
      speciesNames.slice(3).map((_, i) => i + 3),
      random,
    ).slice(0, k - 3),
  ];
  // Deal complete passes through the roster before repeating species. This
  // guarantees that every layout contains the three lead birds, including easy.
  const output: number[] = [];
  let roster = identities.slice();
  for (let sets = count / 3; sets > 0; ) {
    const take = Math.min(sets, level === 'easy' ? 2 : 3, roster.length);
    const colors = roster.splice(0, take);
    if (!roster.length) roster = shuffled(identities.slice(), random);
    // At most three incomplete sets occupy six slots in this solution.
    output.push(
      ...shuffled(
        colors.flatMap((n) => [n, n, n]),
        random,
      ),
    );
    sets -= take;
  }
  return output;
}
export function deal(level: Difficulty, random = Math.random): Board {
  const tiles = layout(level);
  const removed = tiles.map(() => false);
  const route = openingOrder(tiles, removed, random);
  const birds: number[] = [];
  sequence(tiles.length, level, random).forEach((bird, i) => {
    birds[route[i]] = bird;
  });
  return { level, tiles, birds, removed, tray: [], route, score: 0, matches: 0, moves: 0, shuffles: 2 };
}

function counts(tray: number[]) {
  const tally = new Uint8Array(speciesNames.length);
  for (const id of tray) tally[id]++;
  return tally;
}
// The route is already topological. Here only the rack capacity can fail.
function fits(order: number[], birds: number[], held: Uint8Array, size: number) {
  const stock = held.slice();
  for (const i of order) {
    const id = birds[i];
    if (++stock[id] === 3) {
      stock[id] = 0;
      size -= 2;
    } else if (++size >= capacity) return false;
  }
  return size === 0;
}
export function provesSolvable(board: Board) {
  const occupied = board.removed.slice();
  if (board.route.length !== occupied.filter((v) => !v).length) return false;
  for (const i of board.route) {
    if (!exposed({ tiles: board.tiles, removed: occupied }, i)) return false;
    occupied[i] = true;
  }
  return fits(board.route, board.birds, counts(board.tray), board.tray.length);
}

// Taking an exposed tile early never invalidates the cover order. Usually it
// also fits in the rack. When it doesn't, try alternate, legal continuations.
// A bounded search may decline a hard-to-verify pick, but never commits an
// unproven state. The previous full witness is always retained on failure.
function continuation(board: Board, order: number[]): number[] | null {
  const { tiles, birds } = board;
  const held = counts(board.tray);
  if (fits(order, birds, held, board.tray.length)) return order;
  const blocks = tiles.map((t) => t.above.reduce((sum, i) => sum + Number(!board.removed[i]), 0));
  const gone = board.removed.slice(),
    prefix: number[] = [];
  const ranks: number[] = [];
  order.forEach((v, i) => {
    ranks[v] = i;
  });
  const seen = new Set<string>();
  let budget = 1600;
  function walk(size: number): number[] | null {
    if (--budget < 0) return null;
    const rest = order.filter((i) => !gone[i]);
    if (fits(rest, birds, held, size)) return prefix.concat(rest);
    const code = rest.join('.');
    if (seen.has(code)) return null;
    seen.add(code);
    const choices = rest.filter((i) => !blocks[i] && (size < capacity - 1 || held[birds[i]] === 2));
    const weight = (i: number) =>
      held[birds[i]] * 480 - ranks[i] + tiles[i].below.filter((j) => blocks[j] === 1).length * 3;
    choices.sort((a, b) => weight(b) - weight(a));
    for (const index of choices) {
      const id = birds[index],
        old = held[id],
        clears = old === 2;
      held[id] = clears ? 0 : old + 1;
      gone[index] = true;
      prefix.push(index);
      for (const j of tiles[index].below) blocks[j]--;
      const solution = walk(size + (clears ? -2 : 1));
      if (solution) return solution;
      for (const j of tiles[index].below) blocks[j]++;
      held[id] = old;
      gone[index] = false;
      prefix.pop();
      // A visible completing tile can safely be moved to the front: it
      // releases two slots and never covers another tile.
      if (clears || budget < 0) break;
    }
    return null;
  }
  return walk(board.tray.length);
}
export function pick(board: Board, index: number): PickResult {
  if (!exposed(board, index)) return { ok: false, reason: 'covered' };
  const tray = board.tray.slice(),
    id = board.birds[index];
  const first = tray.indexOf(id),
    last = tray.lastIndexOf(id);
  const triple = first >= 0 && first !== last;
  const slot = last < 0 ? tray.length : last + 1;
  if (triple) tray.splice(first, 2);
  else if (tray.length === capacity - 1) return { ok: false, reason: 'full' };
  else tray.splice(slot, 0, id);
  const removed = board.removed.slice();
  removed[index] = true;
  const points = triple ? 120 + (capacity - slot) * 4 : 5;
  const next = {
    ...board,
    removed,
    tray,
    moves: board.moves + 1,
    score: board.score + points,
    matches: board.matches + Number(triple),
  };
  const route = continuation(
    next,
    board.route.filter((i) => i !== index),
  );
  if (!route) return { ok: false, reason: 'danger' };
  next.route = route;
  return { ok: true, next, triple, points, slot };
}
export function shuffleRemaining(board: Board, random = Math.random): Board {
  if (board.shuffles <= 0 || !board.route.length) return board;
  const route = openingOrder(board.tiles, board.removed, random);
  const birds = board.birds.slice();
  route.forEach((i, k) => {
    birds[i] = board.birds[board.route[k]];
  });
  return { ...board, birds, route, shuffles: board.shuffles - 1 };
}
