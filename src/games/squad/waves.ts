import { clamp } from '../arcade/core';
import type { Bot } from './types';

export interface WavePlan {
  baseHP: number;
  speed: number;
}

export interface SpawnHost {
  enemies: Bot[];
  lastId: number;
  wavePlan: WavePlan;
  cleared: number;
  pack: number;
  chapter: number;
  level: number;
  district: number;
  type: number;
  direction: number;
  planned: number;
  countThisWave: number;
  batch: number;
  random: () => number;
  range: (a: number, b: number) => number;
}

export function spawnBot(host: SpawnHost, type: number, x: number, z: number) {
  // Veterans stand out in the crowd. Old patrols keep their lower armour,
  // so returning enemies can be swept away after a large multiplier.
  const veteran = type === 8 || (type === 2 && host.cleared > 3 && host.pack % 3 === 0);
  const wave = host.wavePlan;
  const patrol = type === 0 && host.cleared > 3 ? 0.46 : 1;
  const health = wave.baseHP * patrol * (veteran ? 1.24 : 1) * [1, 0.74, 2.35, 1.16, 1, 1, 1, 1.3, 3.4][type];
  const speed = wave.speed * [1, 1.21, 0.85, 1.28, 1, 1, 1, 1.19, 0.74][type];
  host.enemies.push({
    veteran,
    id: ++host.lastId,
    type,
    x,
    home: x,
    z,
    speed,
    health,
    max: health,
    radius: type === 8 ? 0.83 : type === 2 ? 0.57 : 0.49,
    age: 0,
    glow: 0,
    chill: 0,
    boss: false,
  });
}

export function spawnWaveRow(host: SpawnHost, z: number) {
  const n = Math.min(host.planned - host.countThisWave, host.batch);
  if (n <= 0) return;
  const parity = host.pack % 2;
  const base = (host.type === 1 ? host.direction * Math.cos(host.pack * 0.85) : 0) * 1.5;
  const span = host.type === 1 ? 5.8 : Math.min(8.3, n * 1.18);
  for (let i = 0; i < n; i++) {
    const x = clamp(
      base + span * ((i + 0.5) / n - 0.5) + 0.23 * (parity - 0.5) + host.range(-0.085, 0.085),
      -4.35,
      4.35,
    );
    let species = 0;
    if (host.cleared > 0 && host.random() < 0.27 + host.district * 0.105) species = host.type || 1;
    if (host.cleared > 2 && host.random() < 0.16) species = 2;
    if (host.cleared > 4 && host.random() < 0.17) species = 3;
    if (host.chapter >= 1 && (i === 0 || i === n - 1) && host.pack % 3 === 1) species = 7;
    if (
      (host.chapter >= 2 || (host.level === 4 && host.cleared >= 4)) &&
      i === Math.floor(n / 2) &&
      host.pack % 2 === 0
    )
      species = 8;
    spawnBot(
      host,
      species,
      x,
      z + host.range(-0.38, 0.38) + (host.type === 3 ? Math.abs(i - (n - 1) * 0.5) * 0.81 : 0),
    );
  }
  host.countThisWave += n;
  host.pack++;
}
