import type { XiangqiLevel } from '../../../platform/types';

export interface XiangqiLevelSpec {
  level: XiangqiLevel;
  name: string;
  shortName: string;
  maxDepth: number;
  budgetMs: number;
  useQuiesce: boolean;
  useBook: boolean;
  noise: number;
  scoreBonus: number;
}

export const XIANGQI_LEVELS: ReadonlyArray<XiangqiLevelSpec> = [
  {
    level: 1,
    name: '入门学徒',
    shortName: '学徒',
    maxDepth: 1,
    budgetMs: 15,
    useQuiesce: false,
    useBook: false,
    noise: 110,
    scoreBonus: 1,
  },
  {
    level: 2,
    name: '公园棋友',
    shortName: '棋友',
    maxDepth: 2,
    budgetMs: 30,
    useQuiesce: false,
    useBook: false,
    noise: 35,
    scoreBonus: 1.2,
  },
  {
    level: 3,
    name: '棋社好手',
    shortName: '棋社',
    maxDepth: 3,
    budgetMs: 70,
    useQuiesce: true,
    useBook: true,
    noise: 10,
    scoreBonus: 1.5,
  },
  {
    level: 4,
    name: '市赛棋协',
    shortName: '棋协',
    maxDepth: 4,
    budgetMs: 160,
    useQuiesce: true,
    useBook: true,
    noise: 4,
    scoreBonus: 2,
  },
  {
    level: 5,
    name: '省队大师',
    shortName: '大师',
    maxDepth: 5,
    budgetMs: 340,
    useQuiesce: true,
    useBook: true,
    noise: 0,
    scoreBonus: 3,
  },
  {
    level: 6,
    name: '特级大师',
    shortName: '特大',
    maxDepth: 6,
    budgetMs: 650,
    useQuiesce: true,
    useBook: true,
    noise: 0,
    scoreBonus: 4,
  },
];

export function getLevelSpec(level: XiangqiLevel): XiangqiLevelSpec {
  return XIANGQI_LEVELS[Math.max(0, Math.min(5, level - 1))];
}
