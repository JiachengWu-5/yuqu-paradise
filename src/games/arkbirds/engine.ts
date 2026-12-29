export type Dir = 0 | 1 | 2 | 3; // 0: right, 1: down, 2: left, 3: up
export type TileKind = '.' | 'H' | '~' | 'R' | 'B' | '#';
export type OpClass = '先锋' | '近卫' | '重装' | '狙击' | '术师' | '医疗' | '特种';
export type DmgType = 'phys' | 'arts' | 'heal' | 'buff';
export type RangeMode = 'standard' | 'reach' | 'wide';

export interface RangeModeDef {
  id: RangeMode;
  name: string;
  short: string;
  desc: string;
  atkMult: number;
  spdMult: number;
}

export const RANGE_MODES: Record<RangeMode, RangeModeDef> = {
  standard: { id: 'standard', name: '标准扇区', short: '标准', desc: '均衡覆盖与标准攻速（攻击 100%）', atkMult: 1.0, spdMult: 1.0 },
  reach: { id: 'reach', name: '远距延伸', short: '远距', desc: '向前额外延伸射程，精准点射（攻击 +8%，间隔 +12%）', atkMult: 1.08, spdMult: 1 / 1.12 },
  wide: { id: 'wide', name: '广域环卫', short: '广域', desc: '扩展侧翼与身后守护格，兼顾多路（攻击 −8%）', atkMult: 0.92, spdMult: 1.0 },
};

export interface OperatorDef {
  id: string;
  birdId: number;
  name: string;
  cls: OpClass;
  roleTag: string;
  traitDesc: string;
  place: 'ground' | 'high' | 'both';
  cost: number;
  block: number;
  redeploy: number;
  hp: number;
  atk: number;
  def: number;
  res: number;
  interval: number;
  dmgType: DmgType;
  range: readonly (readonly [number, number])[]; // relative [dx, dy] facing RIGHT
  targets?: number;
  antiAir?: boolean;
  splash?: boolean;
  slow?: boolean;
  push?: number;
  pull?: number;
  auraAtkSpd?: number;
  skillSp: number;
  skillName: string;
  skillDesc: string;
  skill2Name: string;
  skill2Desc: string;
}

