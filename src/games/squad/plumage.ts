import { birdArts } from '../birds/skills';
import { weapons } from './gear';

// Control, tempo and echo are the three resonances for each instrument.
// These short responses stack with the bird's own ability, not with themselves.
const echoes = [
  ['霜喙', '穿透 +1', { pierce: 1 }],
  ['急啄', '连射加快 30%', { speed: 0.3 }],
  ['双音', '追加 1 束', { extra: 1 }],
  ['碎霜', '近处增伤 55%', { close: 0.55 }],
  ['展羽', '追加 2 束', { extra: 2 }],
  ['回风', '扇羽穿透 +1', { pierce: 1 }],
  ['寒汀', '射程 +6 米', { reach: 6 }],
  ['赤羽', '贯穿增伤 35%', { damage: 0.35 }],
  ['飞返', '追加 1 路贯穿', { extra: 1 }],
  ['月晕', '涟漪半径 +1.2 米', { splash: 1.2 }],
  ['暖潮', '连发加快 40%', { speed: 0.4 }],
  ['回潮', '命中再跳 1 次', { chain: 1 }],
  ['霜铃', '命中减速 1 秒', { ice: 1 }],
  ['和声', '额外跳跃 2 次', { chain: 2 }],
  ['叠响', '回声增伤 45%', { damage: 0.45 }],
  ['寒风', '风刃穿透 +1', { pierce: 1 }],
  ['长风', '立即满速，受伤保速', { wind: 1 }],
  ['追风', '暴击率 +30%', { crit: 0.3 }],
] as const;
export interface Response {
  name: string;
  note: string;
  damage?: number;
  speed?: number;
  reach?: number;
  ice?: number;
  extra?: number;
  close?: number;
  pierce?: number;
  splash?: number;
  chain?: number;
  wind?: number;
  crit?: number;
}
export const responseDuration = 3;
export function responseFor(gun: number, lead: number): Response {
  const family = [0,1,2,1,1,0,0,0,2,1,2,2][birdArts[lead].base];
  const [name, note, boost] = echoes[gun * 3 + family];
  return { name, note, ...boost };
}
export const motifs = ['大斑啄木鸟', '蓝孔雀', '普通翠鸟', '夜鹭', '八哥', '红耳鹎'] as const;
export function resonance(gun: number, lead: number) {
  const effect = responseFor(gun, lead);
  return birdArts[lead].name + ' × ' + weapons[gun].name + ' · ' + effect.name;
}
