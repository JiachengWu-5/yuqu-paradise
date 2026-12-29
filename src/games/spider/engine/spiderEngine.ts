/**
 * Spider Solitaire (蜘蛛纸牌) pure rule engine.
 * Supports 1-suit (spades), 2-suit (spades+hearts), and 4-suit modes.
 * 104 cards = 10 tableau columns (cols 0..3: 6, cols 4..9: 5) + 5 stock deals of 10 cards.
 */
export type SpiderSuit = 0 | 1 | 2 | 3; // 0: ♠, 1: ♥, 2: ♣, 3: ♦
export type SpiderSuitsMode = 1 | 2 | 4;

export interface SpiderCard {
  readonly id: string;
  readonly suit: SpiderSuit;
  readonly rank: number; // 1 (A) .. 13 (K)
  readonly faceUp: boolean;
}

export interface SpiderHint {
  fromCol: number;
  startIndex: number;
  toCol: number;
}

export interface SpiderSnapshot {
  tableau: SpiderCard[][];
  stock: SpiderCard[][];
  completedRuns: SpiderSuit[];
  score: number;
  moves: number;
}

export interface SpiderState {
  phase: 'playing' | 'won';
  suitsMode: SpiderSuitsMode;
  tableau: SpiderCard[][];
  stock: SpiderCard[][];
  completedRuns: SpiderSuit[];
  score: number;
  moves: number;
  history: SpiderSnapshot[];
  lastBanner: string | null;
  lastCompletedSuit: SpiderSuit | null;
  matchId: number;
}

export const SPIDER_SUIT_SYMBOLS: Record<SpiderSuit, string> = {
  0: '♠',
  1: '♥',
  2: '♣',
  3: '♦',
};

