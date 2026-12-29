import { birdArts } from '../birds/skills';
import { birds, findHabitat, habitats } from '../birds/species';
import type { Gate, Stats } from './gear';

// Native habitats grant one shared technique, even when a guide is also a wing.
export const habitatSkills = [
  ['浅滩潮汐', '推退近敌并获得 2 盾'],
  ['林园合唱', '强化射速并加快全队冷却'],
  ['枫林霜降', '定身并引爆冰晶'],
  ['雨林花火', '两翼齐射并降下羽刃'],
  ['海岸暖流', '短暂无敌并补充 35 能量'],
  ['旷野俯冲', '扫清前线，重创运笼车'],
] as const;
export function habitatLink(team: readonly number[]) {
  const ids = new Set(team);
  return habitats.findIndex((h) => h.birds.filter((id) => ids.has(id)).length >= 3);
}
export const tactics = [
  '控场 · 冻结',
  '连射 · 加速',
  '模仿 · 复唱',
  '破阵 · 俯冲',
  '穿透 · 开锁',
  '控场 · 减速',
  '续航 · 护盾',
  '控线 · 击退',
  '充能 · 群飞',
  '散射 · 扫荡',
  '扩编 · 增援',
  '猎首 · 斩击',
];
export function leaderInfo(id: number) {
  const art = birdArts[id];
  const link = habitatSkills[findHabitat(id)];
  return (
    tactics[art.base] +
    '　' +
    birds[art.base].tip +
    (art.accent ? ' 另附' + art.tag.split(' ＋ ')[1] + '。' : '') +
    ' 同栖 3 鸟每 8 秒触发「' +
    link[0] +
    '」' +
    link[1] +
    '。'
  );
}
export function riskFork(
  index: number,
  stats: Stats,
  pair: [Gate, Gate],
  random: () => number,
): [Gate, Gate] {
  const pos = [4, 5, 8].indexOf(index % 12);
  if (pos === -1) return pair;
  const risks: Gate[] = [
    { kind: 'mystery', name: '盲盒', value: '信物', caption: '本局随机三星信物', change: {} },
    { kind: 'escort', name: '护送', value: '幼鸟', caption: '下段无伤领队升两星', change: {} },
    { kind: 'rescue', name: '拆笼', value: '稀鸟', caption: '火力减两成 6 秒', change: {} },
  ];
  // Never replace the permanent ×4 and boss supply forks.
  const gate = risks[(pos + Math.floor(index / 12)) % 3];
  const regular = pair.find((g) => g.kind === 'count' && stats.count < 10) ?? pair[0];
  return random() < 0.5 ? [regular, gate] : [gate, regular];
}

export function nextGuide(
  chosen: number,
  team: readonly number[],
  released: readonly number[],
  current: number,
) {
  return team.includes(chosen) ? (released.find((n) => !team.includes(n)) ?? current) : chosen;
}
