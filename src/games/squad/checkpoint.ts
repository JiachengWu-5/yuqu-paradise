import { toolChoices, validTools, type ToolSlot } from './mounts';
import { validDeparture, challenges, type Departure, type StationPort } from './station';
import { type Mods, type Perk, perks, type Stats, teamLimit, weapons } from './gear';
import { chapters, flightLength, rankCap } from './migration';
import { birds, speciesNames } from '../birds/species';
import { convoyPools } from './birds';

export interface MigrationSave {
  version: 1;
  tools?: ToolSlot[];
  departure?: Departure;
  bestCombo?: number;
  pace?: { pressure: number; previousPower: number };
  volley?: { amount: number; remaining: number };
  checkpoint: 'gate' | 'boss' | 'draft' | 'route';
  cleared: number;
  difficulty: number;
  leader: number;
  fieldPins?: number[];
  allies?: number[];
  escort?: boolean;
  detour?: number;
  nextLink?: number;
  gun: number;
  flight: number[];
  ranks: number[];
  freed: number[];
  released: number[];
  order: number[];
  track: number;
  guide: number;
  stats: Stats;
  mods: Mods;
  rerolls: number;
  respawned: boolean;
  score: number;
  kills: number;
  time: number;
  energy: number;
  quickLock: boolean;
  last: number | null;
  picks: string[];
}
export interface FlightStorage {
  station?: StationPort;
  save: MigrationSave | null;
  commit: (s: MigrationSave | null) => boolean;
}
const key = 'yuqu.squad.migration.v1';
const number = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;
const int = (v: number, min: number, max: number) => Number.isInteger(v) && number(v, min, max);
const ids = (arr: number[], min: number, max: number) =>
  Array.isArray(arr) && arr.every((v) => int(v, min, max)) && new Set(arr).size === arr.length;

export function validMigration(s: MigrationSave) {
  if (
    !s ||
    s.version !== 1 ||
    !['gate', 'boss', 'draft', 'route'].includes(s.checkpoint) ||
    !int(
      s.cleared,
      s.checkpoint === 'gate' ? 0 : 1,
      s.checkpoint === 'boss' ? flightLength : flightLength - 1,
    ) ||
    (s.departure !== undefined && !validDeparture(s.departure)) ||
    (s.bestCombo !== undefined && !int(s.bestCombo, 0, 1e6)) ||
    !int(s.difficulty, 0, challenges.length - 1) ||
    !int(s.leader, 0, speciesNames.length-1) ||
    (s.fieldPins !== undefined && (!ids(s.fieldPins,12,71) || s.fieldPins.length>4)) ||
    (s.allies !== undefined && (!ids(s.allies,12,71) || s.allies.length>4)) ||
    (s.escort !== undefined && typeof s.escort !== 'boolean') ||
    (s.detour !== undefined && !number(s.detour,0,6)) ||
    (s.nextLink !== undefined && !number(s.nextLink,0,8)) ||
    !int(s.gun, 0, weapons.length - 1) ||
    !int(s.track, -1, 2) ||
    !int(s.guide, -1, speciesNames.length - 1) ||
    !int(s.rerolls, 0, 18) ||
    !int(s.kills, 0, 1e6) ||
    !int(s.score, 0, 1e9) ||
    !number(s.energy, 0, 100) ||
    !number(s.time, 0, 86400) ||
    typeof s.quickLock !== 'boolean' ||
    typeof s.respawned !== 'boolean' ||
    (s.last !== null && (!int(s.last, 0, 11) || s.last === 2))
  )
    return false;
  if (s.tools !== undefined && !validTools(s.gun, s.tools)) return false;
  if (s.checkpoint === 'boss' && s.cleared % 4 !== 0) return false;
  if ((s.checkpoint === 'draft' || s.checkpoint === 'route') && s.cleared % 2 !== 0) return false;
  if (s.checkpoint === 'route' && s.cleared % 4 !== 0) return false;
  if (
    !ids(s.freed, 0, 11) ||
    !ids(s.released, 12, speciesNames.length - 1) ||
    !ids(s.order, 0, 11) ||
    s.order.length !== birds.length ||
    !ids(s.flight, 0, 71) ||
    s.flight.length > 3 ||
    s.flight[0] !== s.leader ||
    !s.flight.slice(1).every((id) => s.freed.includes(id) || s.released.includes(id) || s.allies?.includes(id)) ||
    !Array.isArray(s.ranks) ||
    !(s.ranks.length === 72 || (s.ranks.length === 12 && s.flight.every(n=>n<12))) ||
    !s.ranks.every((n) => int(n, 1, rankCap))
  )
    return false;
  if (
    !s.stats ||
    !int(s.stats.count, 1, teamLimit) ||
    !int(s.stats.armor, 0, 12) ||
    !number(s.stats.attack, 1, 1e7) ||
    !number(s.stats.multiplier ?? 1, 1, 4 ** 12) ||
    !number(s.stats.rapid, 1, 6) ||
    !number(s.stats.crit, 0, 1) ||
    !number(s.stats.reach ?? 0, 0, 38) ||
    !s.mods ||
    typeof s.mods !== 'object' ||
    Array.isArray(s.mods)
  )
    return false;
  if (s.pace && (!number(s.pace.pressure, -1, 1) || !number(s.pace.previousPower, 0, 1e21))) return false;
  if (s.volley && (![1, 2, 4].includes(s.volley.amount) || !number(s.volley.remaining, 0, 8))) return false;
  if (!Object.entries(s.mods).every(([k, n]) => Object.hasOwn(perks, k) && int(n, 1, perks[k as Perk].max)))
    return false;
  const completed = Math.floor(s.cleared / 4) - Number(s.checkpoint === 'boss');
  for (let d = 0; d < 3; d++) {
    const expected = Math.floor(
      (Math.floor((completed + 2 - d) / 3) * convoyPools[d].length) / chapters.length,
    );
    if (s.released.filter((id) => convoyPools[d].includes(id)).length !== expected) return false;
  }
  if (!Array.isArray(s.picks) || new Set(s.picks).size !== s.picks.length) return false;
  if (s.checkpoint === 'draft') {
    if (
      s.picks.length !== 3 ||
      !s.picks.every(
        (k) =>
          typeof k === 'string' &&
          (Object.hasOwn(perks, k)
            ? (s.mods[k as Perk] ?? 0) < perks[k as Perk].max
            : toolChoices(s.gun, s.tools ?? []).includes(k) ||
              (/^rank-([0-9]|[1-6][0-9]|7[01])$/.test(k) &&
                [s.leader, ...s.freed, ...s.released, ...(s.allies ?? [])].includes(+k.slice(5)) &&
                s.ranks[+k.slice(5)] < rankCap)),
      )
    )
      return false;
  } else if (s.picks.length) return false;
  return true;
}
export function readMigration(): MigrationSave | null {
  try {
    const s = JSON.parse(localStorage.getItem(key) ?? 'null') as MigrationSave;
    return validMigration(s) ? s : null;
  } catch {
    return null;
  }
}
export function writeMigration(s: MigrationSave | null) {
  try {
    if (s === null) localStorage.removeItem(key);
    else {
      if (!validMigration(s)) return false;
      localStorage.setItem(key, JSON.stringify(s));
    }
    return true;
  } catch {
    return false;
  }
}
