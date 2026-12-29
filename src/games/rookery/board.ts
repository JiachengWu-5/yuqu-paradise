import type { Rookery, Token } from './game';

export const COLS = 7,
  ROWS = 3,
  FIELD = COLS * ROWS,
  BENCH = 6,
  MAX_LAYERS = 3;
export const ARENA_ROWS = ROWS + 2;
const FIRST_UPPER = FIELD + BENCH;
export const SLOT_COUNT = FIELD * MAX_LAYERS + BENCH;
export const cells = Array.from({ length: FIELD }, (_, i) => i);
export const bench = Array.from({ length: BENCH }, (_, i) => FIELD + i);
export const isBench = (i: number) => i >= FIELD && i < FIRST_UPPER;
export const onField = (i: number) => Number.isInteger(i) && i >= 0 && i < SLOT_COUNT && !isBench(i);
export const cellOf = (i: number) => (i < FIELD ? i : onField(i) ? (i - FIRST_UPPER) % FIELD : -1);
export const layerAt = (cell: number, n: number) => (n === 0 ? cell : FIRST_UPPER + (n - 1) * FIELD + cell);
const layers = cells.map((c) => Array.from({ length: MAX_LAYERS }, (_, i) => layerAt(c, i)));
export const fieldSlots = layers.flat();
export const deployedIds = (s: Rookery) => fieldSlots.filter((i) => s.slots[i]);
export const pileAt = (s: Rookery, cell: number) => layers[cell].filter((i) => s.slots[i]);
export const rowNames = ['前排', '中排', '后排'];
export function locationOf(i: number) {
  if (isBench(i)) return '候补' + (i - FIELD + 1);
  const c = cellOf(i);
  return rowNames[Math.floor(c / COLS)] + ((c % COLS) + 1);
}

// Keep identities through group moves, compaction and chain merges. The whole
// model stays plain JSON and the original bench always has exactly six places.
export const designations = ['core', 'flight', 'stackCore'] as const;
export type Role = (typeof designations)[number];
export const trackRoles = (s: Rookery) => designations.map((k) => s.slots[s[k] ?? -1]);
export function packSlots(s: Rookery, refs: (Token | null | undefined)[]) {
  for (const list of layers) {
    const group = list.map((i) => s.slots[i]).filter(Boolean);
    list.forEach((i, k) => {
      s.slots[i] = group[k] ?? null;
    });
  }
  designations.forEach((role, k) => {
    const t = refs[k],
      i = t ? s.slots.indexOf(t) : -1;
    s[role] = onField(i) ? i : -1;
  });
}
export function contiguous(slots: (Token | null)[]) {
  return layers.every((list) => list.every((i, n) => !slots[i] || n === 0 || !!slots[list[n - 1]]));
}
export const shapes = ['vee', 'line', 'file'] as const;
export type Shape = (typeof shapes)[number];
export const formationNames = { vee: '人字阵', line: '一字阵', file: '护航阵', none: '未组阵' } as const;
export const formationInfo = {
  vee: ['攻 +10% · 双翼追击', '攻 +18% · 四翼追击'],
  line: ['攻速 +12% · 全阵加速', '攻速 +20% · 全阵加速'],
  file: ['护盾 18% · 周期护盾', '护盾 32% · 周期护盾'],
} as const;
export const shapeHint = {
  vee: '领飞在前，两侧斜后方各一只。沿斜线再加一对可强化。',
  line: '以领飞为中点，同排左右紧邻各一只。连成五格可强化。',
  file: '领飞在前，同列后方紧跟一只。前中后排齐全可强化。',
};
export const shapeOrders = {
  vee: [3, 9, 11, 15, 19, 10, 17, 2, 4],
  line: [10, 9, 11, 8, 12, 3, 17, 2, 4],
  file: [3, 10, 17, 1, 5, 7, 13, 15, 19],
};
export function steps(c: number, kind: Shape) {
  const x = c % COLS,
    y = Math.floor(c / COLS);
  const at = (dx: number, dy: number) =>
    x + dx < 0 || x + dx >= COLS || y + dy >= ROWS ? -1 : c + dx + dy * COLS;
  if (kind === 'file') return [[at(0, 1)], [at(0, 2)]];
  const dy = kind === 'vee' ? 1 : 0;
  return [
    [at(-1, dy), at(1, dy)],
    [at(-2, 2 * dy), at(2, 2 * dy)],
  ];
}
type Pattern = { kind: Shape | 'none'; cells: number[]; leader: number; tier: number };
export function readFormation(s: Rookery) {
  const ids = deployedIds(s);
  const preferred = s.flight ?? -1;
  const anchor =
    onField(preferred) && s.slots[preferred]
      ? preferred
      : ids.includes(s.core ?? -1)
        ? s.core!
        : (ids[0] ?? -1);
  const heads =
    anchor < 0
      ? []
      : preferred >= 0
        ? [anchor]
        : [anchor, ...cells.filter((i) => s.slots[i] && i !== anchor)];
  let pattern: Pattern = { leader: anchor, cells: [], tier: 0, kind: 'none' },
    best = 0;
  for (const leader of heads) {
    const cell = cellOf(leader);
    for (const kind of shapes) {
      const chain = [cell];
      let tier = 0;
      for (const wing of steps(cell, kind)) {
        if (!wing.every((c) => c >= 0 && s.slots[c])) break;
        tier++;
        chain.push(...wing);
      }
      if (!tier) continue;
      // Prefer the largest connected shape, with the V ahead in ties.
      const weight = chain.length * 10 + (kind === 'vee' ? 2 : kind === 'line' ? 1 : 0);
      if (weight > best) {
        pattern = { kind, leader, cells: chain, tier };
        best = weight;
      }
    }
  }
  const members = ids.filter((i) => pattern.cells.includes(cellOf(i)));
  const piles = cells.filter((c) => s.slots[layerAt(c, 1)]).map((c) => pileAt(s, c));
  const pinned = s.stackCore ?? -1;
  const chosen = onField(pinned) && s.slots[pinned] ? pinned : -1;
  const largest = piles.reduce((top, items) => (items.length > top.length ? items : top), [] as number[]);
  const stackLead = chosen >= 0 ? chosen : largest.includes(s.core ?? -1) ? s.core! : (largest[0] ?? -1);
  const group = piles.find((p) => p.includes(stackLead)) ?? [];
  return { ...pattern, members, stackLead, group, piles };
}
export type Layout = ReturnType<typeof readFormation>;
export const formationText = (p: Layout) =>
  p.kind === 'none' ? '前后或两翼相连成阵' : formationInfo[p.kind][p.tier - 1];
