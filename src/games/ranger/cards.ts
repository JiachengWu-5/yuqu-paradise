import { techniques } from './techniques';
import { speciesNames } from '../birds/species';

export type Card = {
  bird: number;
  plus: boolean;
  held?: number;
  retain?: boolean;
  shiny?: boolean;
  twice?: boolean;
  free?: boolean;
  temporary?: boolean;
};
export type Kind = 'attack' | 'block' | 'tactic';
export type Effects = {
  hit?: number;
  times?: number;
  guard?: number;
  heal?: number;
  draw?: number;
  mark?: number;
  weaken?: number;
  vigor?: number;
  power?: number;
  focus?: number;
  echo?: boolean;
  pierce?: boolean;
  repeat?: boolean;
  thorns?: number;
  finisher?: number;
};
export type Playable = Card & { name: string; cost: number; kind: Kind; effect: Effects; desc: string };
export const plain = (bird: number): Card => ({ bird, plus: false });
type Rule = (up: number) => [number, Kind, Effects];
const rules: Rule[] = [
  (u) => [1, 'block', { guard: 7 + 3 * u, weaken: 1 }], // 夜鹭
  (u) => [1, 'tactic', { draw: 1 + u, mark: 1 + u, guard: 4 }], // 红耳鹎
  (u) => [1 - u, 'tactic', { echo: true }], // 八哥
  (u) => [1, 'attack', { hit: 10 + 4 * u }],
  (u) => [1, 'attack', { hit: 3 + u, times: 3 }],
  (u) => [1, 'block', { guard: 5 + 2 * u, mark: 2 + u }],
  (u) => [2, 'block', { guard: 13 + 4 * u, heal: 3 + u }],
  (u) => [1, 'attack', { hit: 8 + 4 * u, pierce: true }],
  (u) => [0, 'tactic', { draw: 1, focus: 1 + u }],
  (u) => [1, 'attack', { hit: 6 + 3 * u, draw: 1 + u }],
  (u) => [1, 'attack', { hit: 5 + 2 * u, guard: 5 + 2 * u }],
  (u) => [2, 'attack', { hit: 18 + 5 * u, finisher: 9 + 3 * u }],
  (u) => [0, 'block', { guard: 4 + 3 * u }],
  (u) => [2, 'attack', { hit: 8 + 3 * u, times: 2, guard: 6 }],
  (u) => [0, 'attack', { hit: 5 + 3 * u }],
  (u) => [1, 'attack', { hit: 6 + 3 * u, mark: 2 + u }],
  (u) => [1, 'tactic', { vigor: 2 + u, draw: u }],
  (u) => [1, 'tactic', { repeat: true, draw: u }],
  (u) => [2, 'attack', { hit: 5 + 2 * u, times: 4 }],
  (u) => [2, 'block', { guard: 12 + 5 * u, weaken: 2 }],
  (u) => [1, 'block', { guard: 7 + 3 * u, draw: 1 }],
  (u) => [1, 'tactic', { heal: 4 + 2 * u, draw: 1 }],
  (u) => [1, 'attack', { hit: 7 + 3 * u, weaken: 1 }],
  (u) => [1, 'block', { guard: 6 + 2 * u, thorns: 6 + 3 * u }],
  (u) => [1, 'tactic', { draw: 2 + u, mark: 1 }], // 乌鸫
  (u) => [1, 'block', { guard: 4 + 3 * u, heal: 2 }],
  (u) => [1, 'attack', { hit: 5 + u, times: 2, mark: 1 + u }],
  (u) => [0, 'attack', { hit: 3 + u, draw: 1 }],
  (u) => [2, 'block', { guard: 14 + 4 * u, mark: 3 }],
  (u) => [2, 'attack', { hit: 14 + 5 * u, guard: 7 }],
  (u) => [0, 'tactic', { weaken: 1, draw: u }], // 白胸苦恶鸟
  (u) => [2, 'block', { guard: 10 + 4 * u, thorns: 9 + u }],
  (u) => [1, 'block', { guard: 9 + 4 * u }],
  (u) => [0, 'tactic', { power: 3 + 2 * u }],
  (u) => [1, 'block', { guard: 6 + u, draw: 1 + u }],
  (u) => [0, 'attack', { hit: 2 + u, times: 2 }],
  (u) => [2, 'attack', { hit: 7 + 2 * u, times: 3 }], // 红嘴蓝鹊
  (u) => [1, 'tactic', { draw: 2, heal: 3 + 2 * u }],
  (u) => [1, 'attack', { hit: 3 + 2 * u, times: 2, guard: 4 }],
  (u) => [1, 'attack', { hit: 8 + 3 * u, mark: 2 }],
  (u) => [1, 'tactic', { power: 4 + 2 * u, draw: 1 }],
  (u) => [0, 'block', { guard: 3 + 2 * u, mark: 1 }],
  (u) => [2, 'attack', { hit: 17 + 6 * u, mark: 3 }], // 红腹角雉
  (u) => [2, 'attack', { hit: 19 + 6 * u, pierce: true }],
  (u) => [2, 'block', { guard: 15 + 5 * u, draw: 1 }],
  (u) => [1, 'tactic', { repeat: true, power: 1 + 2 * u }],
  (u) => [0, 'tactic', { draw: 2 + u }],
  (u) => [1, 'tactic', { power: 3 + u, focus: 1, draw: u }],
  (u) => [1, 'tactic', { vigor: 1 + u, heal: 3 }], // 蓝冠鸠
  (u) => [2, 'block', { guard: 10 + 3 * u, focus: 1, draw: 1 }],
  (u) => [0, 'tactic', { mark: 2 + u, draw: 1 }],
  (u) => [1, 'attack', { hit: 4 + 2 * u, times: 2, pierce: true }],
  (u) => [1, 'block', { guard: 5 + u, focus: 1, draw: u }],
  (u) => [2, 'tactic', { heal: 8 + 3 * u, draw: 2 }],
  (u) => [2, 'block', { guard: 18 + 6 * u }], // 帝企鹅
  (u) => [1, 'attack', { hit: 5 + 2 * u, times: 2 }],
  (u) => [0, 'attack', { hit: 4 + u, mark: 1 + u }],
  (u) => [1, 'attack', { hit: 7 + 2 * u, focus: 1 }],
  (u) => [2, 'attack', { hit: 15 + 5 * u, finisher: 15 + 4 * u }],
  (u) => [1, 'block', { guard: 6 + 2 * u, mark: 3 }],
  (u) => [1, 'attack', { hit: 6 + 2 * u, pierce: true, draw: 1 }], // 蛎鹬
  (u) => [1, 'block', { guard: 6 + 3 * u, thorns: 4 + u, draw: 1 }],
  (u) => [1, 'attack', { hit: 9 + 3 * u, finisher: 6 }],
  (u) => [3, 'attack', { hit: 32 + 10 * u, pierce: true }],
  (u) => [2, 'attack', { hit: 9 + 2 * u, times: 2, weaken: 1 }],
  (u) => [1, 'tactic', { weaken: 2 + u, mark: 3 }],
  (u) => [2, 'block', { guard: 12 + 4 * u, vigor: 2 }], // 丹顶鹤
  (u) => [1, 'block', { guard: 8 + 2 * u, thorns: 3 + 2 * u }],
  (u) => [1, 'tactic', { draw: 2, focus: 1 + u }],
  (u) => [2, 'attack', { hit: 22 + 6 * u }],
  (u) => [0, 'tactic', { heal: 2 + u, draw: 1 }],
  (u) => [0, 'block', { guard: 2 + u, draw: 1 }],
  (u) => [1, 'block', { guard: 6 + 3 * u, thorns: 8 + 4 * u }],
  (u) => [1, 'attack', { hit: 6 + 3 * u, weaken: 1, guard: 4 }],
  (u) => [2, 'block', { guard: 12 + 4 * u, thorns: 10 + 4 * u, heal: 3 }],
  (u) => [0, 'tactic', { draw: 1, mark: 2 + u, power: 1 + u }],
  (u) => [1, 'attack', { hit: 3 + u, times: 3, draw: 1 }],
  (u) => [1, 'tactic', { focus: 1, draw: 2 + u, power: 2 }],
  (u) => [1, 'tactic', { repeat: true, guard: 5 + 4 * u }],
  (u) => [1, 'attack', { hit: 5 + 2 * u, times: 2, pierce: true, mark: 1 }],
  (u) => [2 - u, 'tactic', { repeat: true, draw: 2 }],
  (u) => [1, 'attack', { hit: 7 + 3 * u, pierce: true, draw: 1 }], // 潜流
  (u) => [2, 'attack', { hit: 4 + 1 * u, times: 4, weaken: 1 }], // 震木
  (u) => [0, 'tactic', { weaken: 1, mark: 1 + 1 * u }], // 暮鸣
  (u) => [1, 'block', { heal: 3 + 2 * u, guard: 6 }], // 浅眠
  (u) => [2, 'attack', { hit: 13 + 5 * u, pierce: true, mark: 3 }], // 开土
  (u) => [1, 'block', { guard: 7 + 3 * u, repeat: true }], // 衔枝
  (u) => [1, 'attack', { hit: 4 + 2 * u, times: 2, draw: 1 }], // 穿雨
  (u) => [1, 'block', { thorns: 7 + 3 * u, guard: 4, draw: 1 }], // 护幼
  (u) => [1, 'attack', { hit: 8 + 3 * u, finisher: 8 }], // 掠影
  (u) => [0, 'block', { draw: 1, guard: 3 + 2 * u }], // 探花
  (u) => [1, 'attack', { hit: 4 + 2 * u, times: 2, heal: 2 }], // 同游
  (u) => [0, 'block', { mark: 1 + 1 * u, guard: 4 }], // 聚落
  (u) => [1, 'tactic', { draw: 1, vigor: 1 + 1 * u, mark: 2 }], // 晨曲
  (u) => [0, 'tactic', { heal: 2 + 1 * u, power: 2 }], // 吸蜜
  (u) => [2, 'tactic', { repeat: true, focus: 1, draw: 1 + 1 * u }], // 回环
  (u) => [1, 'attack', { hit: 3 + 1 * u, times: 3, mark: 2 }], // 展翅
  (u) => [2, 'block', { guard: 15 + 4 * u, thorns: 6, weaken: 1 }], // 雪幕
  (u) => [1, 'block', { focus: 1, guard: 5 + 2 * u, mark: 1 }], // 浮波
  (u) => [1, 'tactic', { heal: 4 + 2 * u, weaken: 1 }], // 长滩
  (u) => [0, 'attack', { hit: 3 + 2 * u, weaken: 1 }], // 霜果
  (u) => [2, 'block', { thorns: 12 + 4 * u, guard: 9, draw: 1 }], // 开屏
  (u) => [1, 'tactic', { mark: 3 + 1 * u, weaken: 1, draw: 1 }], // 晚歌
  (u) => [1, 'block', { heal: 3 + 1 * u, guard: 7 + 2 * u }], // 归家
  (u) => [1, 'attack', { hit: 4 + 1 * u, times: 2, mark: 2, draw: 1 }], // 结伴
  (u) => [0, 'block', { guard: 2 + 2 * u, power: 2 }], // 藏籽
  (u) => [2, 'attack', { hit: 15 + 4 * u, mark: 4 }], // 伏水
  (u) => [1, 'attack', { hit: 6 + 2 * u, guard: 6, mark: 1 }], // 踏莲
  (u) => [1, 'tactic', { weaken: 2, draw: 1 + 1 * u }], // 唤雨
  (u) => [1, 'block', { guard: 8 + 3 * u, thorns: 4 }], // 潜行
  (u) => [2, 'block', { guard: 14 + 4 * u, power: 4 }], // 白浪
  (u) => [0, 'tactic', { focus: 1, mark: 1 + 1 * u }], // 凌波
  (u) => [1, 'attack', { hit: 6 + 3 * u, draw: 1, guard: 3 }], // 随潮
  (u) => [0, 'attack', { hit: 2 + 1 * u, times: 2, mark: 1 }], // 穿枝
  (u) => [2, 'attack', { hit: 6 + 1 * u, times: 3, draw: 1 }], // 追逐
  (u) => [1, 'tactic', { heal: 3 + 1 * u, power: 3, draw: 1 }], // 对唱
  (u) => [0, 'block', { guard: 3 + 1 * u, heal: 2 }], // 依偎
  (u) => [2, 'attack', { hit: 6 + 2 * u, times: 3, pierce: true }], // 凿果
  (u) => [1, 'tactic', { power: 4 + 1 * u, heal: 3 }], // 啄蜜
  (u) => [0, 'block', { thorns: 5 + 2 * u, guard: 2 }], // 松针
  (u) => [2, 'attack', { hit: 15 + 5 * u, weaken: 2 }], // 山岚
  (u) => [1, 'attack', { hit: 9 + 4 * u, pierce: true, mark: 1 }], // 破壳
  (u) => [2, 'block', { guard: 16 + 4 * u, draw: 2 }], // 振翼
  (u) => [1, 'tactic', { repeat: true, mark: 2 + 2 * u }], // 学舌
  (u) => [0, 'block', { draw: 1, power: 1 + 1 * u, guard: 2 }], // 悬停
  (u) => [1, 'tactic', { draw: 2 + 1 * u, focus: 1 }], // 花粉
  (u) => [2, 'tactic', { vigor: 2 + 1 * u, heal: 5 }], // 加冕
  (u) => [1, 'block', { weaken: 1, guard: 6 + 2 * u, power: 2 }], // 惊冠
  (u) => [0, 'attack', { hit: 4 + 1 * u, mark: 2 }], // 摆尾
  (u) => [1, 'attack', { hit: 5 + 1 * u, times: 2, finisher: 4 }], // 凌空
  (u) => [1, 'block', { heal: 2 + 2 * u, guard: 6, draw: 1 }], // 衔鱼
  (u) => [2, 'block', { mark: 4, guard: 12 + 4 * u, draw: 1 }], // 兜网
  (u) => [2, 'block', { guard: 20 + 4 * u, thorns: 6 }], // 浮冰
  (u) => [1, 'attack', { hit: 3 + 2 * u, times: 3, guard: 3 }], // 蓝舞
  (u) => [0, 'attack', { hit: 4 + 2 * u, pierce: true }], // 赶潮
  (u) => [1, 'attack', { hit: 7 + 2 * u, focus: 1, mark: 1 }], // 极昼
  (u) => [3, 'attack', { hit: 25 + 7 * u, pierce: true, finisher: 18 }], // 逐浪
  (u) => [1, 'block', { mark: 3, guard: 4 + 3 * u, draw: 1 }], // 扫滩
  (u) => [1, 'attack', { hit: 7 + 3 * u, pierce: true, guard: 5 }], // 碎贝
  (u) => [1, 'tactic', { heal: 3 + 2 * u, mark: 3 }], // 滤水
  (u) => [1, 'attack', { hit: 12 + 3 * u, finisher: 5 }], // 俯冲
  (u) => [2, 'attack', { hit: 21 + 5 * u, finisher: 12 }], // 攫取
  (u) => [2, 'attack', { hit: 8 + 2 * u, times: 2, mark: 2 }], // 踏击
  (u) => [1, 'tactic', { weaken: 1, mark: 2, thorns: 5 + 2 * u }], // 夜哨
  (u) => [2, 'block', { guard: 10 + 3 * u, vigor: 2, draw: 1 }], // 云舞
  (u) => [1, 'block', { guard: 8 + 2 * u, thorns: 5, draw: 1 }], // 鹤阵
  (u) => [0, 'tactic', { draw: 1, focus: 1, power: 1 + 1 * u }], // 远行
  (u) => [3, 'attack', { hit: 13 + 3 * u, times: 3 }], // 疾走
  (u) => [0, 'tactic', { heal: 2 + 1 * u, mark: 1, draw: 1 }], // 晨歌
  (u) => [0, 'block', { guard: 4 + 2 * u, weaken: 1 }], // 伏草
];
// Skill cards have their own deck IDs but share artwork, calls and sightings.
export const cardNames = [
  ...speciesNames,
  '夜鹭·月盾',
  '夜鹭·伏击',
  '夜鹭·守滩',
  '红耳鹎·序曲',
  '红耳鹎·三叠',
  '红耳鹎·高歌',
  '八哥·留声',
  '八哥·双喙',
  '八哥·返场',
  speciesNames[3] + '·潜流',
  speciesNames[4] + '·震木',
  speciesNames[5] + '·暮鸣',
  speciesNames[6] + '·浅眠',
  speciesNames[7] + '·开土',
  speciesNames[8] + '·衔枝',
  speciesNames[9] + '·穿雨',
  speciesNames[10] + '·护幼',
  speciesNames[11] + '·掠影',
  speciesNames[12] + '·探花',
  speciesNames[13] + '·同游',
  speciesNames[14] + '·聚落',
  speciesNames[15] + '·晨曲',
  speciesNames[16] + '·吸蜜',
  speciesNames[17] + '·回环',
  speciesNames[18] + '·展翅',
  speciesNames[19] + '·雪幕',
  speciesNames[20] + '·浮波',
  speciesNames[21] + '·长滩',
  speciesNames[22] + '·霜果',
  speciesNames[23] + '·开屏',
  speciesNames[24] + '·晚歌',
  speciesNames[25] + '·归家',
  speciesNames[26] + '·结伴',
  speciesNames[27] + '·藏籽',
  speciesNames[28] + '·伏水',
  speciesNames[29] + '·踏莲',
  speciesNames[30] + '·唤雨',
  speciesNames[31] + '·潜行',
  speciesNames[32] + '·白浪',
  speciesNames[33] + '·凌波',
  speciesNames[34] + '·随潮',
  speciesNames[35] + '·穿枝',
  speciesNames[36] + '·追逐',
  speciesNames[37] + '·对唱',
  speciesNames[38] + '·依偎',
  speciesNames[39] + '·凿果',
  speciesNames[40] + '·啄蜜',
  speciesNames[41] + '·松针',
  speciesNames[42] + '·山岚',
  speciesNames[43] + '·破壳',
  speciesNames[44] + '·振翼',
  speciesNames[45] + '·学舌',
  speciesNames[46] + '·悬停',
  speciesNames[47] + '·花粉',
  speciesNames[48] + '·加冕',
  speciesNames[49] + '·惊冠',
  speciesNames[50] + '·摆尾',
  speciesNames[51] + '·凌空',
  speciesNames[52] + '·衔鱼',
  speciesNames[53] + '·兜网',
  speciesNames[54] + '·浮冰',
  speciesNames[55] + '·蓝舞',
  speciesNames[56] + '·赶潮',
  speciesNames[57] + '·极昼',
  speciesNames[58] + '·逐浪',
  speciesNames[59] + '·扫滩',
  speciesNames[60] + '·碎贝',
  speciesNames[61] + '·滤水',
  speciesNames[62] + '·俯冲',
  speciesNames[63] + '·攫取',
  speciesNames[64] + '·踏击',
  speciesNames[65] + '·夜哨',
  speciesNames[66] + '·云舞',
  speciesNames[67] + '·鹤阵',
  speciesNames[68] + '·远行',
  speciesNames[69] + '·疾走',
  speciesNames[70] + '·晨歌',
  speciesNames[71] + '·伏草',
];
export const allNames = [...cardNames, ...techniques.map((t) => t[0])];
export const speciesOf = (id: number) =>
  id >= 150 ? techniques[id - 150][1] : id < 72 ? id : id < 81 ? Math.floor((id - 72) / 3) : id - 78;

