/**
 * Match-3 (对对碰) pure engine: 8x8 grid, 7 distinct gem kinds, special tiles (row/col/bomb/rainbow),
 * cascading gravity combos, deadlock detection & shuffling, and level progression.
 */
export const M3_ROWS = 8;
export const M3_COLS = 8;
export const M3_KINDS = 7;

export type M3Special = 'none' | 'row' | 'col' | 'bomb' | 'rainbow';

export interface M3Cell {
  readonly id: number;
  readonly kind: number; // 0..6 (-1 for rainbow)
  readonly special: M3Special;
}

export interface M3Pos {
  readonly r: number;
  readonly c: number;
}

export interface M3MatchGroup {
  cells: M3Pos[];
  kind: number;
  orientation: 'h' | 'v' | 'l';
}

export interface M3CascadeStep {
  /** Board just before the burst and after gravity. Rows never alias the working grid. */
  before: M3Cell[][];
  after: M3Cell[][];
  cleared: M3Pos[];
  spawnedSpecials: Array<{ pos: M3Pos; special: M3Special; kind: number }>;
  points: number;
  comboIndex: number;
}

export interface M3SwapResult {
  valid: boolean;
  board: M3Cell[][];
  steps: M3CascadeStep[];
  totalPoints: number;
  maxCombo: number;
  specialsTriggered: number;
}

let nextCellId = 1;
function makeCell(kind?: number, special: M3Special = 'none'): M3Cell {
  const k = kind ?? Math.floor(Math.random() * M3_KINDS);
  return { id: nextCellId++, kind: special === 'rainbow' ? -1 : k, special };
}

function cloneBoard(b: M3Cell[][]): M3Cell[][] {
  return b.map((row) => row.map((c) => ({ ...c })));
}

function findRuns(board: (M3Cell | null)[][]): {
  hRuns: M3Pos[][];
  vRuns: M3Pos[][];
} {
  const hRuns: M3Pos[][] = [];
  const vRuns: M3Pos[][] = [];

  for (let r = 0; r < M3_ROWS; r++) {
    let start = 0;
    while (start < M3_COLS) {
      const cell = board[r][start];
      if (!cell || cell.kind < 0) {
        start++;
        continue;
      }
      let end = start + 1;
      while (end < M3_COLS && board[r][end]?.kind === cell.kind) end++;
      if (end - start >= 3) {
        const run: M3Pos[] = [];
        for (let c = start; c < end; c++) run.push({ r, c });
        hRuns.push(run);
      }
      start = end;
    }
  }

  for (let c = 0; c < M3_COLS; c++) {
    let start = 0;
    while (start < M3_ROWS) {
      const cell = board[start][c];
      if (!cell || cell.kind < 0) {
        start++;
        continue;
      }
      let end = start + 1;
      while (end < M3_ROWS && board[end][c]?.kind === cell.kind) end++;
      if (end - start >= 3) {
        const run: M3Pos[] = [];
        for (let r = start; r < end; r++) run.push({ r, c });
        vRuns.push(run);
      }
      start = end;
    }
  }

  return { hRuns, vRuns };
}

export function findMatches(board: (M3Cell | null)[][]): M3MatchGroup[] {
  const { hRuns, vRuns } = findRuns(board);
  const groups: M3MatchGroup[] = [];
  const usedV = new Set<number>();

  for (const hr of hRuns) {
    const kind = board[hr[0].r][hr[0].c]!.kind;
    let merged = hr.slice();
    let isL = false;
    for (let vi = 0; vi < vRuns.length; vi++) {
      if (usedV.has(vi)) continue;
      const vr = vRuns[vi];
      if (board[vr[0].r][vr[0].c]!.kind !== kind) continue;
      const intersects = vr.some((vp) => hr.some((hp) => hp.r === vp.r && hp.c === vp.c));
      if (intersects) {
        usedV.add(vi);
        isL = true;
        for (const vp of vr) {
          if (!merged.some((m) => m.r === vp.r && m.c === vp.c)) merged.push(vp);
        }
      }
    }
    groups.push({
      cells: merged,
      kind,
      orientation: isL ? 'l' : 'h',
    });
  }

  for (let vi = 0; vi < vRuns.length; vi++) {
    if (usedV.has(vi)) continue;
    const vr = vRuns[vi];
    groups.push({
      cells: vr,
      kind: board[vr[0].r][vr[0].c]!.kind,
      orientation: 'v',
    });
  }

  return groups;
}