const R_MELEE = [[0, 0], [1, 0]] as const;
const R_LORD = [[0, 0], [1, 0], [2, 0], [1, -1], [1, 1]] as const;
const R_SNIPER = [[0, 0], [1, 0], [2, 0], [3, 0], [1, -1], [2, -1], [3, -1], [1, 1], [2, 1], [3, 1]] as const;
const R_HEAVY_SNIPER = [[1, 0], [2, 0], [3, 0], [4, 0], [2, -1], [3, -1], [4, -1], [2, 1], [3, 1], [4, 1]] as const;
const R_CASTER = [[0, 0], [1, 0], [2, 0], [3, 0], [0, -1], [1, -1], [2, -1], [0, 1], [1, 1], [2, 1]] as const;
const R_PUSH = [[0, 0], [1, 0], [2, 0]] as const;
const R_PULL = [[1, 0], [2, 0], [3, 0]] as const;
const R_AURA = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export const OPERATORS: readonly OperatorDef[] = [
  { id: 'kingfisher', birdId: 3, name: '普通翠鸟', cls: '先锋', roleTag: '回费挡2', traitDesc: '地面先锋 · 阻挡2敌，技能立即回复部署费用', place: 'ground', cost: 10, block: 2, redeploy: 35, hp: 1150, atk: 240, def: 210, res: 0, interval: 1.05, dmgType: 'phys', range: R_MELEE, skillSp: 16, skillName: '掠水回费', skillDesc: '立即+8费用', skill2Name: '破浪冲锋', skill2Desc: '+12费用并破甲斩' },
  { id: 'swallow', birdId: 9, name: '家燕', cls: '先锋', roleTag: '撤退全返', traitDesc: '地面先锋 · 撤退返还100%费用，高机动开局', place: 'ground', cost: 9, block: 1, redeploy: 25, hp: 980, atk: 290, def: 160, res: 0, interval: 0.9, dmgType: 'phys', range: R_MELEE, skillSp: 14, skillName: '轻燕突袭', skillDesc: '攻速+40% 6s', skill2Name: '双燕返航', skill2Desc: '+10费用 攻速+60%' },
  { id: 'kite', birdId: 11, name: '黑翅鸢', cls: '近卫', roleTag: '单挑破杀', traitDesc: '地面近卫 · 高额单发物理爆发，专切精英盗猎', place: 'ground', cost: 17, block: 1, redeploy: 40, hp: 1850, atk: 540, def: 220, res: 0, interval: 1.3, dmgType: 'phys', range: R_MELEE, skillSp: 12, skillName: '俯冲强击', skillDesc: '斩出240%高伤', skill2Name: '绝杀锁喉', skill2Desc: '无视护甲320%斩' },
  { id: 'woodpecker', birdId: 4, name: '大斑啄木鸟', cls: '近卫', roleTag: '高频连击', traitDesc: '地面近卫 · 超快攻速阻挡2敌，擅长清理杂兵', place: 'ground', cost: 18, block: 2, redeploy: 42, hp: 1650, atk: 250, def: 240, res: 0, interval: 0.65, dmgType: 'phys', range: R_MELEE, skillSp: 15, skillName: '急鼓连啄', skillDesc: '连击4次并眩晕', skill2Name: '震木风暴', skill2Desc: '8s内攻速翻倍' },
  { id: 'swamphen', birdId: 29, name: '紫水鸡', cls: '近卫', roleTag: '领主对空', traitDesc: '地面领主 · 远程挥击且可对空拦截无人机', place: 'ground', cost: 16, block: 2, redeploy: 40, hp: 1580, atk: 340, def: 250, res: 10, interval: 1.2, dmgType: 'phys', range: R_LORD, antiAir: true, skillSp: 18, skillName: '踏莲远击', skillDesc: '攻击+50% 8s', skill2Name: '水月连刃', skill2Desc: '打2目标 攻防+60%' },
  { id: 'penguin', birdId: 54, name: '帝企鹅', cls: '重装', roleTag: '挡3铁壁', traitDesc: '地面重装 · 极高血量与物防，正面扛住重甲兵', place: 'ground', cost: 20, block: 3, redeploy: 45, hp: 2950, atk: 240, def: 540, res: 10, interval: 1.2, dmgType: 'phys', range: R_MELEE, skillSp: 18, skillName: '冰甲固守', skillDesc: '防御+70% 10s', skill2Name: '绝对零盾', skill2Desc: '阻挡4 防+100%' },
  { id: 'heron', birdId: 0, name: '夜鹭', cls: '重装', roleTag: '奶盾护阵', traitDesc: '地面重装 · 高法抗阻挡3敌，技能治疗周围友军', place: 'ground', cost: 19, block: 3, redeploy: 45, hp: 2450, atk: 290, def: 420, res: 15, interval: 1.3, dmgType: 'phys', range: R_MELEE, skillSp: 14, skillName: '守滩急救', skillDesc: '治疗周围友军600', skill2Name: '月潭庇护', skill2Desc: '群奶1000+加防' },
  { id: 'kestrel', birdId: 62, name: '红隼', cls: '狙击', roleTag: '对空速狙', traitDesc: '高台狙击 · 优先锁定空中无人机，高攻速输出', place: 'high', cost: 12, block: 0, redeploy: 35, hp: 820, atk: 310, def: 110, res: 0, interval: 0.9, dmgType: 'phys', range: R_SNIPER, antiAir: true, skillSp: 16, skillName: '疾风速射', skillDesc: '攻速+65% 8s', skill2Name: '羽箭暴雨', skill2Desc: '双连射 攻+35%' },
  { id: 'eagle', birdId: 63, name: '金雕', cls: '狙击', roleTag: '远距重狙', traitDesc: '高台狙击 · 超远射程与超高单发破甲，专打重甲/首脑', place: 'high', cost: 22, block: 0, redeploy: 45, hp: 1080, atk: 760, def: 140, res: 0, interval: 2.0, dmgType: 'phys', range: R_HEAVY_SNIPER, antiAir: true, skillSp: 15, skillName: '穿甲重狙', skillDesc: '一发260%破甲', skill2Name: '苍穹裁决', skill2Desc: '360%真伤轰杀' },
  { id: 'owl', birdId: 5, name: '领角鸮', cls: '术师', roleTag: '单法破盾', traitDesc: '高台术师 · 造成无视物防的法术伤害，克制重甲', place: 'high', cost: 17, block: 0, redeploy: 40, hp: 900, atk: 420, def: 90, res: 20, interval: 1.45, dmgType: 'arts', range: R_CASTER, antiAir: true, skillSp: 16, skillName: '夜视法弹', skillDesc: '法伤+60% 8s', skill2Name: '无声穿影', skill2Desc: '法伤+95% 减速' },
  { id: 'snowowl', birdId: 19, name: '雪鸮', cls: '术师', roleTag: '群法减速', traitDesc: '高台术师 · 范围法术溅射并减速敌群，防线控场核心', place: 'high', cost: 24, block: 0, redeploy: 48, hp: 1020, atk: 440, def: 100, res: 20, interval: 2.1, dmgType: 'arts', range: R_CASTER, antiAir: true, splash: true, slow: true, skillSp: 20, skillName: '寒雾群法', skillDesc: '群法减速55% 8s', skill2Name: '凛冬降临', skill2Desc: '大爆法伤+冰冻' },
  { id: 'blackbird', birdId: 24, name: '乌鸫', cls: '术师', roleTag: '标记易伤', traitDesc: '高台术师 · 命中为敌人施加 +30% 易伤标记', place: 'high', cost: 15, block: 0, redeploy: 38, hp: 880, atk: 270, def: 95, res: 15, interval: 1.25, dmgType: 'arts', range: R_CASTER, antiAir: true, skillSp: 14, skillName: '鸣哨标记', skillDesc: '范围敌易伤+30%', skill2Name: '惊散协奏', skill2Desc: '全范围法爆900' },
  { id: 'egret', birdId: 6, name: '白鹭', cls: '医疗', roleTag: '高量单奶', traitDesc: '高台医疗 · 为范围内生命比例最低友军提供高额治疗', place: 'high', cost: 15, block: 0, redeploy: 40, hp: 920, atk: 340, def: 90, res: 10, interval: 1.8, dmgType: 'heal', range: R_CASTER, skillSp: 14, skillName: '春水单奶', skillDesc: '治疗量+70% 8s', skill2Name: '羽幕守护', skill2Desc: '群奶并提防+150' },
  { id: 'flamingo', birdId: 21, name: '大红鹳', cls: '医疗', roleTag: '三体群奶', traitDesc: '高台医疗 · 同时治疗范围内最多 3 名受伤友军', place: 'high', cost: 20, block: 0, redeploy: 45, hp: 980, atk: 245, def: 90, res: 15, interval: 2.0, dmgType: 'heal', range: R_CASTER, targets: 3, skillSp: 16, skillName: '丹霞群奶', skillDesc: '同时奶4名+55%', skill2Name: '晨曦绽放', skill2Desc: '全队急回1200' },
  { id: 'myna', birdId: 2, name: '八哥', cls: '特种', roleTag: '快活空降', traitDesc: '地面特种 · 极短再部署(12s)且落地即满技力', place: 'ground', cost: 8, block: 1, redeploy: 12, hp: 1050, atk: 360, def: 210, res: 0, interval: 0.9, dmgType: 'phys', range: R_MELEE, skillSp: 8, skillName: '速切空降', skillDesc: '落地5s攻+55%', skill2Name: '拟声爆发', skill2Desc: '即爆范围750' },
  { id: 'hoopoe', birdId: 7, name: '戴胜', cls: '特种', roleTag: '强推地形杀', traitDesc: '地面特种 · 技能将前方敌人猛推2格，推入深潭(~)直接秒杀！', place: 'ground', cost: 16, block: 2, redeploy: 38, hp: 1420, atk: 350, def: 240, res: 0, interval: 1.35, dmgType: 'phys', range: R_PUSH, push: 2, skillSp: 10, skillName: '强风推击', skillDesc: '推开前方敌2格!', skill2Name: '飓风清场', skill2Desc: '强推2.5格入潭' },
  { id: 'pelican', birdId: 53, name: '大白鹈鹕', cls: '特种', roleTag: '强拉入潭', traitDesc: '水陆高台皆可 · 技能将远处敌人拉近2格坠入深潭(~)！', place: 'both', cost: 13, block: 2, redeploy: 36, hp: 1350, atk: 330, def: 190, res: 0, interval: 1.5, dmgType: 'phys', range: R_PULL, pull: 2, skillSp: 9, skillName: '兜网钩索', skillDesc: '拉近敌2格入潭!', skill2Name: '巨喙连牵', skill2Desc: '双目标强拉眩晕' },
  { id: 'bulbul', birdId: 1, name: '红耳鹎', cls: '特种', roleTag: '攻速光环', traitDesc: '高台辅助 · 为射程内友军持续提供 +25% 攻速光环', place: 'high', cost: 14, block: 0, redeploy: 38, hp: 900, atk: 120, def: 90, res: 15, interval: 1.2, dmgType: 'buff', range: R_AURA, auraAtkSpd: 0.25, skillSp: 18, skillName: '欢鸣加速', skillDesc: '光环攻速+45% 8s', skill2Name: '林间狂想', skill2Desc: '全员回技力+加速' },
];