export function describe(e: Effects) {
  if (e.echo) return '模仿上一张鸟牌';
  const lines: string[] = [];
  if (e.hit) lines.push((e.pierce ? '破盾' : '') + '打击 ' + e.hit + (e.times ? ' × ' + e.times : ''));
  if (e.finisher) lines.push('半血以下 +' + e.finisher);
  if (e.guard) lines.push('护盾 +' + e.guard);
  if (e.power) lines.push('本回合每击 +' + e.power);
  if (e.mark) lines.push('标记 ' + e.mark + ' 层');
  if (e.weaken) lines.push('虚弱 ' + e.weaken + ' 次');
  if (e.thorns) lines.push('反击 ' + e.thorns);
  if (e.vigor) lines.push('本场每击 +' + e.vigor);
  if (e.repeat) lines.push('下张牌打两次');
  if (e.heal) lines.push('体力 +' + e.heal);
  if (e.draw) lines.push('抽 ' + e.draw + ' 张牌');
  if (e.focus) lines.push('行动 +' + e.focus);
  return lines.join('，');
}
export function cardInfo(card: Card): Playable {
  const { bird, plus } = card;
  const level = card.twice ? 2 : Number(plus);
  if (bird >= 150) {
    const [label, , price, kind, rule] = techniques[bird - 150];
    const [effect, desc] = rule(level);
    return {
      ...card,
      kind,
      effect,
      cost: card.free ? 0 : price,
      name: label + (card.twice ? '++' : plus ? '+' : ''),
      desc,
    };
  }
  const [price, kind, effect] = rules[bird](Number(plus));
  const cost = card.free ? 0 : price;
  if (card.twice)
    for (const key of ['hit', 'guard', 'thorns', 'heal', 'mark', 'power', 'vigor', 'weaken'] as const) {
      if (effect[key]) effect[key] = Math.ceil(effect[key]! * 1.35);
    }
  return {
    bird,
    plus,
    cost,
    kind,
    effect,
    name: cardNames[bird] + (card.twice ? '++' : plus ? '+' : ''),
    desc: describe(effect),
  };
}
export const cappedCaptains = new Set([17, 19, 24, 25, 28, 33]);
export const captainBonuses: Effects[] = [
  { guard: 4 }, // 花间驻足
  { repeat: true }, // 比翼双飞
  { draw: 1 }, // 稻田集结
  { power: 3 }, // 晨间指引
  { guard: 7, draw: 1 }, // 甜蜜储备
  { mark: 3, focus: 1 }, // 彩翼回响
  { guard: 8, draw: 1 }, // 山谷齐鸣
  { focus: 1, mark: 2 }, // 寒霜降临
  { guard: 8, heal: 2 }, // 碧波荡漾
  { vigor: 1, mark: 2 }, // 丹霞沐浴
  { draw: 2, power: 3 }, // 雪中伏击
  { guard: 4, mark: 3 }, // 百眼开屏
  { focus: 1, power: 2 }, // 林间警哨
  { heal: 3 }, // 轻装归巢
  { mark: 2 }, // 乘胜齐攻
  { draw: 2, power: 4 }, // 掠枝飞行
  { focus: 1, guard: 4 }, // 静水深潭
  { power: 4, draw: 1 }, // 莲池开路
  { thorns: 7, guard: 3 }, // 雨前警戒
  { guard: 6 }, // 层层筑堤
  { thorns: 10 }, // 浪花护体
  { power: 3, guard: 4 }, // 水上起舞
  { focus: 1, guard: 5 }, // 顺流而下
  { power: 2, draw: 1 }, // 枝间接力
];
function captain(
  id: number,
  hp: number,
  tag: string,
  role: string,
  passive: string,
  condition: string,
  deck: number[],
) {
  return {
    name: speciesNames[id],
    partner: id,
    hp,
    role,
    passive,
    tag,
    deck: [id, id + 78, ...deck],
    text: ([14, 25, 31].includes(id)
      ? condition + '。'
      : condition + '，' + describe(captainBonuses[id - 12]) + '。') +
      (cappedCaptains.has(id) ? '远征中每回合最多触发两次。' : ''),
  };
}
function plumage(bird: number, suffix: string, boost: Effects) {
  const gain = describe(boost);
  return {
    bird,
    name: speciesNames[bird] + suffix,
    boost,
    gain,
    text: '打出' + speciesNames[bird] + '时，' + gain + '。',
  };
}
// The captain index is the species ID, shared with portraits, calls and the journal.
export const heroes = [
  {
    name: '夜鹭',
    role: '守滩者',
    passive: '月下伏兵',
    tag: '反击',
    hp: 56,
    partner: 0,
    text: '每回合首张提供护盾的牌，使本回合反击 +8。',
    deck: [0, 12, 61, 3, 7, 10, 23, 72, 73, 74],
  },
  {
    name: '红耳鹎',
    role: '领唱者',
    passive: '三声和鸣',
    tag: '连唱',
    hp: 48,
    partner: 1,
    text: '每回合每出 3 张牌，行动 +1，再抽 1 张。',
    deck: [27, 1, 35, 4, 9, 10, 12, 75, 76, 77],
  },
  {
    name: '八哥',
    role: '拟声师',
    passive: '余音绕林',
    tag: '模仿',
    hp: 50,
    partner: 2,
    text: '开场抽八哥。模仿成功抽 1 张，每回合首次再复制一次，行动 +1。',
    deck: [2, 2, 2, 8, 9, 10, 20, 78, 79, 80],
  },

  {
    name: '普通翠鸟',
    role: '潜猎者',
    passive: '掠水一击',
    tag: '先攻',
    hp: 54,
    partner: 3,
    text: '每回合第一击伤害 +5。若首张就打击，这一击还会清空敌盾。',
    deck: [20, 81, 27, 3, 3, 4, 5, 9, 10, 14],
  },
  {
    name: '大斑啄木鸟',
    role: '叩木手',
    passive: '急鼓连啄',
    tag: '连击',
    hp: 49,
    partner: 4,
    text: '同一次多段打击中，从第二段起，每段比前一段多打 2 点。',
    deck: [0, 82, 33, 4, 4, 10, 12, 13, 16, 18],
  },
  {
    name: '领角鸮',
    role: '夜行者',
    passive: '无声猎场',
    tag: '虚弱',
    hp: 52,
    partner: 5,
    text: '敌人虚弱时，每次打击伤害 +4。先让对手虚弱，再用多段打击。',
    deck: [0, 83, 12, 4, 5, 5, 19, 22, 26, 30],
  },
  {
    name: '白鹭',
    role: '疗愈师',
    passive: '春水回澜',
    tag: '疗愈',
    hp: 55,
    partner: 6,
    text: '鸟牌每恢复 1 点体力，额外获得 2 点护盾。溢出的治疗也算。',
    deck: [70, 84, 3, 6, 6, 7, 10, 13, 21, 25],
  },
  {
    name: '戴胜',
    role: '破阵者',
    passive: '破土追击',
    tag: '破盾',
    hp: 53,
    partner: 7,
    text: '破盾打击伤害 +4。若击碎敌盾，再追加等同于敌盾的伤害。',
    deck: [0, 85, 60, 5, 7, 7, 8, 10, 20, 51],
  },
  {
    name: '喜鹊',
    role: '拾光者',
    passive: '藏珍',
    tag: '双重',
    hp: 48,
    partner: 8,
    text: '每回合首次打出零费牌后，下一张牌生效两次。',
    deck: [86, 41, 3, 6, 8, 11, 12, 13, 14, 15],
  },
  {
    name: '家燕',
    role: '逐风者',
    passive: '折返飞掠',
    tag: '抽牌',
    hp: 46,
    partner: 9,
    text: '出牌期间，每实际抽到 1 张牌就追加 4 点伤害。手牌上限为 7 张。',
    deck: [87, 46, 12, 8, 9, 9, 10, 20, 24, 27],
  },
  {
    name: '白头鹎',
    role: '护巢者',
    passive: '蓄羽待发',
    tag: '盾击',
    hp: 57,
    partner: 10,
    text: '每回合第一击追加当前护盾值的伤害，最多 15 点，不消耗护盾。',
    deck: [88, 41, 3, 6, 10, 10, 12, 13, 20, 32],
  },
  {
    name: '黑翅鸢',
    role: '追猎者',
    passive: '高空俯冲',
    tag: '追击',
    hp: 51,
    partner: 11,
    text: '敌人体力降至一半或更低后，每次打击额外造成 7 点伤害。',
    deck: [89, 62, 12, 3, 4, 8, 10, 11, 11, 14],
  },
  captain(12, 50, '轻羽', '采花者', '花间驻足', '打出零费牌后', [14, 27, 35, 41, 3, 4, 11, 8]),
  captain(13, 56, '成双', '渡水者', '比翼双飞', '每回合第2张牌后', [3, 8, 11, 12, 14, 23, 24, 7]),
  captain(
    14,
    48,
    '大牌组',
    '呼朋者',
    '稻田集结',
    '牌组每满 4 张，开场每击 +1。每回合第 4 张牌再抽 1 张',
    [8, 27, 35, 41, 12, 3, 4, 9],
  ),
  captain(15, 52, '追踪', '探路者', '晨间指引', '打出附带标记的牌后', [5, 24, 41, 18, 4, 10, 12, 8]),
  captain(16, 47, '蓄力', '采蜜者', '甜蜜储备', '打出增强每击的牌后', [33, 40, 47, 18, 4, 9, 12, 10]),
  captain(17, 49, '复唱', '领舞者', '彩翼回响', '消耗双重时', [45, 78, 8, 11, 3, 12, 20, 7]),
  captain(18, 54, '重奏', '鼓手', '山谷齐鸣', '打出至少三段打击后', [4, 35, 36, 8, 12, 33, 10, 14]),
  captain(19, 55, '冰封', '守夜者', '寒霜降临', '打出虚弱牌后', [0, 30, 22, 4, 9, 7, 12, 8]),
  captain(20, 56, '蓄水', '涉水者', '碧波荡漾', '每回合第3张牌后', [9, 27, 12, 14, 3, 8, 18, 11]),
  captain(21, 50, '回春', '逐霞者', '丹霞沐浴', '打出治疗牌后', [25, 70, 6, 4, 3, 13, 12, 9]),
  captain(22, 50, '奇袭', '伏枝者', '雪中伏击', '首张牌打击时', [3, 14, 4, 5, 8, 0, 10, 11]),
  captain(23, 56, '反伤', '护林者', '百眼开屏', '打出带反击的牌后', [31, 61, 72, 4, 3, 8, 13, 14]),
  captain(
    24,
    48,
    '寻踪',
    '警哨者',
    '林间警哨',
    '每回合首次施加标记或单牌抽至少两张后',
    [15, 41, 50, 26, 5, 4, 9, 12],
  ),
  captain(
    25,
    57,
    '小牌组',
    '信使',
    '轻装归巢',
    '牌组每比 10 张少 1 张，开场每击 +1。半血出牌回复 3 体力',
    [6, 13, 14, 4, 3, 11, 8, 9],
  ),
  captain(26, 52, '协攻', '侦察兵', '乘胜齐攻', '打出多段打击后', [18, 4, 35, 13, 20, 8, 10, 12]),
  captain(27, 47, '极速', '捕虫者', '掠枝飞行', '每回合首次打出零费牌后', [14, 12, 35, 18, 4, 10, 9, 7]),
  captain(28, 54, '静待', '垂钓者', '静水深潭', '打出至少两费的牌后', [11, 13, 18, 6, 8, 14, 3, 7]),
  captain(29, 53, '突击', '踏浪者', '莲池开路', '打出攻防兼备的牌后', [10, 13, 38, 73, 7, 8, 14, 4]),
  captain(30, 49, '雾隐', '林哨', '雨前警戒', '打出虚弱牌后', [19, 22, 0, 7, 4, 18, 8, 14]),
  captain(
    31,
    57,
    '坚守',
    '堤卫',
    '层层筑堤',
    '回合结束时，每点剩余行动转为 9 点护盾',
    [23, 4, 3, 7, 8, 9, 14, 11],
  ),
  captain(32, 60, '铁壁', '护卫', '浪花护体', '打出至少9点护盾的牌后', [54, 6, 13, 28, 4, 3, 9, 14]),
  captain(33, 48, '充能', '引航者', '水上起舞', '打出恢复行动的牌后', [8, 57, 68, 47, 4, 18, 10, 12]),
  captain(34, 54, '轮转', '迁徙者', '顺流而下', '每回合第2张牌后', [3, 9, 13, 11, 14, 8, 24, 4]),
  captain(35, 46, '群攻', '织巢者', '枝间接力', '每回合每打出两张牌后', [14, 27, 4, 18, 9, 8, 12, 10]),
] as const;
// Standalone bird relics are offered with their companion if the expedition
// has not recruited it yet. The second group supports whole categories of cards.
export const bonds = {
  plumage12: plumage(12, '花穗', { draw: 1 }),
  plumage13: plumage(13, '双羽', { mark: 2 }),
  plumage14: plumage(14, '谷粒', { power: 2 }),
  plumage15: plumage(15, '晨星', { draw: 1 }),
  plumage16: plumage(16, '金蕊', { focus: 1 }),
  plumage17: plumage(17, '彩翎', { guard: 6 }),
  plumage18: plumage(18, '锦带', { power: 2 }),
  plumage19: plumage(19, '冰晶', { thorns: 8 }),
  plumage20: plumage(20, '浮萍', { power: 3 }),
  plumage21: plumage(21, '霞珠', { guard: 5 }),
  plumage22: plumage(22, '霜铃', { mark: 2 }),
  plumage23: plumage(23, '眼斑', { focus: 1 }),
  plumage24: plumage(24, '黑琴', { guard: 6 }),
  plumage25: plumage(25, '梨花', { thorns: 5 }),
  plumage26: plumage(26, '银链', { guard: 4 }),
  plumage27: plumage(27, '青果', { mark: 2 }),
  plumage28: plumage(28, '芦管', { draw: 2 }),
  plumage29: plumage(29, '莲心', { weaken: 1 }),
  plumage30: plumage(30, '雨滴', { draw: 1 }),
  plumage31: plumage(31, '芦盾', { heal: 3 }),
  plumage32: plumage(32, '贝甲', { power: 3 }),
  plumage33: plumage(33, '芡花', { focus: 1 }),
  plumage34: plumage(34, '波纹', { mark: 2 }),
  plumage35: plumage(35, '细枝', { guard: 4 }),
  moon: { bird: 0, name: '夜鹭月石', text: '夜鹭施加虚弱时，再留下 2 层标记。', gain: '标记 +2' },
  bell: { bird: 1, name: '红耳鹎鸣铃', text: '红耳鹎鸣唱时，额外恢复 1 点行动。', gain: '行动 +1' },
  echo: { bird: 2, name: '八哥回声螺', text: '八哥成功模仿后，再留下 2 层标记。', gain: '标记 +2' },
  river: {
    bird: 3,
    name: '翠鸟水滴',
    text: '普通翠鸟打击后，再抽 1 张牌并留下 1 层标记。',
    gain: '抽 1 · 标记 +1',
  },
  pine: { bird: 4, name: '啄木鸟松果', text: '大斑啄木鸟的三连击变为四连击。', gain: '多打 1 次' },
  lamp: { bird: 5, name: '领角鸮夜灯', text: '领角鸮再让对方虚弱 1 次。', gain: '虚弱 +1' },
  dew: { bird: 6, name: '白鹭露珠', text: '白鹭救护后，返还 1 点行动。', gain: '行动 +1' },
  crown: { bird: 7, name: '戴胜羽冠', text: '戴胜破盾打击时，额外打击 6 点。', gain: '打击 +6' },
  nest: { bird: 8, name: '喜鹊巢枝', text: '喜鹊衔回树枝，额外获得 5 点护盾。', gain: '护盾 +5' },
  tail: { bird: 9, name: '家燕双尾', text: '家燕折返，再打击 1 次。', gain: '多打 1 次' },
  leaf: { bird: 10, name: '白头鹎叶笛', text: '白头鹎呼唤同伴，本回合反击增加 6 点。', gain: '反击 +6' },
  wing: {
    bird: 11,
    name: '黑翅鸢翼章',
    text: '黑翅鸢的打击无视并清除护盾，额外打击 4 点。',
    gain: '破盾 · 打击 +4',
  },
} as const;
export type Bond = keyof typeof bonds;
export const bondIds = Object.keys(bonds) as Bond[];
export const startingRelic = (hero: number) => bondIds.find((id) => bonds[id].bird === heroes[hero].partner)!;
export const supportRelics = {
  chorus: { name: '合鸣竹笛', text: '所有能抽牌的鸟牌再获得 1 点本回合打击加成。', gain: '每击 +1' },
  thorn: { name: '荆棘鸟巢', text: '每次打出提供护盾的鸟牌，本回合反击增加 3 点。', gain: '反击 +3' },
  plume: { name: '齐飞翎羽', text: '所有多段打击鸟牌每段额外打击 2 点。', gain: '每段 +2' },
  seed: { name: '林间浆果', text: '能施加标记或虚弱的鸟牌也能恢复 2 点体力。', gain: '体力 +2' },
} as const;
export const keepsakes = {
  ...bonds,
  ...supportRelics,
  lens: { name: '远眺镜', text: '开场为对手添加 4 层标记。' },
  glove: { name: '救援手套', text: '每回合开始时获得 4 点护盾。' },
  compass: { name: '迁徙罗盘', text: '第 1、3、5 等奇数回合多 1 点行动。' },
  satchel: { name: '野外药箱', text: '每场拦截成功后恢复 9 点体力。' },
  pin: { name: '金羽徽章', text: '每次打击额外造成 2 点伤害。' },
  note: { name: '观鸟手册', text: '每回合多抽 1 张，手牌上限仍为 7。' },
  whistle: { name: '信号哨', text: '每回合第一次打击后，给对手添加 2 层标记。' },
  vest: { name: '巡护背心', text: '每场开始时获得 12 点护盾和 5 点体力。' },
} as const;
export type Keepsake = keyof typeof keepsakes;

