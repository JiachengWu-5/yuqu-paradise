import { isPlainObject, loadJson, saveJson } from '../../platform/save';
import { speciesNames } from './species';

// These are starting preferences, never a mid-run save. A resumed expedition keeps its own team.
export const lineupKey = 'yuqu.lineups.1';
export type Duo = [number, number];
export type SquadPicks = { leader: number; guide: number; slots: (number | null)[] };
export type Lineups = { blaster: Duo; flap: number; survivor: number; squad: SquadPicks };
const bird = (value: unknown): value is number =>
  Number.isInteger(value) && Number(value) >= 0 && Number(value) < speciesNames.length;

export function validLineups(v: unknown): v is Lineups {
  if (!isPlainObject(v) || !isPlainObject(v.squad)) return false;
  const { leader, guide, slots } = v.squad;
  const filled = Array.isArray(slots) ? slots.filter((n) => n !== null) : [];
  return (
    bird(v.flap) &&
    bird(v.survivor) &&
    Array.isArray(v.blaster) &&
    v.blaster.length === 2 &&
    v.blaster.every(bird) &&
    v.blaster[0] !== v.blaster[1] &&
    bird(guide) &&
    bird(leader) &&
    guide !== leader &&
    Array.isArray(slots) &&
    slots.length === 4 &&
    filled.includes(leader) &&
    filled.every(bird) &&
    new Set(filled).size === filled.length
  );
}
export const readLineups = () =>
  loadJson<Lineups>(
    lineupKey,
    {
      blaster: [2, 0],
      flap: 0,
      survivor: 3,
      squad: { leader: 0, guide: 16, slots: [0, null, null, null] },
    },
    validLineups,
  );
export function rememberLineup<K extends keyof Lineups>(game: K, value: Lineups[K]) {
  const next = { ...readLineups(), [game]: value };
  return validLineups(next) && saveJson(lineupKey, next);
}
export function selectPilot(pair: Duo, slot: 0 | 1, id: number): Duo {
  if (!bird(id)) return pair;
  if (pair[1 - slot] === id) return [pair[1], pair[0]];
  return slot === 0 ? [id, pair[1]] : [pair[0], id];
}
export function setShortcut(current: SquadPicks, slot: number, id: number): SquadPicks {
  if (!bird(id) || !Number.isInteger(slot) || slot < 0 || slot >= current.slots.length) return current;
  const slots = current.slots.slice();
  const existing = slots.indexOf(id);
  if (existing >= 0) slots[existing] = slots[slot];
  slots[slot] = id;
  // Keep both manually chosen birds when the player promotes the guide.
  const guide = id !== current.guide ? current.guide : current.leader;
  return { leader: id, guide, slots };
}
