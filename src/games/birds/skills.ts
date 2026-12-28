import { birds, speciesNames } from './species';
import type { Paint, Sprites } from '../arcade/core';

export const accents = {
  frost: '减速全场',
  haste: '加快射速',
  guard: '短暂无敌',
  piercing: '子弹穿透',
  wings: '加两束弹幕',
  blast: '轰击最强敌人',
  wave: '击退近敌',
  pulse: '全场震荡',
  spark: '闪电连击',
  focus: '命中增伤',
  rain: '直线羽刃',
  relay: '加快鸟技冷却',
} as const;
export type Accent = keyof typeof accents;
type Spec = [string, number, Accent];
// Each pair of underlying actions is unique. Both games resolve both actions;
// names describe fantasy rescue powers rather than real animal behavior.
const wild: Spec[] = [
  ['青环掠影', 9, 'spark'], // 暗绿绣眼鸟
  ['并蒂同心', 6, 'wings'],
  ['雀跃集结', 10, 'haste'],
  ['鹊音追风', 1, 'wave'],
  ['虹光采蜜', 8, 'focus'],
  ['蓝金裂空', 4, 'wings'],
  ['锦尾霞光', 1, 'rain'],
  ['极夜雪原', 0, 'blast'],
  ['绿波荡漾', 7, 'guard'],
  ['粉羽焰舞', 9, 'focus'],
  ['红果丰收', 8, 'relay'],
  ['孔雀开屏', 9, 'wave'],
  ['暮色独唱', 1, 'frost'], // 乌鸫
  ['珠链守护', 6, 'spark'],
  ['灰翼送信', 8, 'piercing'],
  ['林中哨卫', 10, 'guard'],
  ['静塘伏击', 0, 'rain'],
  ['紫电踏浪', 3, 'spark'],
  ['穿苇破阵', 4, 'wave'],
  ['浮叶护航', 6, 'haste'],
  ['白冠浪涌', 7, 'frost'],
  ['荷尖剑舞', 3, 'piercing'],
  ['斑羽齐射', 9, 'guard'],
  ['长尾绕枝', 10, 'relay'],
  ['蓝尾电弧', 7, 'spark'], // 红嘴蓝鹊
  ['相思和弦', 1, 'guard'],
  ['赤顶飞花', 10, 'pulse'],
  ['木鸣惊雷', 4, 'spark'],
  ['橙叶追光', 8, 'haste'],
  ['金腹集群', 10, 'rain'],
  ['角雉震岳', 5, 'pulse'],
  ['巨喙凿阵', 4, 'blast'],
  ['双角冲锋', 3, 'wave'],
  ['绯红合奏', 1, 'piercing'],
  ['悬停疾刺', 3, 'haste'],
  ['虹羽星雨', 9, 'rain'],
  ['蓝冠结界', 6, 'frost'], // 蓝冠鸠
  ['葵冠爆鸣', 7, 'blast'],
  ['阔翼幽林', 5, 'wings'],
  ['追蜂突刺', 3, 'focus'],
  ['崖岸速递', 8, 'wave'],
  ['海湾护阵', 6, 'pulse'],
  ['极地冰封', 0, 'guard'],
  ['蓝足跳击', 11, 'wave'],
  ['海风信标', 8, 'spark'],
  ['极昼折返', 9, 'frost'],
  ['白首重击', 11, 'pulse'],
  ['弯月扫滩', 7, 'rain'],
  ['潮间碎甲', 4, 'focus'], // 蛎鹬
  ['月湾平潮', 0, 'relay'],
  ['悬空锁定', 11, 'focus'],
  ['金翼裁决', 11, 'piercing'],
  ['疾步踏击', 11, 'spark'],
  ['夜瞳追猎', 5, 'blast'],
  ['丹顶雪舞', 0, 'wings'],
  ['银冠守望', 6, 'rain'],
  ['长空鹤阵', 10, 'piercing'],
  ['疾风奔袭', 7, 'haste'],
  ['草原回响', 1, 'pulse'],
  ['草丛潜伏', 5, 'guard'],
];
export const birdArts = speciesNames.map((name, id) => {
  const [skill, base, accent] = wild[id - birds.length] ?? [birds[id]?.skill, id, null];
  const partner = birds[base];
  return {
    id,
    name,
    skill,
    base,
    key: partner.key,
    accent: accent as Accent | null,
    color: partner.color,
    tag: partner.tag + (accent ? ' ＋ ' + accents[accent] : ''),
  };
});
export const birdSheets = Array.from({ length: 12 }, (_, i) => 'birds-' + i);
export function drawPortrait(
  c: Paint,
  assets: Sprites,
  id: number,
  x: number,
  y: number,
  size: number,
  halo = false,
) {
  const img = assets.get('birds-' + Math.floor(id / 6));
  if (!img?.naturalWidth) return;
  const w = img.naturalWidth / 3,
    h = img.naturalHeight / 2;
  if (halo) {
    c.beginPath();
    c.arc(x, y, size * 0.54, 0, Math.PI * 2);
    c.fillStyle = '#102343ec';
    c.fill();
    c.strokeStyle = birdArts[id].color;
    c.lineWidth = 1.65;
    c.stroke();
  }
  c.drawImage(img, (id % 3) * w, (Math.floor(id / 3) % 2) * h, w, h, x - size / 2, y - size / 2, size, size);
}
export const randomBird = (rand: () => number, exclude: readonly number[] = [], first = 0) => {
  const pool = birdArts.filter(({ id }) => id >= first && !exclude.includes(id));
  return pool.length ? pool[Math.floor(rand() * pool.length)].id : first;
};