export function findValidMoves(board: M3Cell[][]): Array<{ a: M3Pos; b: M3Pos }> {
  const moves: Array<{ a: M3Pos; b: M3Pos }> = [];
  const trySwap = (r1: number, c1: number, r2: number, c2: number) => {
    const cellA = board[r1][c1];
    const cellB = board[r2][c2];
    if (cellA.special === 'rainbow' || cellB.special === 'rainbow') {
      moves.push({ a: { r: r1, c: c1 }, b: { r: r2, c: c2 } });
      return;
    }
    if (cellA.special !== 'none' && cellB.special !== 'none') {
      moves.push({ a: { r: r1, c: c1 }, b: { r: r2, c: c2 } });
      return;
    }
    if (cellA.kind === cellB.kind) return;
    const copy = board.map((row) => row.slice());
    copy[r1][c1] = cellB;
    copy[r2][c2] = cellA;
    if (findMatches(copy).length > 0) {
      moves.push({ a: { r: r1, c: c1 }, b: { r: r2, c: c2 } });
    }
  };

  for (let r = 0; r < M3_ROWS; r++) {
    for (let c = 0; c < M3_COLS; c++) {
      if (c + 1 < M3_COLS) trySwap(r, c, r, c + 1);
      if (r + 1 < M3_ROWS) trySwap(r, c, r + 1, c);
    }
  }
  return moves;
}

export function createMatch3Board(): M3Cell[][] {
  for (let attempt = 0; attempt < 25; attempt++) {
    const board: M3Cell[][] = Array.from({ length: M3_ROWS }, () => []);
    for (let r = 0; r < M3_ROWS; r++) {
      for (let c = 0; c < M3_COLS; c++) {
        const forbidden = new Set<number>();
        if (c >= 2 && board[r][c - 1].kind === board[r][c - 2].kind) {
          forbidden.add(board[r][c - 1].kind);
        }
        if (r >= 2 && board[r - 1][c].kind === board[r - 2][c].kind) {
          forbidden.add(board[r - 1][c].kind);
        }
        let kind = Math.floor(Math.random() * M3_KINDS);
        let guard = 0;
        while (forbidden.has(kind) && guard++ < 20) {
          kind = (kind + 1) % M3_KINDS;
        }
        board[r][c] = makeCell(kind);
      }
    }
    if (findValidMoves(board).length > 0) return board;
  }
  return createMatch3Board();
}

export function shuffleMatch3Board(board: M3Cell[][]): M3Cell[][] {
  const flat = board.flat().map((c) => c.kind).filter((k) => k >= 0);
  for (let attempt = 0; attempt < 20; attempt++) {
    const pool = flat.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const next = cloneBoard(board);
    let idx = 0;
    for (let r = 0; r < M3_ROWS; r++) {
      for (let c = 0; c < M3_COLS; c++) {
        if (next[r][c].kind >= 0) {
          next[r][c] = makeCell(pool[idx++] ?? Math.floor(Math.random() * M3_KINDS), next[r][c].special);
        }
      }
    }
    if (findMatches(next).length === 0 && findValidMoves(next).length > 0) {
      return next;
    }
  }
  return createMatch3Board();
}

function posKey(r: number, c: number): string {
  return `${r},${c}`;
}

function expandSpecials(board: (M3Cell | null)[][], initial: Set<string>, direct=false): { all: Set<string>; triggered: number } {
  const all = new Set(initial);
  const queue = Array.from(initial);
  const triggeredSet = new Set<string>();

  while (queue.length > 0) {
    const key = queue.pop()!;
    if (triggeredSet.has(key)) continue;
    const [r, c] = key.split(',').map(Number);
    const cell = board[r]?.[c];
    if (!cell || cell.special === 'none') continue;
    triggeredSet.add(key);

    const add = (nr: number, nc: number) => {
      if (nr < 0 || nr >= M3_ROWS || nc < 0 || nc >= M3_COLS) return;
      const nk = posKey(nr, nc);
      if (!all.has(nk)) {
        all.add(nk);
        queue.push(nk);
      }
    };

    if (cell.special === 'row') {
      for (let cc = 0; cc < M3_COLS; cc++) add(r, cc);
    } else if (cell.special === 'col') {
      for (let rr = 0; rr < M3_ROWS; rr++) add(rr, c);
    } else if (cell.special === 'bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) add(r + dr, c + dc);
      }
    } else if (cell.special === 'rainbow' && !direct) {
      const targetKind = Math.floor(Math.random() * M3_KINDS);
      for (let rr = 0; rr < M3_ROWS; rr++) {
        for (let cc = 0; cc < M3_COLS; cc++) {
          if (board[rr][cc]?.kind === targetKind) add(rr, cc);
        }
      }
    }
  }
  return { all, triggered: triggeredSet.size };
}

function applyGravityAndRefill(board: (M3Cell | null)[][]): M3Cell[][] {
  const next: M3Cell[][] = Array.from({ length: M3_ROWS }, () => new Array<M3Cell>(M3_COLS));
  for (let c = 0; c < M3_COLS; c++) {
    let writeRow = M3_ROWS - 1;
    for (let r = M3_ROWS - 1; r >= 0; r--) {
      if (board[r][c] !== null) {
        next[writeRow][c] = board[r][c]!;
        writeRow--;
      }
    }
    while (writeRow >= 0) {
      next[writeRow][c] = makeCell();
      writeRow--;
    }
  }
  return next;
}