export const stackText = (n: number) =>
  n > 1 ? (n === 3 ? '攻击 +16% · 三羽齐射' : '攻击 +8% · 双羽齐射') : '同格叠放 2–3 只';
export function setRole(s: Rookery, role: Exclude<Role, 'core'>, at: number) {
  if (s.offers.length || (at !== -1 && (!onField(at) || !s.slots[at]))) return false;
  s[role] = at;
  return true;
}

export function canStack(s: Rookery, from: number, to: number) {
  if (!onField(from) || !onField(to) || !s.slots[from] || !s.slots[to] || s.offers.length) return false;
  const cell = cellOf(to);
  return cell !== cellOf(from) && pileAt(s, cell).length < MAX_LAYERS;
}
export function stackBird(s: Rookery, from: number, to: number) {
  if (!canStack(s, from, to)) return -1;
  const refs = trackRoles(s);
  const piece = s.slots[from]!;
  const cell = cellOf(to);
  s.slots[layerAt(cell, pileAt(s, cell).length)] = piece;
  s.slots[from] = null;
  packSlots(s, refs);
  return s.slots.indexOf(piece);
}
export function splitBird(s: Rookery, from: number) {
  if (!onField(from) || !s.slots[from] || s.offers.length) return -1;
  const cell = cellOf(from);
  if (pileAt(s, cell).length < 2) return -1;
  const distance = (c: number) =>
    Math.abs((c % COLS) - (cell % COLS)) + Math.abs(Math.floor(c / COLS) - Math.floor(cell / COLS));
  const to = cells.filter((i) => !s.slots[i]).sort((a, b) => distance(a) - distance(b))[0];
  if (to === undefined) return -1;
  const refs = trackRoles(s);
  s.slots[to] = s.slots[from];
  s.slots[from] = null;
  packSlots(s, refs);
  return to;
}
export function movePile(s: Rookery, a: number, b: number) {
  if (!onField(a) || !onField(b) || !s.slots[a] || s.offers.length || cellOf(a) === cellOf(b)) return false;
  const refs = trackRoles(s);
  layers[cellOf(a)].forEach((from, k) => {
    const to = layers[cellOf(b)][k];
    [s.slots[to], s.slots[from]] = [s.slots[from], s.slots[to]];
  });
  packSlots(s, refs);
  return true;
}
// Reposition whole groups. A second bird in the same cell cannot fake a wing.
export function arrange(s: Rookery, kind: Shape, leader = readFormation(s).leader) {
  if (!onField(leader) || !s.slots[leader] || s.offers.length) return false;
  const heads = [cellOf(leader), ...cells.filter((c) => s.slots[c] && c !== cellOf(leader))];
  if (heads.length < (kind === 'file' ? 2 : 3)) return false;
  s.flight = leader;
  const refs = trackRoles(s);
  const groups = heads.map((c) => pileAt(s, c).map((i) => s.slots[i]));
  for (const i of fieldSlots) s.slots[i] = null;
  groups.forEach((group, n) =>
    group.forEach((t, k) => {
      s.slots[layerAt(shapeOrders[kind][n], k)] = t;
    }),
  );
  packSlots(s, refs);
  return true;
}
export function copyTeam(s: Rookery): Rookery {
  return { ...s, slots: s.slots.map((t) => (t ? { ...t } : null)) };
}