export const OP_MAP = Object.fromEntries(OPERATORS.map((o) => [o.id, o])) as Record<string, OperatorDef>;

export interface ArkEnemyInfo {
  kind: ArkEnemyKind;
  name: string;
  tag: string;
  stats: string;
  desc: string;
  counter: string;
}

export const ARK_ENEMY_INFO: readonly ArkEnemyInfo[] = [
  { kind: 'thief', name: '林间盗猎客', tag: '地面', stats: 'HP 1200 · 防 120', desc: '基础近战敌人，沿虚线推进。', counter: '先锋/近卫阻挡即可清理' },
  { kind: 'runner', name: '轻装偷猎徒', tag: '高速', stats: 'HP 820 · 移速快', desc: '移速极快，易突破薄弱防线。', counter: '提前部署重装阻挡或减速' },
  { kind: 'armored', name: '铁甲护网兵', tag: '重甲', stats: 'HP 2900 · 防 520', desc: '高物防重甲单位，物理普攻刮痧。', counter: '领角鸮/雪鸮法伤，或戴胜/鹈鹕推拉落水！' },
  { kind: 'drone', name: '巡林无人机', tag: '空中', stats: 'HP 1050 · 飞行远程', desc: '无视阻挡并远程袭击最后部署的干员。', counter: '红隼/金雕/紫水鸡优先对空拦截' },
  { kind: 'caster', name: '干扰波术手', tag: '远程', stats: 'HP 1450 · 法抗 35', desc: '高法抗远程敌人，持续压制高台血量。', counter: '八哥快活空降切后排或医疗续航' },
  { kind: 'boss', name: '盗猎总督', tag: '首脑', stats: 'HP 14500 · 免疫推拉', desc: '高甲高法抗远程首脑，漏过扣除 3 点生命。', counter: '乌鸫标记 + 帝企鹅扛伤 + 金雕轰杀' },
];

export function rotateOffset(dx: number, dy: number, dir: Dir): [number, number] {
  if (dir === 0) return [dx, dy];
  if (dir === 1) return [dy === 0 ? 0 : -dy, dx];
  if (dir === 2) return [dx === 0 ? 0 : -dx, dy === 0 ? 0 : -dy];
  return [dy, dx === 0 ? 0 : -dx];
}

export function computeRangeCells(
  defId: string,
  col: number,
  row: number,
  dir: Dir,
  rangeMode: RangeMode = 'standard',
): [number, number][] {
  const def = OP_MAP[defId];
  const base: [number, number][] = def.range.map(([dx, dy]) => [dx, dy]);
  const seen = new Set<string>(base.map(([x, y]) => `${x},${y}`));
  const add = (dx: number, dy: number) => {
    const key = `${dx},${dy}`;
    if (!seen.has(key)) {
      seen.add(key);
      base.push([dx, dy]);
    }
  };
  if (rangeMode === 'reach') {
    const maxDx = Math.max(...base.map(([x]) => x));
    add(maxDx + 1, 0);
    if (maxDx >= 2) add(maxDx + 1, -1), add(maxDx + 1, 1);
  } else if (rangeMode === 'wide') {
    add(0, -1);
    add(0, 1);
    add(-1, 0);
    if (def.place === 'high') {
      add(1, -2);
      add(1, 2);
    }
  }
  return base.map(([dx, dy]) => {
    const [rx, ry] = rotateOffset(dx, dy, dir);
    return [col + rx, row + ry];
  });
}

export type ArkEnemyKind = 'thief' | 'armored' | 'drone' | 'caster' | 'runner' | 'boss';

export interface ArkWave {
  at: number;
  pathIdx: number;
  kind: ArkEnemyKind;
  count: number;
  gap: number;
}

export interface ArkMapDef {
  index: number;
  name: string;
  chapter: string;
  bg: string;
  hint: string;
  challengeNote: string;
  life: number;
  startDp: number;
  grid: readonly string[]; // 6 rows x 10 cols
  paths: readonly (readonly (readonly [number, number])[])[]; // [col, row]
  waves: ArkWave[];
  annihilation?: boolean;
}

