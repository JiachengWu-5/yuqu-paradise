import { isPlainObject, parseJson, readRaw, removeKey, saveJson } from '../../platform/save';
import { Survival, sweepWarning } from './game';
import { birdArts } from '../birds/skills';
import {
  ALT_LEVEL,
  COUNT,
  PASSIVE,
  PRIMARY_LEVEL,
  WILD_HEAL,
  arsenal,
  availableChoices,
  canTrack,
  healChoice,
  openings,
  weaponSlots,
} from './loadout';
import { FIELD_LIMIT, fieldKinds } from './field';
import { MAX_DROPS, supplies } from './rescue';
import { survivorKey } from './key';

// Exclude DOM input, effects, callbacks and derived objects. Preserve the exact
// random stream so logging out on a level-up screen never rerolls the choices.
const fields = [
  'hp',
  'shield',
  'immune',
  'slow',
  'score',
  'kills',
  'xp',
  'level',
  'time',
  'x',
  'y',
  'streak',
  'peak',
  'expiry',
  'freeze',
  'haste',
  'boost',
  'extra',
  'aim',
  'px',
  'py',
  'spawnIn',
  'captainIn',
  'healIn',
  'orbAngle',
  'swift',
  'seedId',
  'eliteIn',
  'netIn',
  'cageIn',
  'nextEcho',
  'rerolls',
  'randomState',
  'focus',
  'dropAt',
  'double',
  'lootCount',
  'pressure',
  'reviewAt',
  'priorKills',
  'priorSpawns',
  'flankAt',
  'nextSweep',
] as const;
function source(g: Survival) {
  const state = Object.fromEntries(fields.map((k) => [k, g[k]])) as Record<(typeof fields)[number], number>;
  return {
    version: 2,
    opened: g.opened,
    moving: g.moving,
    mastery: g.mastery,
    repeats: g.repeats,
    damage: g.damage,
    fields: g.fields,
    drops: g.drops,
    sweep: g.sweep,
    leader: g.leader,
    difficulty: g.difficulty,
    duration: g.duration,
    state,
    stage: g.stage,
    levels: g.levels,
    cd: g.cd,
    options: g.options.map((t) => t.id),
    rescued: g.rescued,
    enemies: g.enemies,
    bolts: g.bolts,
    traps: g.traps,
    pickups: g.pickups,
    cage: g.cage,
    bossMade: g.bossMade,
    bossDead: g.bossDead,
  };
}
type Snapshot = ReturnType<typeof source>;
const finite = (v: unknown, min = -1e6, max = 1e6): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const int = (v: unknown, lo: number, hi: number) => finite(v, lo, hi) && Number.isInteger(v);
const species = (id: unknown) => int(id, 0, 71);
const numbers = (v: unknown, fields: string[]) => isPlainObject(v) && fields.every((k) => finite(v[k]));
const point = ['x', 'y'];
// v1 grouped six weapon IDs, six passive IDs, then a supply at ID 12.
// Preserve pending selections in order without spending any random numbers.
function normalize(value: unknown): unknown {
  if (!isPlainObject(value) || value.version !== 1) return value;
  const v = value as Snapshot;
  if (
    !isPlainObject(v.state) ||
    !species(v.leader) ||
    !Array.isArray(v.levels) ||
    v.levels.length !== 12 ||
    !v.levels.every((lv, i) => int(lv, 0, i < 6 ? 5 : 2)) ||
    v.levels.slice(0, 6).filter(Boolean).length > 4 ||
    !Array.isArray(v.cd) ||
    v.cd.length !== 6 ||
    !Array.isArray(v.options) ||
    v.options.length > 3 ||
    !v.options.every((id) => int(id, 0, 12)) ||
    !Array.isArray(v.bolts) ||
    v.bolts.length > 160 ||
    !v.bolts.every((b) => isPlainObject(b) && [0, 2, 4, 6].includes(b.type)) ||
    !finite(v.state.time, 0, 390) ||
    !int(v.state.rerolls, 0, 3)
  )
    return null;
  const blank = () => Array<number>(COUNT).fill(0);
  const levels = [...blank(), ...blank()];
  const cd = blank();
  for (let i = 0; i < 6; i++) {
    levels[i] = v.levels[i];
    levels[PASSIVE + i] = v.levels[6 + i];
    cd[i] = v.cd[i];
  }
  const options = v.options.map((id) => (id === 12 ? WILD_HEAL : id >= 6 ? PASSIVE + id - 6 : id));
  const oldPool = availableChoices(levels, v.state.hp).filter((p) =>
    p.kind === 'heal' ? v.state.hp < 60 : p.id < 6 || (p.id >= PASSIVE && p.id < PASSIVE + 6),
  );
  if (!oldPool.length) oldPool.push(healChoice());
  if (v.stage === 'choice') {
    if (
      options.length !== Math.min(3, oldPool.length) ||
      !options.every((id) => oldPool.some((o) => id === o.id))
    )
      return null;
    for (const p of availableChoices(levels, v.state.hp, [], weaponSlots(v.duration, v.state.time))) {
      if (options.length === 3) break;
      if (!options.includes(p.id)) options.push(p.id);
    }
  }
  return {
    ...v,
    version: 2,
    levels,
    cd,
    options,
    moving: false,
    opened: openings[birdArts[v.leader].base],
    mastery: blank(),
    repeats: blank(),
    damage: blank(),
    fields: [],
    drops: [],
    sweep: null,
    bolts: v.bolts.map((b) => ({ ...b, weapon: b.type === 4 ? 4 : b.type === 2 ? 2 : 0 })),
    state: {
      ...v.state,
      focus: -1,
      dropAt: v.state.time + 7,
      double: 0,
      lootCount: 0,
      pressure: 0,
      reviewAt: v.state.time + 5,
      priorKills: v.state.kills,
      priorSpawns: v.state.seedId,
      flankAt: Math.max(v.duration * 0.64, v.state.time + 5),
      nextSweep: Math.max(v.duration * 0.61, v.state.time + 7),
    },
  };
}
function activePool(v: Snapshot) {
  const pool = availableChoices(v.levels, v.state.hp, v.mastery, weaponSlots(v.duration, v.state.time));
  // Old maxed-out builds had a guaranteed supply even at full health.
  if (
    v.options.includes(WILD_HEAL) &&
    !pool.some((p) => p.id === WILD_HEAL) &&
    v.levels.slice(0, 6).filter((lv) => lv === PRIMARY_LEVEL).length === 4 &&
    v.levels.slice(PASSIVE, PASSIVE + 6).every((lv) => lv === 2)
  )
    pool.push(healChoice());
  return pool;
}
export function validSurvival(value: unknown): boolean {
  return validSnapshot(normalize(value));
}
function validSnapshot(value: unknown): value is Snapshot {
  if (!isPlainObject(value)) return false;
  const v = value as Snapshot;
  if (
    v.version !== 2 ||
    !species(v.leader) ||
    !int(v.difficulty, 0, 2) ||
    ![180, 360].includes(v.duration) ||
    !['playing', 'choice'].includes(v.stage) ||
    !isPlainObject(v.state)
  )
    return false;
  const s = v.state;
  if (
    !fields.every((k) => finite(s[k], -1e6, k === 'randomState' ? 0xffffffff : k === 'score' ? 1e8 : 1e6)) ||
    !int(s.randomState, 0, 0xffffffff) ||
    !int(s.seedId, 5, 100000) ||
    !int(s.rerolls, 0, 5) ||
    !int(s.lootCount, 0, 2000) ||
    !finite(s.double, 0, 9) ||
    !finite(s.pressure, 0, 1) ||
    !int(s.priorKills, 0, s.kills) ||
    !int(s.priorSpawns, s.priorKills, s.seedId) ||
    !finite(s.nextSweep, 0, 410) ||
    (v.sweep !== null &&
      (!numbers(v.sweep, [...point, 'a']) ||
        !finite(v.sweep.life, 0, sweepWarning) ||
        !int(v.sweep.lanes, 1, 3) ||
        !finite(v.sweep.width, 1, 38))) ||
    !finite(s.reviewAt, 0, 410) ||
    !finite(s.dropAt, 0, 420) ||
    !finite(s.flankAt, 0, 430) ||
    !int(s.level, 1, 300) ||
    !int(s.kills, 0, s.seedId) ||
    !int(s.score, 0, 1e8) ||
    !finite(s.xp, 0) ||
    !finite(s.time, 0, v.duration + 30) ||
    !finite(s.hp, 1, 100) ||
    !finite(s.shield, 0, 45) ||
    !int(s.peak, 0, s.kills) ||
    !int(s.streak, 0, s.peak) ||
    Math.hypot(s.px, s.py) > 1.01
  )
    return false;
  const limit = weaponSlots(v.duration, s.time);
  if (
    !Array.isArray(v.levels) ||
    v.levels.length !== COUNT * 2 ||
    !v.levels.every(
      (lv, i) =>
        int(lv, 0, i < COUNT ? ALT_LEVEL : 2) &&
        (lv < PRIMARY_LEVEL || v.levels[PASSIVE + (lv === ALT_LEVEL ? arsenal[i].partner : i)] === 2),
    ) ||
    v.levels.slice(0, COUNT).filter(Boolean).length > limit ||
    !int(v.opened, 0, COUNT - 1) ||
    !v.levels[v.opened] ||
    typeof v.moving !== 'boolean' ||
    (s.focus !== -1 && !canTrack(v.levels, s.focus, limit)) ||
    !Array.isArray(v.mastery) ||
    v.mastery.length !== COUNT ||
    !v.mastery.every((rank, w) => int(rank, 0, v.levels[w] >= PRIMARY_LEVEL ? 3 : 0)) ||
    !Array.isArray(v.damage) ||
    v.damage.length !== COUNT ||
    !v.damage.every((n) => int(n, 0, 1e8)) ||
    !Array.isArray(v.repeats) ||
    v.repeats.length !== COUNT ||
    !v.repeats.every((n, w) => finite(n, 0, v.mastery[w] === 3 ? 0.12 : 0)) ||
    v.levels.reduce((sum, n) => sum + Math.min(n, PRIMARY_LEVEL), 0) +
      v.mastery.reduce((sum, n) => sum + n, 0) >
      s.level - Number(v.stage === 'choice') ||
    !Array.isArray(v.cd) ||
    v.cd.length !== COUNT ||
    !v.cd.every((n) => finite(n, -500, 60))
  )
    return false;
  if (
    !Array.isArray(v.fields) ||
    v.fields.length > FIELD_LIMIT ||
    !v.fields.every(
      (f) =>
        numbers(f, [...point, 'dx', 'dy', 'tick']) &&
        fieldKinds.includes(f.kind) &&
        int(f.form, 1, ALT_LEVEL) &&
        finite(f.radius, 0, 320) &&
        finite(f.power, 0, 5000) &&
        finite(f.life, 0.01, 10) &&
        finite(f.age, 0, f.life) &&
        int(f.count, 0, 64) &&
        species(f.bird) &&
        int(f.target, -1, s.seedId - 1) &&
        int(f.source, 0, COUNT - 1),
    ) ||
    !Array.isArray(v.drops) ||
    v.drops.length > MAX_DROPS ||
    !v.drops.every((t) => numbers(t, point) && int(t.item, 0, supplies.length - 1) && finite(t.left, 0, 14))
  )
    return false;
  if (!Array.isArray(v.options) || new Set(v.options).size !== v.options.length) return false;
  if (v.stage === 'choice') {
    const pool = activePool(v);
    if (
      v.options.length !== Math.min(3, pool.length) ||
      !v.options.every((id) => pool.some((p) => p.id === id))
    )
      return false;
  } else if (v.options.length) return false;
  if (
    !Array.isArray(v.rescued) ||
    v.rescued.length > 71 ||
    !v.rescued.every(species) ||
    new Set([v.leader, ...v.rescued]).size !== v.rescued.length + 1 ||
    (v.cage !== null &&
      (!numbers(v.cage, point) ||
        !species(v.cage.bird) ||
        v.cage.bird === v.leader ||
        v.rescued.includes(v.cage.bird)))
  )
    return false;
  if (
    !Array.isArray(v.enemies) ||
    v.enemies.length > 140 ||
    !v.enemies.every(
      (t) =>
        numbers(t, [...point, 'ice', 'flash', 'orb', 'cd', 'kx', 'ky']) &&
        int(t.id, 0, s.seedId - 1) &&
        int(t.kind, 1, 5) &&
        finite(t.max, 1, 65000) &&
        finite(t.hp, 1, t.max) &&
        finite(t.speed, 1, 320) &&
        finite(t.radius, 1, 80),
    ) ||
    new Set(v.enemies.map((t) => t.id)).size !== v.enemies.length
  )
    return false;
  if (
    typeof v.bossMade !== 'boolean' ||
    typeof v.bossDead !== 'boolean' ||
    v.bossMade !== s.time >= v.duration - 22 ||
    (v.bossDead && (!v.bossMade || s.time >= v.duration)) ||
    v.enemies.filter((t) => t.kind === 4 && t.hp > 0).length !== Number(v.bossMade && !v.bossDead)
  )
    return false;
  return (
    Array.isArray(v.bolts) &&
    v.bolts.length <= 160 &&
    v.bolts.every(
      (t) =>
        numbers(t, [...point, 'x0', 'y0', 'dx', 'dy']) &&
        [0, 2, 4, 6, 7, 8, 9, 10, 11, 12, 13].includes(t.type) &&
        int(t.weapon, 0, COUNT - 1) &&
        finite(t.life, 0, 4) &&
        finite(t.age, 0, t.life) &&
        finite(t.radius, 0, 100) &&
        finite(t.power, 0, 5000) &&
        int(t.limit, 1, 128) &&
        Array.isArray(t.hits) &&
        t.hits.length <= t.limit &&
        t.hits.every((id) => int(id, 0, s.seedId - 1)),
    ) &&
    Array.isArray(v.pickups) &&
    v.pickups.length <= 220 &&
    v.pickups.every(
      (t) => numbers(t, point) && finite(t.xp, 0, 1e5) && int(t.kind, 0, 1) && typeof t.target === 'boolean',
    ) &&
    Array.isArray(v.traps) &&
    v.traps.length <= 24 &&
    v.traps.every((t) => numbers(t, point) && finite(t.radius, 0, 120) && finite(t.life, 0, 20))
  );
}
export function snapshot(g: Survival) {
  return JSON.parse(JSON.stringify(source(g))) as Snapshot;
}
export function restoreSurvival(v: unknown) {
  const normalized = normalize(v);
  if (!validSnapshot(normalized)) return null;
  const data = JSON.parse(JSON.stringify(normalized)) as Snapshot;
  const g = new Survival(data.leader, data.difficulty, data.duration, undefined, undefined, data.opened);
  g.moving = data.moving;
  g.mastery = data.mastery;
  g.damage = data.damage;
  g.repeats = data.repeats;
  g.fields = data.fields;
  g.drops = data.drops;
  g.sweep = data.sweep;
  if (!data.levels[g.opened]) return null;
  for (const k of fields) g[k] = data.state[k];
  g.stage = data.stage;
  g.levels = data.levels;
  g.cd = data.cd;
  const pool = activePool(data);
  g.options = data.options.map((id) => pool.find((t) => t.id === id)!);
  g.enemies = data.enemies;
  g.bolts = data.bolts;
  g.traps = data.traps;
  g.cage = data.cage;
  g.rescued = data.rescued;
  g.pickups = data.pickups;
  g.bossMade = data.bossMade;
  g.bossDead = data.bossDead;
  g.team = g.formTeam();
  g.banner = '';
  g.notice = 0;
  g.shake = 0;
  return g;
}
export const loadSurvival = () => restoreSurvival(parseJson(readRaw(survivorKey)));
export function saveSurvival(g: Survival) {
  if (g.finished) return removeKey(survivorKey);
  const data = source(g);
  return validSurvival(data) && saveJson(survivorKey, data);
}
