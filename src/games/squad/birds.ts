import { birds, collections, findHabitat, speciesNames } from '../birds/species';
export type BirdSkill = (typeof birds)[number]['key'];

export type Cage = { id: number; x: number; z: number; progress: number };
export type FreeFlight = { id: number; x: number; z: number; age: number };
export type Callout = {
  id: number;
  skill: BirdSkill;
  label: string;
  detail: string;
  life: number;
  target: number;
  z: number;
};

function shuffle(list: number[], random: () => number) {
  for (let i = list.length - 1; i > 0; i--) {
    const pos = Math.floor(random() * (i + 1));
    [list[i], list[pos]] = [list[pos], list[i]];
  }
  return list;
}
// The two other starters always get a rescue scene before the first draft.
// One of each of the twelve skill partners can be freed at the gates.
export function route(leader: number, random: () => number) {
  const ids = birds.map((_, id) => id);
  if (leader >= 3) {
    const h = findHabitat(leader);
    return shuffle(ids, random).sort((a,b)=> Number(a===leader)-Number(b===leader) ||
      Number(findHabitat(b)===h)-Number(findHabitat(a)===h));
  }
  const partners = ids.slice(0, 3).filter((id) => id !== leader);
  return [...shuffle(partners, random), ...shuffle(ids.slice(3).concat(leader), random)];
}

// A convoy brings a different group of wild birds home. Its species are
// disjoint from the twelve that have an active skill, and from other trucks.
// Shuffle first so ties in the least-rescued group do not favour low IDs.
export const convoyPools = collections.map((page) => page.ids.filter((id) => id >= birds.length));
export const flockSize = 3;
export const flockBonus = 600;
export const rescueTotal = birds.length + convoyPools.length * flockSize;
export function convoyFlock(district: number, log: readonly number[], random: () => number) {
  return shuffle(convoyPools[district].slice(), random)
    .sort((a, b) => (log[a] ?? 0) - (log[b] ?? 0))
    .slice(0, flockSize);
}

export function resolveCall(id: number, previous: number | null) {
  const effective = birds[id].key === 'echo' ? previous : id;
  return {
    effective,
    skill: effective == null ? ('echo' as const) : birds[effective].key,
    label: id === 2 ? (effective == null ? '双重声波' : '模仿' + birds[effective].name) : birds[id].skill,
  };
}

const storageKey = 'qingyi.birds.v1';
export function readGuide(): number[] {
  let saved: unknown;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  } catch {
    /* private storage */
  }
  return speciesNames.map((_, id) =>
    Array.isArray(saved) && Number.isSafeInteger(saved[id]) && saved[id] > 0 ? saved[id] : 0,
  );
}
export function recordBird(id: number) {
  const log = readGuide();
  if (!Number.isInteger(id) || !speciesNames[id]) return;
  log[id]++;
  try {
    localStorage.setItem(storageKey, JSON.stringify(log));
  } catch {
    /* offline storage full */
  }
}