const makeWaves = (specs: [number, number, ArkEnemyKind, number, number][]): ArkWave[] =>
  specs.map(([at, pathIdx, kind, count, gap]) => ({ at, pathIdx, kind, count, gap }));

export const ARK_MAPS: readonly ArkMapDef[] = [
  {
    index: 0,
    name: '1-1 月影浅滩',
    chapter: '第一章',
    bg: 'field-shore',
    hint: '先锋产费 · 狙击高台 · 重装阻挡',
    challengeNote: '突袭：敌人生命+25%',
    life: 6,
    startDp: 14,
    grid: [
      '####HH####',
      'R..H..H..B',
      '###.##.###',
      '###H..H###',
      'R..H..H..B',
      '####HH####',
    ],
    paths: [
      [[0, 1], [3, 1], [4, 1], [6, 1], [9, 1]],
      [[0, 4], [3, 4], [4, 4], [6, 4], [9, 4]],
    ],
    waves: makeWaves([
      [2, 0, 'thief', 3, 2.6],
      [7, 1, 'thief', 3, 2.5],
      [15, 0, 'runner', 4, 1.8],
      [22, 1, 'armored', 2, 3.2],
      [30, 0, 'thief', 4, 2.0],
      [34, 1, 'armored', 2, 3.0],
    ]),
  },
  {
    index: 1,
    name: '2-1 断桥深潭',
    chapter: '第二章',
    bg: 'lotus',
    hint: '用戴胜推或鹈鹕拉，把重甲推进深潭(~)秒杀!',
    challengeNote: '突袭：费用回复慢20%',
    life: 5,
    startDp: 18,
    grid: [
      '###HHH####',
      'R....~~..B',
      '##H..~~H##',
      '##H..~~H##',
      'R....~~..B',
      '###HHH####',
    ],
    paths: [
      [[0, 1], [4, 1], [4, 4], [9, 4]],
      [[0, 4], [4, 4], [4, 1], [9, 1]],
    ],
    waves: makeWaves([
      [2, 0, 'thief', 4, 2.2],
      [8, 1, 'armored', 3, 3.0],
      [16, 0, 'armored', 4, 2.6],
      [24, 1, 'runner', 5, 1.5],
      [30, 0, 'armored', 4, 2.4],
    ]),
  },
  {
    index: 2,
    name: '3-1 无人机峡谷',
    chapter: '第三章',
    bg: 'canopy',
    hint: '红隼/金雕优先对空，八哥快活切后排',
    challengeNote: '突袭：敌人攻击+25%',
    life: 5,
    startDp: 16,
    grid: [
      '##HH##HH##',
      'R...HH...B',
      '##H....H##',
      '##H..H.H##',
      'R........B',
      '##HH##HH##',
    ],
    paths: [
      [[0, 1], [2, 1], [2, 2], [7, 2], [7, 1], [9, 1]],
      [[0, 4], [9, 4]],
    ],
    waves: makeWaves([
      [2, 0, 'drone', 4, 2.0],
      [6, 1, 'thief', 4, 2.2],
      [14, 0, 'drone', 5, 1.6],
      [20, 1, 'caster', 3, 3.0],
      [28, 0, 'armored', 3, 2.8],
      [34, 1, 'drone', 5, 1.4],
    ]),
  },
  {
    index: 3,
    name: '4-1 首脑终战',
    chapter: '终章',
    bg: 'field-maple',
    hint: '高法抗+双路重压，配合乌鸫标记与雪鸮控场',
    challengeNote: '突袭：首脑生命+30%',
    life: 6,
    startDp: 22,
    grid: [
      '##HHHHHH##',
      'R..H..H..B',
      '##......##',
      '##.H~~H.##',
      'R........B',
      '##HHHHHH##',
    ],
    paths: [
      [[0, 1], [2, 1], [2, 2], [7, 2], [7, 1], [9, 1]],
      [[0, 4], [9, 4]],
    ],
    waves: makeWaves([
      [2, 0, 'thief', 4, 2.0],
      [6, 1, 'runner', 5, 1.5],
      [14, 0, 'armored', 4, 2.6],
      [18, 1, 'caster', 3, 2.8],
      [26, 0, 'drone', 4, 1.8],
      [32, 0, 'boss', 1, 1.0],
      [34, 1, 'armored', 3, 2.6],
    ]),
  },
  {
    index: 4,
    name: '湿地剿灭战',
    chapter: '持久篇',
    bg: 'field-camp',
    hint: '50 敌持久守卫，高星可解锁全员精英化!',
    challengeNote: '突袭：禁用1次撤退',
    life: 10,
    startDp: 20,
    annihilation: true,
    grid: [
      '##HH##HH##',
      'R...~~...B',
      '##H.~~.H##',
      '##H....H##',
      'R...HH...B',
      '##HH##HH##',
    ],
    paths: [
      [[0, 1], [3, 1], [3, 3], [6, 3], [6, 1], [9, 1]],
      [[0, 4], [3, 4], [3, 3], [6, 3], [6, 4], [9, 4]],
    ],
    waves: makeWaves([
      [2, 0, 'thief', 8, 1.8],
      [12, 1, 'runner', 8, 1.4],
      [24, 0, 'armored', 6, 2.4],
      [34, 1, 'drone', 8, 1.5],
      [48, 0, 'caster', 6, 2.2],
      [58, 1, 'armored', 6, 2.0],
      [68, 0, 'thief', 7, 1.5],
      [78, 1, 'boss', 1, 1.0],
    ]),
  },
];

export const MAP_COLS = 10;
export const MAP_ROWS = 6;

export interface PlacedOp {
  uid: number;
  defId: string;
  col: number;
  row: number;
  dir: Dir;
  rangeMode: RangeMode;
  hp: number;
  maxHp: number;
  sp: number;
  atkTimer: number;
  skillTimer: number;
  deployedAt: number;
  elite: boolean;
  hitFlash: number;
  stunPulse: number;
}