export function bondedBird(id: Keepsake): number | null {
  const relic = keepsakes[id];
  return 'bird' in relic ? relic.bird : null;
}
export function relicEffect(id: Keepsake, card: Card): boolean {
  const e = cardInfo(card).effect;
  switch (id) {
    case 'chorus':
      return !!e.draw;
    case 'thorn':
      return !!e.guard;
    case 'plume':
      return (e.times ?? 0) > 1;
    case 'seed':
      return !!(e.mark || e.weaken);
    case 'pin':
    case 'whistle':
    case 'lens':
      return !!e.hit;
    default:
      return bondedBird(id) === card.bird;
  }
}
// All surfaces (hand, encyclopedia, upgrade preview and combat) use these numbers.
export function empowered(card: Card, gear: readonly Keepsake[]) {
  const base = cardInfo(card);
  const e = { ...base.effect };
  const ids: Keepsake[] = [];
  for (const id of gear) {
    if (!relicEffect(id, card) || !('gain' in keepsakes[id])) continue;
    ids.push(id);
    const relic = keepsakes[id];
    if ('boost' in relic) {
      const bonus = relic.boost;
      for (const k of ['guard', 'power', 'draw', 'focus', 'thorns', 'mark', 'heal', 'weaken'] as const)
        if (bonus[k]) e[k] = (e[k] ?? 0) + bonus[k];
    }
    switch (id) {
      case 'moon':
        e.mark = 2;
        break;
      case 'bell':
      case 'dew':
        e.focus = 1;
        break;
      case 'river':
        e.draw = 1;
        e.mark = 1;
        break;
      case 'pine':
      case 'tail':
        e.times = (e.times ?? 1) + 1;
        break;
      case 'lamp':
        e.weaken = 1;
        break;
      case 'crown':
        e.hit = e.hit! + 6;
        break;
      case 'nest':
        e.guard = 5;
        break;
      case 'leaf':
        e.thorns = (e.thorns ?? 0) + 6;
        break;
      case 'wing':
        e.hit = e.hit! + 4;
        e.pierce = true;
        break;
      case 'chorus':
        e.power = (e.power ?? 0) + 1;
        break;
      case 'thorn':
        e.thorns = (e.thorns ?? 0) + 3;
        break;
      case 'plume':
        e.hit = e.hit! + 2;
        break;
      case 'seed':
        e.heal = (e.heal ?? 0) + 2;
        break;
    }
  }
  const desc =
    card.bird >= 150
      ? base.desc
      : base.effect.echo && gear.includes('echo')
        ? '成功模仿后，标记 2 层'
        : describe(e);
  return { ...base, effect: e, desc, ids };
}
const statNames = {
  hit: '打击',
  times: '段数',
  guard: '护盾',
  heal: '恢复',
  draw: '抽牌',
  mark: '标记',
  weaken: '虚弱',
  vigor: '本场每击',
  power: '本回合每击',
  focus: '获得行动',
  thorns: '反击',
  finisher: '半血加伤',
} as const;
export function upgradeChanges(bird: number, gear: readonly Keepsake[] = []) {
  const a = empowered(plain(bird), gear),
    b = empowered({ bird, plus: true }, gear);
  const changes: string[] = [];
  if (a.cost !== b.cost) changes.push('费用 ' + a.cost + ' → ' + b.cost);
  for (const k of Object.keys(statNames) as (keyof typeof statNames)[]) {
    const from = a.effect[k] ?? 0,
      to = b.effect[k] ?? 0;
    if (from !== to) changes.push(statNames[k] + ' ' + from + ' → ' + to);
  }
  if (bird >= 150 && a.desc !== b.desc) return [a.desc + ' → ' + b.desc];
  return changes;
}

