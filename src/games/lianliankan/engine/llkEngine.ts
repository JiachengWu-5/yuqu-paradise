/**
 * Lianliankan (连连看) pure engine with exact <=2-turn BFS pathfinding over padded grid.
 */
export type LlkDifficulty = 'easy' | 'medium' | 'hard';
export type LlkGravity = 'static' | 'down' | 'left';

export interface LlkPos {
  readonly r: number;
  readonly c: number;
}

export interface LlkPair {
  a: LlkPos;
  b: LlkPos;
  path: LlkPos[];
}

export const LLK_CONFIGS: Record<LlkDifficulty, { rows: number; cols: number; kinds: number; seconds: number; label: string }> = {
  easy: { rows: 6, cols: 10, kinds: 15, seconds: 150, label: '休闲 6×10' },
  medium: { rows: 8, cols: 12, kinds: 20, seconds: 210, label: '标准 8×12' },
  hard: { rows: 8, cols: 14, kinds: 24, seconds: 240, label: '大师 8×14' },
};

/** 0 = empty cell; 1..kinds = tile icon ID */
export type LlkGrid = number[][];

function shuffle<T>(arr: T[],random:()=>number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createLlkGrid(diff: LlkDifficulty,random=Math.random): LlkGrid {
  const { rows, cols, kinds } = LLK_CONFIGS[diff];
  const total = rows * cols;
  const pairs = total / 2;
  const pool: number[] = [];
  for (let i = 0; i < pairs; i++) {
    const kind = (i % kinds) + 1;
    pool.push(kind, kind);
  }
  const mixed = shuffle(pool,random);
  const grid: LlkGrid = [];
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    const row: number[] = [];
    for (let c = 0; c < cols; c++) row.push(mixed[idx++]);
    grid.push(row);
  }
  if (!findAnyLlkPair(grid)) {
    return shuffleLlkGrid(grid,random);
  }
  return grid;
}

export function countRemainingTiles(grid: LlkGrid): number {
  let n = 0;
  for (const row of grid) for (const v of row) if (v !== 0) n++;
  return n;
}

const DIRS: ReadonlyArray<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/**
 * Exact <=2-turn BFS over padded (rows+2) x (cols+2) grid.
 * Returns polyline corner waypoints in ORIGINAL grid coordinates (may be -1 or rows/cols on outer rim!).
 */
export function findLinkPath(grid: LlkGrid, a: LlkPos, b: LlkPos): LlkPos[] | null {
  if (a.r === b.r && a.c === b.c) return null;
  const rows = grid.length;
  const cols = grid[0].length;
  if (
    a.r < 0 || a.r >= rows || a.c < 0 || a.c >= cols ||
    b.r < 0 || b.r >= rows || b.c < 0 || b.c >= cols
  ) {
    return null;
  }
  const valA = grid[a.r][a.c];
  const valB = grid[b.r][b.c];
  if (valA === 0 || valA !== valB) return null;

  const pRows = rows + 2;
  const pCols = cols + 2;
  const sr = a.r + 1;
  const sc = a.c + 1;
  const tr = b.r + 1;
  const tc = b.c + 1;

  const isPassable = (pr: number, pc: number) => {
    if (pr === tr && pc === tc) return true;
    const gr = pr - 1;
    const gc = pc - 1;
    if (gr < 0 || gr >= rows || gc < 0 || gc >= cols) return true; // outer rim!
    return grid[gr][gc] === 0;
  };

  // bestTurns[(pr*pCols + pc)*4 + dir] = min turns to reach
  const bestTurns = new Int8Array(pRows * pCols * 4).fill(9);
  interface Node {
    pr: number;
    pc: number;
    dir: number;
    turns: number;
    corners: LlkPos[];
  }
  const queue: Node[] = [];

  for (let d = 0; d < 4; d++) {
    const nr = sr + DIRS[d][0];
    const nc = sc + DIRS[d][1];
    if (nr < 0 || nr >= pRows || nc < 0 || nc >= pCols) continue;
    if (!isPassable(nr, nc)) continue;
    if (nr === tr && nc === tc) {
      return [a, b];
    }
    const idx = (nr * pCols + nc) * 4 + d;
    bestTurns[idx] = 0;
    queue.push({ pr: nr, pc: nc, dir: d, turns: 0, corners: [a] });
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (let nd = 0; nd < 4; nd++) {
      // Skip 180-degree reverse
      if ((cur.dir ^ 1) === nd) continue;
      const nt = cur.turns + (nd === cur.dir ? 0 : 1);
      if (nt > 2) continue;
      const nr = cur.pr + DIRS[nd][0];
      const nc = cur.pc + DIRS[nd][1];
      if (nr < 0 || nr >= pRows || nc < 0 || nc >= pCols) continue;
      if (!isPassable(nr, nc)) continue;

      const nextCorners =
        nd === cur.dir ? cur.corners : [...cur.corners, { r: cur.pr - 1, c: cur.pc - 1 }];
      if (nr === tr && nc === tc) {
        return [...nextCorners, b];
      }

      const idx = (nr * pCols + nc) * 4 + nd;
      if (nt < bestTurns[idx]) {
        bestTurns[idx] = nt;
        queue.push({ pr: nr, pc: nc, dir: nd, turns: nt, corners: nextCorners });
      }
    }
  }

  return null;
}