export interface ArkEnemy {
  uid: number;
  kind: ArkEnemyKind;
  pathIdx: number;
  seg: number;
  t: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  res: number;
  speed: number;
  flying: boolean;
  ranged: boolean;
  blockedBy: number | null;
  atkTimer: number;
  slowTimer: number;
  markTimer: number;
  stunTimer: number;
  hitFlash: number;
  drown?: boolean;
}

export interface ArkFloat {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ArkEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'shot' | 'ring' | 'splash';
}

export interface ArkState {
  map: ArkMapDef;
  challenge: boolean;
  dp: number;
  life: number;
  maxLife: number;
  elapsed: number;
  nextUid: number;
  ops: PlacedOp[];
  enemies: ArkEnemy[];
  floats: ArkFloat[];
  effects: ArkEffect[];
  redeployCd: Record<string, number>;
  waveSent: number[];
  totalEnemies: number;
  defeated: number;
  leaked: number;
  pits: number;
  score: number;
  status: 'playing' | 'won' | 'lost';
  autoSkill: boolean;
  eliteIds: string[];
  usedBirds: number[];
  waveOffset?: number;
}

export function createArkState(mapIndex: number, challenge = false, eliteIds: string[] = []): ArkState {
  const map = ARK_MAPS[Math.max(0, Math.min(ARK_MAPS.length - 1, mapIndex))];
  const totalEnemies = map.waves.reduce((sum, w) => sum + w.count, 0);
  return {
    map,
    challenge,
    dp: map.startDp,
    life: map.life,
    maxLife: map.life,
    elapsed: 0,
    nextUid: 1,
    ops: [],
    enemies: [],
    floats: [],
    effects: [],
    redeployCd: {},
    waveSent: map.waves.map(() => 0),
    totalEnemies,
    defeated: 0,
    leaked: 0,
    pits: 0,
    score: 0,
    status: 'playing',
    autoSkill: false,
    eliteIds: eliteIds.slice(),
    usedBirds: [],
    waveOffset: 0,
  };
}

export function tileAt(map: ArkMapDef, col: number, row: number): TileKind {
  if (row < 0 || row >= MAP_ROWS || col < 0 || col >= MAP_COLS) return '#';
  return (map.grid[row][col] as TileKind) ?? '#';
}

export function rushNextWave(state: ArkState): boolean {
  if (state.status !== 'playing') return false;
  const offset = state.waveOffset ?? 0;
  let earliestDue = Infinity;
  for (let i = 0; i < state.map.waves.length; i++) {
    const w = state.map.waves[i];
    if (state.waveSent[i] >= w.count) continue;
    const due = w.at + state.waveSent[i] * w.gap - offset;
    if (due < earliestDue) earliestDue = due;
  }
  if (!Number.isFinite(earliestDue) || earliestDue <= state.elapsed + 0.05) return false;
  const delta = earliestDue - state.elapsed;
  state.waveOffset = offset + delta;
  state.dp = Math.min(99, state.dp + 4);
  state.floats.push({ x: MAP_COLS / 2, y: 0.7, text: '迎敌 +4费!', color: '#ffe066', life: 0, maxLife: 1.0 });
  return true;
}

export function canRushWave(state: ArkState): boolean {
  if (state.status !== 'playing') return false;
  const offset = state.waveOffset ?? 0;
  for (let i = 0; i < state.map.waves.length; i++) {
    const w = state.map.waves[i];
    if (state.waveSent[i] >= w.count) continue;
    const due = w.at + state.waveSent[i] * w.gap - offset;
    if (due > state.elapsed + 0.05) return true;
  }
  return false;
}

export function canDeploy(state: ArkState, defId: string, col: number, row: number): boolean {
  const def = OP_MAP[defId];
  if (!def) return false;
  if (state.dp < def.cost) return false;
  if ((state.redeployCd[defId] ?? 0) > 0) return false;
  if (state.ops.some((o) => o.defId === defId)) return false;
  if (state.ops.some((o) => o.col === col && o.row === row)) return false;
  return opFits(state, def, col, row);
}
function opFits(state:ArkState,def:(typeof OPERATORS)[number],col:number,row:number){
  if(!Number.isInteger(col)||!Number.isInteger(row))return false;
  const tile = tileAt(state.map, col, row);
  if (tile === 'H') return def.place === 'high' || def.place === 'both';
  if (tile === '.') return def.place === 'ground' || def.place === 'both';
  return false;
}

// A tactical move changes the square, never the operator's HP, SP or ability clocks.
export function canMoveOp(state:ArkState,uid:number,col:number,row:number){
  const op=state.ops.find(o=>o.uid===uid);
  return state.status==='playing' && !!op && !state.ops.some(o=>o.col===col&&o.row===row) &&
    opFits(state,OP_MAP[op.defId],col,row);
}
function deploymentRipple(state: ArkState, op: { col: number; row: number }) {
  state.effects.push({
    x1: op.col + 0.5,
    y1: op.row + 0.5,
    x2: op.col + 0.5,
    y2: op.row + 0.5,
    color: '#ffe073',
    life: 0,
    maxLife: 0.35,
    kind: 'ring',
  });
}

export function moveOp(state:ArkState,uid:number,col:number,row:number){
  if(!canMoveOp(state,uid,col,row))return false;
  const op=state.ops.find(o=>o.uid===uid)!;
  for(const foe of state.enemies)if(foe.blockedBy===uid)foe.blockedBy=null;
  op.col=col;op.row=row;
  deploymentRipple(state, op);
  return true;
}

