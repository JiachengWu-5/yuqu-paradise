import type { Hud } from '../arcade/core';
import type { Callout } from './birds';
import type { Mods } from './gear';
import type { ToolSlot } from './mounts';
import type { Departure } from './station';

export type Breakthrough = {
  factor: number;
  label: string;
  oldPower: number;
  targetPower: number;
  before: number;
  after: number;
  age: number;
  side: number;
  color: string;
};
export interface Bot {
  close?: boolean;
  raid?: number;
  veteran?: boolean;
  id: number;
  type: number;
  x: number;
  z: number;
  home: number;
  speed: number;
  health: number;
  max: number;
  radius: number;
  age: number;
  glow: number;
  chill: number;
  boss: boolean;
}
export interface Tracer {
  x: number;
  z: number;
  vx: number;
  vz: number;
  dmg: number;
  last: number;
  seen?: number[];
  pierce: number;
  critical: boolean;
  limit: number;
  feather?: boolean;
}
export interface Arc {
  x: number;
  z: number;
  tx: number;
  tz: number;
  time: number;
  frost: boolean;
}
export interface Pulse {
  x: number;
  z: number;
  radius: number;
  age: number;
  color: string;
}
export type Strike = { x: number; radius: number };
export interface Hazard {
  zones: Strike[];
  left: number;
  period: number;
  fired: boolean;
}
// Leave a reachable escape route even with a six-wide formation.
export function strikes(district: number, x: number, count: number, limit: number): Strike[] {
  if (district === 1) {
    const mid = x < 0 ? -1 : 1;
    return [
      { x, radius: 0.88 },
      { x: mid * (Math.abs(x) > 1.44 ? -1.26 : 2.43), radius: 0.78 },
    ];
  }
  if (district === 2 && count % 2 === 0) {
    const safe = x > 0 ? -1 : 1;
    return [
      { x: -safe * 2, radius: 3.03 },
      { x: safe * (limit + 1.32), radius: 1.03 },
    ];
  }
  return [{ x, radius: 1.29 + district * 0.14 }];
}
export interface SquadHud extends Hud {
  leader: number;
  freed: number[];
  released: number[];
  callout: Callout | null;
  runningGate: number;
  leaderTimer: number;
  kills: number;
  gate: number;
  district: number;
  power: number;
  armor: number;
  energy: number;
  overdrive: number;
  elapsed: number;
  mods: Mods;
  rerolls: number;
  gun: number;
  attack: number;
  rate: number;
  bossLife: number;
  bossName: string;
  netCast: boolean;
  stored: number;
  second: boolean;
  tip: string;
  tipColor: string;
  campaign: boolean;
  phase: 'draft' | 'route';
  chapter: number;
  route: number;
  guide: number;
  allies: number[];
  fieldPins: number[];
  link: number;
  nextLink: number;
  escort: boolean;
  detour: number;
  team: number[];
  timers: number[];
  ranks: number[];
  reach: number;
  resonance: number;
  volley: number;
  volleyLeft: number;
  multiplier: number;
  reserve: string;
  baseReach: number;
  length: number;
  rescueGoal: number;
  lastFlock: number[];
  aura: string;
  savedOk: boolean;
  bossRecover: number;
  tools: ToolSlot[];
  flashes: number[];
  level: number;
  supplies: number;
  stationSaved: boolean;
  departure?: Departure;
}