export function applyLlkGravity(grid: LlkGrid, mode: LlkGravity): LlkGrid {
  if (mode === 'static') return grid;
  const rows = grid.length;
  const cols = grid[0].length;
  const next = grid.map((r) => r.slice());

  if (mode === 'down') {
    for (let c = 0; c < cols; c++) {
      let write = rows - 1;
      for (let r = rows - 1; r >= 0; r--) {
        if (next[r][c] !== 0) {
          const val = next[r][c];
          next[r][c] = 0;
          next[write--][c] = val;
        }
      }
    }
  } else if (mode === 'left') {
    for (let r = 0; r < rows; r++) {
      let write = 0;
      for (let c = 0; c < cols; c++) {
        if (next[r][c] !== 0) {
          const val = next[r][c];
          next[r][c] = 0;
          next[r][write++] = val;
        }
      }
    }
  }
  return next;
}

export function findAnyLlkPair(grid: LlkGrid): LlkPair | null {
  const byKind = new Map<number, LlkPos[]>();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      const v = grid[r][c];
      if (v === 0) continue;
      const list = byKind.get(v) ?? [];
      list.push({ r, c });
      byKind.set(v, list);
    }
  }

  for (const positions of byKind.values()) {
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const path = findLinkPath(grid, positions[i], positions[j]);
        if (path) {
          return { a: positions[i], b: positions[j], path };
        }
      }
    }
  }
  return null;
}

export function shuffleLlkGrid(grid: LlkGrid,random=Math.random): LlkGrid {
  const positions: LlkPos[] = [];
  const values: number[] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[0].length; c++) {
      if (grid[r][c] !== 0) {
        positions.push({ r, c });
        values.push(grid[r][c]);
      }
    }
  }
  for (let attempt = 0; attempt < 25; attempt++) {
    const mixed = shuffle(values,random);
    const next = grid.map((r) => r.slice());
    positions.forEach((p, idx) => {
      next[p.r][p.c] = mixed[idx];
    });
    if (findAnyLlkPair(next)) return next;
  }
  // Even with a pathological RNG there is always a path between the
  // topmost tiles of two columns, via the empty row above the board.
  if (positions.length < 2) return grid;
  const a=positions[0], b=positions.find(p=>p.c!==a.c)??positions[1];
  const twin=positions.find(p=>p!==a && grid[p.r][p.c]===grid[a.r][a.c]);
  if(!twin) return grid;
  const next=grid.map(row=>row.slice());
  [next[b.r][b.c],next[twin.r][twin.c]]=[next[twin.r][twin.c],next[b.r][b.c]];
  return next;
}

export function removeLlkPair(grid: LlkGrid, a: LlkPos, b: LlkPos, gravity: LlkGravity): LlkGrid {
  const next = grid.map((r) => r.slice());
  next[a.r][a.c] = 0;
  next[b.r][b.c] = 0;
  return applyLlkGravity(next, gravity);
}

export function cheatClearLlkPairs(grid: LlkGrid, count = 3, gravity: LlkGravity = 'static'): { grid: LlkGrid; cleared: number } {
  let cur = grid;
  let cleared = 0;
  for (let i = 0; i < count; i++) {
    const pair = findAnyLlkPair(cur);
    if (!pair) break;
    cur = removeLlkPair(cur, pair.a, pair.b, gravity);
    cleared++;
  }
  return { grid: cur, cleared };
}