export type Intent = 'snare' | 'raid' | 'bait' | 'hide' | 'flare' | 'rush' | 'wind' | 'watch';
export type Rival = { name: string; art: number; bio: string; pattern: readonly Intent[] };
export const rivals: Rival[] = [
  { name: '架笼人', art: 3, bio: '林间树下出现了捕鸟笼。', pattern: ['snare', 'hide', 'raid'] },
  { name: '掏巢人', art: 6, bio: '有人试图带走巢中的鸟蛋。', pattern: ['rush', 'watch', 'raid', 'snare'] },
  {
    name: '非法诱拍客',
    art: 4,
    bio: '他用诱饵干扰水鸟觅食，企图拍摄特写。',
    pattern: ['bait', 'raid', 'flare', 'snare'],
  },
  {
    name: '运鸟团伙',
    art: 11,
    bio: '运送野鸟的木箱已经装车。',
    pattern: ['hide', 'rush', 'snare', 'raid'],
  },
  { name: '盗猎贩子', art: 8, bio: '盗卖野鸟的交易即将开始。', pattern: ['wind', 'raid', 'hide', 'rush'] },
  {
    name: '干扰录音者',
    art: 9,
    bio: '违规播放鸟鸣的音箱惊扰了繁殖地。',
    pattern: ['flare', 'snare', 'wind', 'raid'],
  },
  {
    name: '违规投饵者',
    art: 7,
    bio: '这群人正在用诱饵引鸟靠近镜头。',
    pattern: ['bait', 'rush', 'hide', 'raid'],
  },
  {
    name: '诱拍团伙头目',
    art: 10,
    bio: '诱拍团伙围住了林间鸟巢。',
    pattern: ['bait', 'flare', 'rush', 'wind', 'raid'],
  },
  {
    name: '盗猎团首脑',
    art: 5,
    bio: '最后一张大网挡住了候鸟的归途。',
    pattern: ['snare', 'rush', 'hide', 'wind', 'raid'],
  },
];
export const areas = [
  { name: '月影芦荡', art: 'shore', boss: 4, pool: [0, 1, 2, 3] },
  { name: '枫谷鸟林', art: 'maple', boss: 7, pool: [1, 2, 5, 6] },
  { name: '湖湾营地', art: 'camp', boss: 8, pool: [0, 3, 5, 6] },
] as const;