export function deployOp(
  state: ArkState,
  defId: string,
  col: number,
  row: number,
  dir: Dir,
  rangeMode: RangeMode = 'standard',
): PlacedOp | null {
  if (state.status !== 'playing' || !canDeploy(state, defId, col, row)) return null;
  const def = OP_MAP[defId];
  const elite = state.eliteIds.includes(defId);
  const mult = elite ? 1.18 : 1;
  state.dp -= def.cost;
  const op: PlacedOp = {
    uid: state.nextUid++,
    defId,
    col,
    row,
    dir,
    rangeMode,
    hp: Math.round(def.hp * mult),
    maxHp: Math.round(def.hp * mult),
    sp: defId === 'myna' ? def.skillSp : Math.round(def.skillSp * 0.45),
    atkTimer: 0.25,
    skillTimer: 0,
    deployedAt: state.elapsed,
    elite,
    hitFlash: 0,
    stunPulse: 0,
  };
  state.ops.push(op);
  deploymentRipple(state, op);
  if (!state.usedBirds.includes(def.birdId)) state.usedBirds.push(def.birdId);
  return op;
}

export function configureOpRange(state: ArkState, uid: number, dir: Dir, rangeMode: RangeMode): boolean {
  const op = state.ops.find((o) => o.uid === uid);
  if (!op) return false;
  op.dir = dir;
  op.rangeMode = rangeMode;
  deploymentRipple(state, op);
  return true;
}

export function retreatOp(state: ArkState, uid: number): boolean {
  const idx = state.ops.findIndex((o) => o.uid === uid);
  if (idx < 0) return false;
  const [op] = state.ops.splice(idx, 1);
  const def = OP_MAP[op.defId];
  state.dp = Math.min(99, state.dp + Math.round(def.cost * (def.id === 'swallow' ? 1 : 0.5)));
  state.redeployCd[op.defId] = def.redeploy;
  for (const e of state.enemies) if (e.blockedBy === op.uid) e.blockedBy = null;
  return true;
}

export function triggerOpSkill(state: ArkState, uid: number): boolean {
  const op = state.ops.find((o) => o.uid === uid);
  if (!op) return false;
  const def = OP_MAP[op.defId];
  if (op.sp < def.skillSp) return false;
  op.sp = 0;
  op.skillTimer = 8;
  state.effects.push({ x1: op.col + 0.5, y1: op.row + 0.5, x2: op.col + 0.5, y2: op.row + 0.5, color: '#ffe066', life: 0, maxLife: 0.5, kind: 'ring' });
  state.floats.push({ x: op.col + 0.5, y: op.row + 0.1, text: op.elite ? def.skill2Name : def.skillName, color: '#ffe57f', life: 0, maxLife: 0.9 });

  if (def.id === 'kingfisher') state.dp = Math.min(99, state.dp + (op.elite ? 12 : 8));
  else if (def.id === 'swallow' && op.elite) state.dp = Math.min(99, state.dp + 10);
  else if (def.id === 'heron') {
    for (const a of state.ops) {
      if (Math.abs(a.col - op.col) <= 1 && Math.abs(a.row - op.row) <= 1) {
        a.hp = Math.min(a.maxHp, a.hp + (op.elite ? 1000 : 600));
      }
    }
  } else if (def.id === 'flamingo' && op.elite) {
    for (const a of state.ops) a.hp = Math.min(a.maxHp, a.hp + 1200);
  } else if (def.id === 'bulbul' && op.elite) {
    for (const a of state.ops) a.sp = Math.min(OP_MAP[a.defId].skillSp, a.sp + 6);
  } else if (def.id === 'blackbird' && op.elite) {
    const tiles = opRange(op);
    for (const e of state.enemies) {
      if (inTiles(tiles, e.x, e.y)) damageEnemy(state, e, 900, 'arts');
    }
  } else if (def.push || def.pull) {
    const tiles = opRange(op);
    const hitList = state.enemies.filter((e) => e.hp > 0 && !e.flying && inTiles(tiles, e.x, e.y)).slice(0, def.pull && op.elite ? 2 : 1);
    for (const e of hitList) displaceEnemy(state, e, op, def.push ? (op.elite ? 2.4 : 2.0) : -(op.elite ? 2.2 : 1.8));
  } else if (def.id === 'myna' && op.elite) {
    for (const e of state.enemies) {
      if (Math.hypot(e.x - (op.col + 0.5), e.y - (op.row + 0.5)) < 1.8) damageEnemy(state, e, 750, 'phys');
    }
  }
  return true;
}

export function opRange(op: PlacedOp): [number, number][] {
  return computeRangeCells(op.defId, op.col, op.row, op.dir, op.rangeMode ?? 'standard');
}

function inTiles(tiles: [number, number][], x: number, y: number): boolean {
  const c = Math.floor(x);
  const r = Math.floor(y);
  return tiles.some(([tc, tr]) => tc === c && tr === r);
}

function spawnArkEnemy(state: ArkState, kind: ArkEnemyKind, pathIdx: number) {
  const hpMult = state.challenge && state.map.index === 0 ? 1.25 : 1;
  const atkMult = state.challenge && state.map.index === 2 ? 1.25 : 1;
  const bossMult = state.challenge && state.map.index === 3 ? 1.3 : 1;
  const table: Record<ArkEnemyKind, { hp: number; atk: number; def: number; res: number; speed: number; flying?: boolean; ranged?: boolean }> = {
    thief: { hp: 1200, atk: 240, def: 120, res: 0, speed: 0.72 },
    runner: { hp: 820, atk: 210, def: 60, res: 0, speed: 1.22 },
    armored: { hp: 2900, atk: 420, def: 520, res: 0, speed: 0.45 },
    drone: { hp: 1050, atk: 260, def: 90, res: 0, speed: 0.85, flying: true, ranged: true },
    caster: { hp: 1450, atk: 340, def: 110, res: 35, speed: 0.52, ranged: true },
    boss: { hp: 14500 * bossMult, atk: 680, def: 560, res: 30, speed: 0.34, ranged: true },
  };
  const t = table[kind];
  const [sx, sy] = state.map.paths[pathIdx][0];
  state.enemies.push({
    uid: state.nextUid++,
    kind,
    pathIdx,
    seg: 0,
    t: 0,
    x: sx + 0.5,
    y: sy + 0.5,
    hp: Math.round(t.hp * hpMult),
    maxHp: Math.round(t.hp * hpMult),
    atk: Math.round(t.atk * atkMult),
    def: t.def,
    res: t.res,
    speed: t.speed,
    flying: !!t.flying,
    ranged: !!t.ranged,
    blockedBy: null,
    atkTimer: 1.2,
    slowTimer: 0,
    markTimer: 0,
    stunTimer: 0,
    hitFlash: 0,
  });
}

