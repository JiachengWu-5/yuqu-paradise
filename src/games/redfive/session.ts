import { saveJson } from '../../platform/save';
import { act, check, newRound, openDeal, values, type Deal, type Table } from './game';
import { levels, owns, pack } from './rules';
import { speciesNames } from '../birds/species';

// The old personal-level / called-partner deal cannot be replayed with a
// fixed partnership. Leave it intact and keep the new match under its own key.
export const key = 'yuqu.redfive.v2';
export type RecordBook = Deal & {
  legacyMoves?: number;
  oldCutsThrough?: number;
  // Only settled books need this marker. Older unfinished games adopt the
  // current rules when the last trick is confirmed, without altering history.
  settledBy?: 'collected';
  log: number[][];
  draft?: number[];
};
export type Session = { table: Table; book: RecordBook };

export function start(prev?: Table, random = Math.random): Session {
  const table = newRound(prev, random);
  const { crew, levels, round, starter } = table;
  return {
    table,
    book: {
      deck: [...table.stock, ...table.kitty],
      crew,
      levels,
      round,
      starter,
      legacyMoves: 0,
      oldCutsThrough: 0,
      log: [],
    },
  };
}
export function advance({ table, book }: Session, move: number[]): Session {
  const next = act(table, move);
  return {
    table: next,
    book: {
      ...book,
      ...(next.result ? { settledBy: 'collected' as const } : {}),
      oldCutsThrough: book.oldCutsThrough ?? 0,
      legacyMoves: book.legacyMoves ?? 0,
      draft: undefined,
      log: [...book.log, move.slice()],
    },
  };
}
// Rebuild from the original deal and validated physical card selections.
// The first 100 draw actions matter: quitting while deciding whether to
// declare must never silently let the next seat take the contract.
export function restore(book: RecordBook): Session | null {
  try {
    const { deck, crew, levels: lv, round, starter, log } = book;
    if (
      ![deck, crew, lv, log].every(Array.isArray) ||
      (book.settledBy !== undefined && book.settledBy !== 'collected') ||
      deck.length !== 108 ||
      !pack().every((id) => deck.includes(id)) ||
      crew.length !== 4 ||
      new Set(crew).size !== 4 ||
      !crew.every((id) => Number.isInteger(id) && speciesNames[id]) ||
      lv.length !== 2 ||
      !lv.every((n) => levels.includes(n)) ||
      (round === 1 && lv.some((n) => n !== 14)) ||
      !values.includes(starter) ||
      !Number.isSafeInteger(round) ||
      round < 1 ||
      // Failed throws can add retry actions.
      log.length > 4096
    )
      return null;
    let table = openDeal(book);
    // Replay 3.2 actions under their original throw, cut and scoring rules.
    const legacy = book.legacyMoves ?? (log.length > 100 ? log.length : 0);
    if (!Number.isInteger(legacy) || legacy < 0 || legacy > log.length) return null;
    if (legacy) book = { ...book, legacyMoves: legacy };
    // Finished tricks in older saves must keep their winner and next leader.
    const oldCuts = book.oldCutsThrough ?? (log.length > 100 ? log.length : 0);
    if (!Number.isInteger(oldCuts) || oldCuts < 0 || oldCuts > log.length) return null;
    if (oldCuts) book = { ...book, oldCutsThrough: oldCuts };
    for (const [index, move] of log.entries()) {
      if (!Array.isArray(move) || move.length > 25) return null;
      table = act(table, move, index < legacy, index < oldCuts, book.settledBy ?? 'previous');
    }
    if (book.settledBy && !table.result) return null;
    // Drafts are visual selections, not committed moves. A bad draft
    // must not invalidate a valid saved deal.
    const draft = book.draft;
    if (draft !== undefined) {
      const cap =
        table.phase === 'bury'
          ? 8
          : table.phase === 'play'
            ? (table.trick[0]?.cards.length ?? 25)
            : table.phase === 'bid'
              ? 2
              : 0;
      if (
        table.turn !== 0 ||
        !Array.isArray(draft) ||
        draft.length > cap ||
        !owns(table.hands[0], draft) ||
        (table.phase === 'bid' && check(table, draft))
      )
        book = { ...book, draft: undefined };
    }
    return { book, table };
  } catch {
    return null;
  }
}
export function read(): Session {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return restore(JSON.parse(raw)) ?? start();
  } catch {
    /* Storage may be blocked. */
  }
  return start();
}
export function save(book: RecordBook) {
  return saveJson(key, book);
}
