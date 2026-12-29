import { isPlainObject, parseJson, readRaw, removeKey, saveJson } from '../../platform/save';
import { Survival } from './game';
import { birdArts } from '../birds/skills';
import { availableChoices, openings } from './loadout';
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
] as const;
function source(g: Survival) {
  const state = Object.fromEntries(fields.map((k) => [k, g[k]])) as Record<(typeof fields)[number], number>;
  return {
    version: 1,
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
export function validSurvival(value: unknown): value is Snapshot {
  if (!isPlainObject(value)) return false;
  const v = value as Snapshot;
  if (
    v.version !== 1 ||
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
    !int(s.rerolls, 0, 3) ||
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
  if (
    !Array.isArray(v.levels) ||
    v.levels.length !== 12 ||
    !v.levels.every((n, i) => int(n, 0, i < 6 ? 5 : 2) && (n !== 5 || v.levels[i + 6] === 2)) ||
    v.levels.slice(0, 6).filter(Boolean).length > 4 ||
    !v.levels[openings[birdArts[v.leader].base]] ||
    v.levels.reduce((n, v) => n + v, 0) > s.level - Number(v.stage === 'choice') ||
    !Array.isArray(v.cd) ||
    v.cd.length !== 6 ||
    !v.cd.every((n) => finite(n, -500, 60))
  )
    return false;
  if (!Array.isArray(v.options) || new Set(v.options).size !== v.options.length) return false;
  if (v.stage === 'choice') {
    const pool = availableChoices(v.levels, s.hp);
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
        finite(t.max, 1, 50000) &&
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
        [0, 2, 4, 6].includes(t.type) &&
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
  if (!validSurvival(v)) return null;
  const data = JSON.parse(JSON.stringify(v)) as Snapshot;
  const g = new Survival(data.leader, data.difficulty, data.duration);
  if (!data.levels[g.opened]) return null;
  for (const k of fields) g[k] = data.state[k];
  g.stage = data.stage;
  g.levels = data.levels;
  g.cd = data.cd;
  const pool = availableChoices(g.levels, g.hp);
  g.options = data.options.map((id) => pool.find((t) => t.id === id)!);
  g.enemies = data.enemies;
  g.bolts = data.bolts;
  g.traps = data.traps;
  g.cage = data.cage;
  g.rescued = data.rescued;
  g.pickups = data.pickups;
  g.bossMade = data.bossMade;
  g.bossDead = data.bossDead;
  for (const id of data.rescued) {
    g.team.splice(1, 0, id);
    g.team.length = 9;
  }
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