export const SPIDER_RANK_LABELS = [
  '',
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

function shuffle<T>(arr: T[], random:()=>number): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function cloneTableau(tab: SpiderCard[][]): SpiderCard[][] {
  return tab.map((col) => col.map((c) => ({ ...c })));
}

function cloneStock(stock: SpiderCard[][]): SpiderCard[][] {
  return stock.map((row) => row.map((c) => ({ ...c })));
}

function makeDeck(suitsMode: SpiderSuitsMode,random:()=>number): SpiderCard[] {
  const suits: SpiderSuit[] =
    suitsMode === 1
      ? [0, 0, 0, 0, 0, 0, 0, 0]
      : suitsMode === 2
        ? [0, 0, 0, 0, 1, 1, 1, 1]
        : [0, 1, 2, 3, 0, 1, 2, 3];
  const cards: SpiderCard[] = [];
  let seq = 0;
  for (const suit of suits) {
    for (let rank = 1; rank <= 13; rank++) {
      seq++;
      cards.push({ id: `SP-${seq}-${suit}-${rank}`, suit, rank, faceUp: false });
    }
  }
  return shuffle(cards,random);
}

export function createSpiderState(suitsMode: SpiderSuitsMode = 1, matchId = 1,random=Math.random): SpiderState {
  const deck = makeDeck(suitsMode,random);
  const tableau: SpiderCard[][] = Array.from({ length: 10 }, () => []);
  let cursor = 0;
  for (let c = 0; c < 10; c++) {
    const count = c < 4 ? 6 : 5;
    for (let i = 0; i < count; i++) {
      const card = deck[cursor++];
      tableau[c].push({ ...card, faceUp: i === count - 1 });
    }
  }
  const stock: SpiderCard[][] = [];
  for (let d = 0; d < 5; d++) {
    stock.push(deck.slice(cursor, cursor + 10).map((c) => ({ ...c, faceUp: false })));
    cursor += 10;
  }

  return {
    phase: 'playing',
    suitsMode,
    tableau,
    stock,
    completedRuns: [],
    score: 500,
    moves: 0,
    history: [],
    lastBanner: null,
    lastCompletedSuit: null,
    matchId,
  };
}

/** Checks if cards from `startIndex` to top of column form a valid movable same-suit descending run. */
export function canPickRun(col: SpiderCard[], startIndex: number): boolean {
  if (startIndex < 0 || startIndex >= col.length) return false;
  if (!col[startIndex].faceUp) return false;
  for (let i = startIndex; i < col.length - 1; i++) {
    const curr = col[i];
    const next = col[i + 1];
    if (!next.faceUp) return false;
    if (curr.suit !== next.suit || curr.rank !== next.rank + 1) return false;
  }
  return true;
}

/** Checks if a movable run can drop onto target column. */
export function canDropRun(targetCol: SpiderCard[], moving: SpiderCard[]): boolean {
  if (moving.length === 0) return false;
  if (targetCol.length === 0) return true;
  const top = targetCol[targetCol.length - 1];
  return top.faceUp && top.rank === moving[0].rank + 1;
}

function pushSnapshot(state: SpiderState): SpiderSnapshot[] {
  const snap: SpiderSnapshot = {
    tableau: cloneTableau(state.tableau),
    stock: cloneStock(state.stock),
    completedRuns: state.completedRuns.slice(),
    score: state.score,
    moves: state.moves,
  };
  return [...state.history.slice(-40), snap];
}

function autoCollectRuns(
  tableau: SpiderCard[][],
  completedRuns: SpiderSuit[],
  score: number,
): { tableau: SpiderCard[][]; completedRuns: SpiderSuit[]; score: number; collected: SpiderSuit | null } {
  let collected: SpiderSuit | null = null;
  let nextScore = score;
  const runs = completedRuns.slice();

  for (let c = 0; c < 10; c++) {
    const col = tableau[c];
    if (col.length < 13) continue;
    const start = col.length - 13;
    const suit = col[start].suit;
    let valid = true;
    for (let i = 0; i < 13; i++) {
      const card = col[start + i];
      if (!card.faceUp || card.suit !== suit || card.rank !== 13 - i) {
        valid = false;
        break;
      }
    }
    if (valid) {
      col.splice(start, 13);
      if (col.length > 0 && !col[col.length - 1].faceUp) {
        col[col.length - 1] = { ...col[col.length - 1], faceUp: true };
      }
      runs.push(suit);
      nextScore += 100;
      collected = suit;
    }
  }
  return { tableau, completedRuns: runs, score: nextScore, collected };
}

export function moveSpiderRun(
  state: SpiderState,
  fromCol: number,
  startIndex: number,
  toCol: number,
): SpiderState {
  if (state.phase !== 'playing' || fromCol === toCol) return state;
  const src = state.tableau[fromCol];
  const dst = state.tableau[toCol];
  if (!src || !dst) return state;
  if (!canPickRun(src, startIndex)) return state;
  const moving = src.slice(startIndex);
  if (!canDropRun(dst, moving)) return state;

  const history = pushSnapshot(state);
  const nextTab = cloneTableau(state.tableau);
  const taken = nextTab[fromCol].splice(startIndex);
  nextTab[toCol].push(...taken);
  if (nextTab[fromCol].length > 0 && !nextTab[fromCol][nextTab[fromCol].length - 1].faceUp) {
    const last = nextTab[fromCol].length - 1;
    nextTab[fromCol][last] = { ...nextTab[fromCol][last], faceUp: true };
  }

  const res = autoCollectRuns(nextTab, state.completedRuns, Math.max(0, state.score - 1));
  const won = res.completedRuns.length === 8;

  return {
    ...state,
    phase: won ? 'won' : 'playing',
    tableau: res.tableau,
    completedRuns: res.completedRuns,
    score: res.score,
    moves: state.moves + 1,
    history,
    lastCompletedSuit: res.collected,
    lastBanner: won
      ? '🎉 全部8组收齐，通关大捷！'
      : res.collected !== null
        ? `完成一组 ${SPIDER_SUIT_SYMBOLS[res.collected]} K→A！+100分`
        : null,
  };
}

export function dealSpiderStock(state: SpiderState): SpiderState {
  if (state.phase !== 'playing' || state.stock.length === 0) return state;
  const history = pushSnapshot(state);
  const nextTab = cloneTableau(state.tableau);
  const nextStock = cloneStock(state.stock);
  const row = nextStock.pop()!;
  for (let c = 0; c < 10; c++) {
    nextTab[c].push({ ...row[c], faceUp: true });
  }
  const res = autoCollectRuns(nextTab, state.completedRuns, state.score);
  const won = res.completedRuns.length === 8;
  return {
    ...state,
    phase: won ? 'won' : 'playing',
    tableau: res.tableau,
    stock: nextStock,
    completedRuns: res.completedRuns,
    score: res.score,
    moves: state.moves + 1,
    history,
    lastCompletedSuit: res.collected,
    lastBanner: won ? '🎉 全部8组收齐！' : `发牌一轮（剩 ${nextStock.length} 组）`,
  };
}

export function undoSpiderMove(state: SpiderState): SpiderState {
  if (state.history.length === 0) return state;
  const snap = state.history[state.history.length - 1];
  return {
    ...state,
    phase: 'playing',
    tableau: cloneTableau(snap.tableau),
    stock: cloneStock(snap.stock),
    completedRuns: snap.completedRuns.slice(),
    score: snap.score,
    moves: snap.moves,
    history: state.history.slice(0, -1),
    lastCompletedSuit: null,
    lastBanner: '已撤销上一步',
  };
}

/** Finds best helpful move prioritizing same-suit drops and uncovering hidden cards. */
export function findSpiderHint(state: SpiderState): SpiderHint | null {
  let best: (SpiderHint & { weight: number }) | null = null;
  for (let fc = 0; fc < 10; fc++) {
    const col = state.tableau[fc];
    // Find earliest valid face-up run start
    let start = col.length - 1;
    while (start > 0 && canPickRun(col, start - 1)) start--;
    if (col.length === 0 || !canPickRun(col, start)) continue;
    const moving = col.slice(start);
    const exposesHidden = start > 0 && !col[start - 1].faceUp;
    const alreadySameSuitAbove =
      start > 0 && col[start - 1].faceUp && col[start - 1].suit === moving[0].suit && col[start - 1].rank === moving[0].rank + 1;

    for (let tc = 0; tc < 10; tc++) {
      if (tc === fc) continue;
      const dst = state.tableau[tc];
      if (!canDropRun(dst, moving)) continue;
      if (dst.length === 0 && start === 0) continue; // pointless move of full column to empty
      const sameSuitDrop = dst.length > 0 && dst[dst.length - 1].suit === moving[0].suit;
      if (alreadySameSuitAbove && !sameSuitDrop) continue;
      let weight = 10 + moving.length;
      if (sameSuitDrop) weight += 50;
      if (exposesHidden) weight += 30;
      if (dst.length === 0) weight -= 12;
      if (!best || weight > best.weight) {
        best = { fromCol: fc, startIndex: start, toCol: tc, weight };
      }
    }
  }
  return best ? { fromCol: best.fromCol, startIndex: best.startIndex, toCol: best.toCol } : null;
}

/** Trainer cheat: automatically completes one K→A run from available cards! */
export function cheatCompleteSpiderRun(state: SpiderState): SpiderState {
  if (state.phase !== 'playing') return state;
  // Collect all remaining cards across tableau + stock, pick a suit with >=13 cards
  const all: SpiderCard[] = [];
  for (const col of state.tableau) for (const c of col) all.push(c);
  for (const row of state.stock) for (const c of row) all.push(c);
  const bySuit = new Map<SpiderSuit, SpiderCard[]>();
  for (const c of all) {
    const arr = bySuit.get(c.suit) ?? [];
    arr.push(c);
    bySuit.set(c.suit, arr);
  }
  let targetSuit: SpiderSuit | null = null;
  for (const [s, arr] of bySuit.entries()) {
    const ranks = new Set(arr.map((c) => c.rank));
    if (ranks.size === 13) {
      targetSuit = s;
      break;
    }
  }
  if (targetSuit === null) return state;

  const removeIds = new Set<string>();
  const needed = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  for (const c of bySuit.get(targetSuit)!) {
    if (needed.has(c.rank)) {
      needed.delete(c.rank);
      removeIds.add(c.id);
    }
  }

  const nextTab = state.tableau.map((col) => {
    const kept = col.filter((c) => !removeIds.has(c.id)).map((c) => ({ ...c }));
    if (kept.length > 0 && !kept[kept.length - 1].faceUp) {
      kept[kept.length - 1].faceUp = true;
    }
    return kept;
  });
  // Keep stock piles intact by removing from stock only if present and padding? Better: leave remaining stock clean
  const nextStock = state.stock
    .map((row) => row.filter((c) => !removeIds.has(c.id)))
    .filter((row) => row.length > 0);
  // Ensure any stock rows shorter than 10 stay deal-safe by moving back remaining stock cards into tableau top
  const safeStock: SpiderCard[][] = [];
  for (const row of nextStock) {
    if (row.length === 10) {
      safeStock.push(row);
    } else {
      row.forEach((c, idx) => nextTab[idx % 10].push({ ...c, faceUp: true }));
    }
  }

  const runs = [...state.completedRuns, targetSuit];
  const won = runs.length === 8;
  return {
    ...state,
    phase: won ? 'won' : 'playing',
    tableau: nextTab,
    stock: safeStock,
    completedRuns: runs,
    score: state.score + 100,
    lastCompletedSuit: targetSuit,
    lastBanner: won ? '⚡ 全部8组收齐，大获全胜！' : `⚡ 自动收齐一组 ${SPIDER_SUIT_SYMBOLS[targetSuit]} K→A！`,
  };
}