function damageEnemy(state: ArkState, e: ArkEnemy, raw: number, type: 'phys' | 'arts') {
  if (e.hp <= 0) return;
  const vuln = e.markTimer > 0 ? 1.3 : 1;
  const dmg =
    type === 'arts'
      ? Math.max(raw * 0.05, raw * (1 - e.res / 100)) * vuln
      : Math.max(raw * 0.05, raw - e.def) * vuln;
  e.hp -= Math.round(dmg);
  e.hitFlash = 0.09;
  if (e.hp <= 0) {
    state.defeated++;
    const points=e.kind==='boss'?1500:e.kind==='armored'?150:80;
    state.score+=points;
    state.floats.push({x:Math.min(MAP_COLS-.52,Math.max(.52,e.x)),y:Math.max(.84,e.y-.22),text:'+'+points,color:'#ffdf81',life:0,maxLife:.8});
    for (const op of state.ops) if (e.blockedBy === op.uid) e.blockedBy = null;
  }
}

export function displaceEnemy(state: ArkState, e: ArkEnemy, op: PlacedOp, deltaTiles: number) {
  if (e.kind === 'boss') return;
  const [dx, dy] = rotateOffset(1, 0, op.dir);
  const nx = e.x + dx * deltaTiles;
  const ny = e.y + dy * deltaTiles;
  e.x = Math.max(0.2, Math.min(MAP_COLS - 0.2, nx));
  e.y = Math.max(0.2, Math.min(MAP_ROWS - 0.2, ny));
  e.stunTimer = 0.9;
  e.blockedBy = null;
  if (tileAt(state.map, Math.floor(e.x), Math.floor(e.y)) === '~') {
    e.hp = 0;
    e.drown = true;
    state.defeated++;
    state.pits++;
    state.score += 240;
    state.floats.push({ x: e.x, y: e.y - 0.2, text: '落水 +240', color: '#7ce8ff', life: 0, maxLife: 1.0 });
    state.effects.push({ x1: e.x, y1: e.y, x2: e.x, y2: e.y, color: '#6ae0ff', life: 0, maxLife: 0.5, kind: 'splash' });
  }
}

// Run the last burst and score text to completion in planning mode.
export function advanceArkFeedback(state: ArkState, dt: number) {
  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].life += dt;
    if (state.effects[i].life >= state.effects[i].maxLife) state.effects.splice(i, 1);
  }
  for (let i = state.floats.length - 1; i >= 0; i--) {
    state.floats[i].life += dt;
    state.floats[i].y -= 0.4 * dt;
    if (state.floats[i].life >= state.floats[i].maxLife) state.floats.splice(i, 1);
  }
}

