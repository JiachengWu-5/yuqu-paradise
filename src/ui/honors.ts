import type { GameId, PlayerStats } from '../platform/types';
import { games } from './games';
import { readDaily, type RecordBook } from '../platform/daily';
import { isPlainObject, loadJson, saveJson } from '../platform/save';
import { readStudy, type Notebook, studyIds } from '../games/practice/progress';
import { readJournal } from '../games/birds/journal';
import { readPhotos } from '../games/watch/engine';
import { readFeats, type Feat } from '../platform/milestones';

export const honorsKey = 'yuqu.honors.1';
export const frameOptions = [
  ['原木', 0],
  ['胡桃', 4],
  ['青竹', 12],
  ['琥珀', 24],
] as const;
export type Awards = { unlocked: string[]; crest: string; frame: number; gold: boolean };
const medals: Record<GameId, string> = {
  doudizhu: '巧计解围',
  redfive: '红心在手',
  mahjong: '竹林听风',
  uno: '妙手反转',
  xiangqi: '楚河飞将',
  chess: '王翼卫士',
  ludo: '归巢先锋',
  monopoly: '碧水重生',
  arkbirds: '滴水不漏',
  meadow: '寸土不失',
  rookery: '万羽同盟',
  ranger: '远征大师',
  trio: '三羽齐飞',
  lianliankan: '飞线牵缘',
  match3: '翠鸟之眼',
  spider: '银丝织梦',
  squad: '护羽尖兵',
  survivor: '双星闪耀',
  blaster: '星河归航',
  flap: '迎风展翅',
  watch: '光影猎手',
  plump: '帝企鹅王',
  slice: '巧手厨师',
  tower: '树冠之上',
};
const special: Partial<Record<GameId, [Feat, string]>> = {
  monopoly: ['lake', '赢得护湖保卫战'],
  arkbirds: ['guardian', '通关且无漏敌'],
  meadow: ['clean', '不动用救援车通关'],
  rookery: ['assembly', '携大盟约通关'],
  ranger: ['expedition', '大师难度通关'],
  plump: ['penguin', '合成帝企鹅王'],
  survivor: ['ultimate', '携两件超武通关'],
};
const tracks = [
  'groups',
  'visit',
  'peak',
  'journey',
  'days',
  'four',
  'week',
  'sight',
  'birds',
  'photo',
  'study',
  'complete',
];
export const awardIds = [...games.map((g) => g.id), ...tracks];
export const validAwards = (a: unknown): a is Awards =>
  isPlainObject(a) &&
  Array.isArray(a.unlocked) &&
  a.unlocked.every((id, i, all) => awardIds.includes(id) && all.indexOf(id) === i) &&
  typeof a.crest === 'string' &&
  (!a.crest || a.unlocked.includes(a.crest)) &&
  typeof a.frame === 'number' &&
  !!frameOptions[a.frame] &&
  frameOptions[a.frame][1] <= a.unlocked.length &&
  typeof a.gold === 'boolean' &&
  (!a.gold || a.unlocked.length >= 8);
export const readAwards = () =>
  loadJson<Awards>(honorsKey, { unlocked: [], crest: '', frame: 0, gold: false }, validAwards);
export const storeAwards = (a: Awards) => validAwards(a) && saveJson(honorsKey, a);
export type Medal = { id: string; name: string; goal: string; count: number; target: number; bird: number };
export function earn(
  stats: PlayerStats,
  seen = readJournal().filter(Boolean).length,
  photos = readPhotos().length,
  book: RecordBook = readDaily(),
  practice: Notebook = readStudy(),
  feats = readFeats(),
): Medal[] {
  const score = (id: GameId) => stats.arcadeStats?.[id];
  const result: Medal[] = games.map((g, i) => {
    const spec = special[g.id];
    return {
      id: g.id,
      name: medals[g.id],
      goal: g.name + ' · ' + (spec?.[1] ?? '首次获胜'),
      count: spec ? Number(!!feats[spec[0]]) : Number(!!score(g.id)?.won),
      target: 1,
      bird: (i * 13 + 4) % 72,
    };
  });
  const wins = games.filter((g) => score(g.id)?.won);
  const days = Object.values(book).map((row) => Object.values(row).filter((r) => r.won).length);
  const levels = studyIds.map((k) => practice[k].filter(Boolean).length);
  const more: [string, string, number, number][] = [
    ['六境巡护', '六个分区各赢一局', new Set(wins.map((g) => g.group)).size, 6],
    ['踏遍山河', '每款游戏各玩一局，胜负都算', games.filter((g) => score(g.id)?.played).length, 24],
    ['乘风而上', '任意游戏连续获胜', Math.max(0, ...games.map((g) => score(g.id)?.maxStreak ?? 0)), 5],
    ['百战归来', '全馆累计胜局', stats.gamesWon, 100],
    ['晨光初照', '赢得一次每日挑战', Math.max(0, ...days), 1],
    ['一日四季', '同日通过四种挑战', Math.max(0, ...days), 4],
    ['七日来信', '赢过每日挑战的天数', days.filter((n) => n > 0).length, 7],
    ['林间访客', '图鉴发现鸟种', seen, 24],
    ['百鸟齐鸣', '点亮所有鸟种', seen, 72],
    ['光影长廊', '相册收录不同鸟种', photos, 18],
    ['三门入室', '三类残局各通过一题', levels.filter(Boolean).length, 3],
    ['棋局尽解', '完成全部残局和听牌题', levels.reduce((a, b) => a + b), 65],
  ];
  more.forEach(([name, goal, count, target], i) =>
    result.push({
      id: tracks[i],
      name,
      goal,
      count: Math.min(count, target),
      target,
      bird: (i * 13 + 36) % 72,
    }),
  );
  return result;
}
export function awardProgress(rows: Medal[], previous = readAwards()): Awards {
  return {
    ...previous,
    unlocked: [
      ...new Set([...previous.unlocked, ...rows.filter((r) => r.count >= r.target).map((r) => r.id)]),
    ],
  };
}