export function resolveMatch3Swap(
  inputBoard: M3Cell[][],
  a: M3Pos,
  b: M3Pos,
): M3SwapResult {
  const dist = Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
  if (dist !== 1 || !inputBoard[a.r]?.[a.c] || !inputBoard[b.r]?.[b.c]) {
    return { valid: false, board: inputBoard, steps: [], totalPoints: 0, maxCombo: 0, specialsTriggered: 0 };
  }

  let board: (M3Cell | null)[][] = cloneBoard(inputBoard);
  const cellA = board[a.r][a.c]!;
  const cellB = board[b.r][b.c]!;
  board[a.r][a.c] = cellB;
  board[b.r][b.c] = cellA;

  const steps: M3CascadeStep[] = [];
  let totalPoints = 0;
  let combo = 0;
  let specialsTriggered = 0;

  // Special combo: rainbow swap OR double-special swap
  const directClear = new Set<string>();
  if (cellA.special === 'rainbow' && cellB.special === 'rainbow') {
    for (let r = 0; r < M3_ROWS; r++) for (let c = 0; c < M3_COLS; c++) directClear.add(posKey(r, c));
  } else if (cellA.special === 'rainbow' || cellB.special === 'rainbow') {
    const targetKind = cellA.special === 'rainbow' ? cellB.kind : cellA.kind;
    directClear.add(posKey(a.r, a.c));
    directClear.add(posKey(b.r, b.c));
    for (let r = 0; r < M3_ROWS; r++) {
      for (let c = 0; c < M3_COLS; c++) {
        if (board[r][c]?.kind === targetKind) directClear.add(posKey(r, c));
      }
    }
  } else if (cellA.special !== 'none' && cellB.special !== 'none') {
    // Cross blast + 3x3
    for (let cc = 0; cc < M3_COLS; cc++) directClear.add(posKey(b.r, cc));
    for (let rr = 0; rr < M3_ROWS; rr++) directClear.add(posKey(rr, b.c));
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const nr = b.r + dr;
      const nc = b.c + dc;
      if (nr >= 0 && nr < M3_ROWS && nc >= 0 && nc < M3_COLS) directClear.add(posKey(nr, nc));
    }
  }

  let firstSwap = true;
  while (true) {
    let initialClear = new Set<string>();
    const spawnedSpecials: Array<{ pos: M3Pos; special: M3Special; kind: number }> = [];

    if (firstSwap && directClear.size > 0) {
      initialClear = directClear;
    } else {
      const groups = findMatches(board);
      if (groups.length === 0) break;
      for (const g of groups) {
        for (const p of g.cells) initialClear.add(posKey(p.r, p.c));
        // Determine special gem reward
        let reward: M3Special = 'none';
        if (g.cells.length >= 5 && g.orientation !== 'l') reward = 'rainbow';
        else if (g.orientation === 'l') reward = 'bomb';
        else if (g.cells.length === 4) reward = g.orientation === 'h' ? 'row' : 'col';
        if (reward !== 'none') {
          const anchor =
            firstSwap && g.cells.some((p) => p.r === b.r && p.c === b.c)
              ? b
              : firstSwap && g.cells.some((p) => p.r === a.r && p.c === a.c)
                ? a
                : g.cells[Math.floor(g.cells.length / 2)];
          spawnedSpecials.push({ pos: anchor, special: reward, kind: g.kind });
        }
      }
    }

    const before = cloneBoard(board as M3Cell[][]);
    const expanded = expandSpecials(board, initialClear, firstSwap && directClear.size>0);
    firstSwap = false;
    combo++;
    specialsTriggered += expanded.triggered;

    const clearedList: M3Pos[] = [];
    for (const key of expanded.all) {
      const [r, c] = key.split(',').map(Number);
      clearedList.push({ r, c });
      board[r][c] = null;
    }
    for (const sp of spawnedSpecials) {
      board[sp.pos.r][sp.pos.c] = makeCell(sp.kind, sp.special);
    }

    const mult = 1 + (combo - 1) * 0.5;
    const pts = Math.round(clearedList.length * 30 * mult);
    totalPoints += pts;
    board = applyGravityAndRefill(board);
    steps.push({ before, after:cloneBoard(board as M3Cell[][]), cleared:clearedList, spawnedSpecials, points:pts, comboIndex:combo });
    if (combo >= 12) break;
  }

  if (combo === 0) {
    return { valid: false, board: inputBoard, steps: [], totalPoints: 0, maxCombo: 0, specialsTriggered: 0 };
  }

  let finalBoard = board as M3Cell[][];
  if (findMatches(finalBoard).length || findValidMoves(finalBoard).length === 0) {
    finalBoard = shuffleMatch3Board(finalBoard);
  }

  return {
    valid: true,
    board: finalBoard,
    steps,
    totalPoints,
    maxCombo: combo,
    specialsTriggered,
  };
}

export function cheatSpawnRainbowPair(board: M3Cell[][]): M3Cell[][] {
  const next = cloneBoard(board);
  next[3][3] = makeCell(-1, 'rainbow');
  next[3][4] = makeCell(-1, 'rainbow');
  return next;
}