export function stepArk(state: ArkState, dt: number) {
  if (state.status !== 'playing') return;
  state.elapsed += dt;
  const dpRate = state.challenge && state.map.index === 1 ? 0.8 : 1.0;
  state.dp = Math.min(99, state.dp + dpRate * dt);

  for (const k of Object.keys(state.redeployCd)) {
    state.redeployCd[k] = Math.max(0, state.redeployCd[k] - dt);
  }

  // Spawn waves
  const offset = state.waveOffset ?? 0;
  for (let i = 0; i < state.map.waves.length; i++) {
    const w = state.map.waves[i];
    if (state.waveSent[i] >= w.count) continue;
    const due = w.at + state.waveSent[i] * w.gap - offset;
    if (state.elapsed >= due) {
      spawnArkEnemy(state, w.kind, w.pathIdx);
      state.waveSent[i]++;
    }
  }

  // Operators act
  for (const op of state.ops) {
    const def = OP_MAP[op.defId];
    op.hitFlash = Math.max(0, op.hitFlash - dt);
    if (op.skillTimer > 0) op.skillTimer = Math.max(0, op.skillTimer - dt);
    else op.sp = Math.min(def.skillSp, op.sp + dt);
    if (state.autoSkill && op.sp >= def.skillSp) triggerOpSkill(state, op.uid);

    const rm = RANGE_MODES[op.rangeMode ?? 'standard'];
    const aura = state.ops.find(
      (a) => OP_MAP[a.defId].auraAtkSpd && inTiles(opRange(a), op.col, op.row),
    );
    const haste = aura ? (aura.skillTimer > 0 ? 0.45 : OP_MAP[aura.defId].auraAtkSpd!) : 0;
    const spd =
      (1 + haste + (op.skillTimer > 0 && (def.id === 'swallow' || def.id === 'kestrel' || def.id === 'woodpecker') ? 0.55 : 0)) *
      rm.spdMult;
    op.atkTimer -= dt * spd;
    if (op.atkTimer > 0) continue;

    const tiles = opRange(op);
    if (def.dmgType === 'heal') {
      const hurt = state.ops
        .filter((a) => a.hp < a.maxHp && inTiles(tiles, a.col + 0.5, a.row + 0.5))
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
        .slice(0, def.targets ?? 1);
      if (hurt.length > 0) {
        op.atkTimer = def.interval;
        const healAmt = Math.round(def.atk * rm.atkMult * (op.elite ? 1.18 : 1) * (op.skillTimer > 0 ? 1.6 : 1));
        for (const a of hurt) {
          a.hp = Math.min(a.maxHp, a.hp + healAmt);
          state.effects.push({ x1: op.col + 0.5, y1: op.row + 0.5, x2: a.col + 0.5, y2: a.row + 0.5, color: '#7dffcd', life: 0, maxLife: 0.22, kind: 'shot' });
        }
      }
      continue;
    }
    if (def.dmgType === 'buff') {
      op.atkTimer = def.interval;
      continue;
    }

    const targets = state.enemies
      .filter((e) => e.hp > 0 && (def.antiAir || !e.flying) && inTiles(tiles, e.x, e.y))
      .sort((a, b) => (def.antiAir ? Number(b.flying) - Number(a.flying) : 0) || b.seg - a.seg || b.t - a.t)
      .slice(0, op.skillTimer > 0 && def.id === 'swamphen' ? 2 : 1);
    if (targets.length > 0) {
      op.atkTimer = def.interval;
      const mult = (op.elite ? 1.18 : 1) * (op.skillTimer > 0 ? 1.45 : 1) * rm.atkMult;
      const rawAtk = def.atk * mult;
      for (const e of targets) {
        if (def.splash) {
          for (const other of state.enemies) {
            if (Math.hypot(other.x - e.x, other.y - e.y) <= 1.15) {
              damageEnemy(state, other, rawAtk, def.dmgType);
              if (def.slow) other.slowTimer = 2.6;
            }
          }
        } else {
          damageEnemy(state, e, rawAtk, def.dmgType);
          if (def.slow) e.slowTimer = 2.6;
          if (def.id === 'blackbird') e.markTimer = 4.0;
        }
        state.effects.push({
          x1: op.col + 0.5,
          y1: op.row + 0.5,
          x2: e.x,
          y2: e.y,
          color: def.dmgType === 'arts' ? '#c8a6ff' : '#ffe278',
          life: 0,
          maxLife: 0.16,
          kind: 'shot',
        });
      }
    }
  }

  // Enemies move along polyline paths & fight blockers / ranged aggro
  for (const e of state.enemies) {
    if (e.hp <= 0) continue;
    e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
    if (e.markTimer > 0) e.markTimer = Math.max(0, e.markTimer - dt);
    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      continue;
    }

    // Blocking check
    if (!e.flying) {
      if (e.blockedBy != null && !state.ops.some((o) => o.uid === e.blockedBy)) e.blockedBy = null;
      if (e.blockedBy == null) {
        const blocker = state.ops.find((op) => {
          const def = OP_MAP[op.defId];
          const maxBlk = op.skillTimer > 0 && op.elite && def.id === 'penguin' ? 4 : def.block;
          if (maxBlk <= 0) return false;
          const used = state.enemies.filter((x) => x.hp > 0 && x.blockedBy === op.uid).length;
          return used < maxBlk && Math.hypot(op.col + 0.5 - e.x, op.row + 0.5 - e.y) < 0.58;
        });
        if (blocker) e.blockedBy = blocker.uid;
      }
    }

    if (e.blockedBy != null) {
      const targetOp = state.ops.find((o) => o.uid === e.blockedBy);
      if (targetOp) {
        e.atkTimer -= dt;
        if (e.atkTimer <= 0) {
          e.atkTimer = 1.35;
          const opDef = OP_MAP[targetOp.defId];
          const opArmor = opDef.def * (targetOp.skillTimer > 0 && opDef.id === 'penguin' ? 1.8 : 1);
          const dmg = Math.max(e.atk * 0.05, e.atk - opArmor);
          targetOp.hp -= Math.round(dmg);
          targetOp.hitFlash = 0.09;
          if (targetOp.hp <= 0) retreatOp(state, targetOp.uid);
        }
        continue;
      }
    }

    // Last-deployed ranged aggro
    if (e.ranged) {
      const prey = state.ops
        .filter((o) => Math.hypot(o.col + 0.5 - e.x, o.row + 0.5 - e.y) <= 2.4)
        .sort((a, b) => b.deployedAt - a.deployedAt)[0];
      if (prey) {
        e.atkTimer -= dt;
        if (e.atkTimer <= 0) {
          e.atkTimer = 2.0;
          const dmg = Math.max(e.atk * 0.05, e.atk * (1 - OP_MAP[prey.defId].res / 100));
          prey.hp -= Math.round(dmg);
          prey.hitFlash = 0.09;
          state.effects.push({ x1: e.x, y1: e.y, x2: prey.col + 0.5, y2: prey.row + 0.5, color: '#ff8273', life: 0, maxLife: 0.2, kind: 'shot' });
          if (prey.hp <= 0) retreatOp(state, prey.uid);
        }
      }
    }

    // Follow polyline waypoint
    const path = state.map.paths[e.pathIdx];
    const nextPt = path[e.seg + 1];
    if (!nextPt) {
      e.hp = 0;
      state.leaked++;
      state.life = Math.max(0, state.life - (e.kind === 'boss' ? 3 : 1));
      if (state.life <= 0) state.status = 'lost';
      continue;
    }
    const tx = nextPt[0] + 0.5;
    const ty = nextPt[1] + 0.5;
    const dx = tx - e.x;
    const dy = ty - e.y;
    const dist = Math.hypot(dx, dy);
    const spd = e.speed * (e.slowTimer > 0 ? 0.45 : 1);
    if (dist <= spd * dt + 0.04) {
      e.x = tx;
      e.y = ty;
      e.seg++;
      e.t = 0;
    } else {
      e.x += (dx / dist) * spd * dt;
      e.y += (dy / dist) * spd * dt;
      e.t += dt;
    }
  }

  state.enemies = state.enemies.filter((e) => e.hp > 0);
  advanceArkFeedback(state, dt);

  const allSent = state.waveSent.every((n, idx) => n >= state.map.waves[idx].count);
  if (allSent && state.enemies.length === 0 && state.life > 0) {
    state.status = 'won';
    state.score += state.life * 200 + state.pits * 120;
  }
}

export function arkCheat(state: ArkState) {
  state.dp = 99;
  for (const op of state.ops) {
    op.hp = op.maxHp;
    op.sp = OP_MAP[op.defId].skillSp;
  }
  for (const k of Object.keys(state.redeployCd)) state.redeployCd[k] = 0;
}
