import { birdArts } from '../birds/skills';

export const passives = [
  ['锋喙', '所有伤害每级 +18%'],
  ['扩音', '攻击范围每级 +18%'],
  ['坚羽', '每级减伤 14%，立即回 15 体力'],
  ['迅羽', '武器间隔每级缩短 11%'],
  ['轻翼', '每级移速 +13%，每 5 秒回 3 体力'],
  ['磁石', '拾取距离每级 +45%，更易开笼'],
  ['炽心', '满 10 连击时，伤害每级 +14%'],
  ['长风', '距你 120 步外的敌人每级多受 25% 伤害'],
  ['锐目', '每级增加 14% 双倍暴击率'],
  ['破甲', '对精英和首领每级增伤 28%'],
  ['晨光', '经验每级 +14%，立即吸取全场晶体'],
  ['和鸣', '队长技能间隔每级缩短 1.2 秒'],
  ['逆羽', '受击后无敌时间每级延长 0.3 秒'],
  ['暮瞳', '对剩余体力不足三成的敌人每级增伤 40%'],
  ['顺风', '移动中造成的伤害每级 +14%'],
  ['霜纹', '对冰冻或困住的敌人每级增伤 24%'],
  ['穿云', '飞行弹体每级多穿透一个目标'],
  ['近锋', '距你 100 步内的敌人每级多受 22% 伤害'],
  ['先声', '对满血敌人每级增伤 40%'],
  ['花蜜', '每击退 40 个敌人，每级回 4 体力'],
  ['善缘', '每救一只鸟每级增伤 2%，最多计 10 只'],
  ['护心', '每 5 秒每级恢复 2 点护盾'],
  ['蓄势', '每级增伤 25%，武器间隔延长 10%'],
  ['拾光', '每拾一件道具，每级回 4 体力并缩短 1 秒队长冷却'],
] as const;

// Each entry has a signature passive and shares a second recipe with one partner.
// The same pair of weapons also works together before either evolves.
function weapon(
  name: string,
  bird: number,
  color: string,
  interval: number,
  action: string,
  main: [string, string],
  partner: number,
  alt: [string, string],
  link: [string, string],
) {
  return { name, bird, color, interval, action, main, partner, alt, link };
}
export const arsenal = [
  weapon(
    '羽箭',
    4,
    '#ffdc80',
    0.52,
    '锁定近敌，升级增加箭数',
    ['流星箭雨', '八箭齐射，穿透后转向下一个敌人'],
    8,
    ['鹰眼神射', '狙击最强敌人，贯穿整列，必定暴击'],
    ['鹰隼引路', '猎隼俯冲时追加三支追踪箭'],
  ),
  weapon(
    '声波',
    7,
    '#72ebff',
    1.48,
    '近身震荡，推开包围',
    ['潮汐回声', '连续双环，远近同时震荡'],
    11,
    ['破网长鸣', '震碎范围内的捕网，每张网引发二次爆破'],
    ['林间合唱', '每座哨巢跟随队长发出声波'],
  ),
  weapon(
    '僚鸟',
    10,
    '#b2f574',
    1.34,
    '伙伴绕身飞行，撞击近敌',
    ['百鸟朝凤', '双层鸟阵护身，定时向四方穿刺'],
    10,
    ['雁行穿云', '伙伴排成人字阵，每只都向强敌发射穿透箭'],
    ['折光羽阵', '棱光发射时，两只僚鸟交叉扫射'],
  ),
  weapon(
    '电弧',
    36,
    '#e9c2ff',
    1.39,
    '闪电跳向多名敌人，优先首领',
    ['风暴之眼', '连锁十次，麻痹沿途敌群'],
    5,
    ['霜雷天降', '锁定最强敌人降下三道冰雷，冻结并炸开'],
    ['冰导电', '电弧冻结目标，对已冻结的敌人伤害翻倍'],
  ),
  weapon(
    '飞翎',
    9,
    '#ff9570',
    1.24,
    '向四周抛出会折返的羽刃',
    ['回旋烈羽', '九刃回旋，每柄飞回身边时爆炸'],
    0,
    ['追魂刃', '飞刃出手后反复转向，追斩成群敌人'],
    ['万箭齐发', '飞翎出手时追加三支穿透箭'],
  ),
  weapon(
    '寒露',
    0,
    '#86bbff',
    1.61,
    '在敌群中落冰，冻结并造成伤害',
    ['极夜冰原', '四处落冰，冻结中的敌人额外受伤 28%'],
    6,
    ['沸雪焚霜', '冻结最强敌人，冰雾中心留下持续灼烧的火池'],
    ['冰火交锋', '寒露击中火池时引发蒸汽爆炸'],
  ),
  weapon(
    '火种',
    18,
    '#ff956d',
    1.59,
    '点燃脚下敌群，火池持续灼烧',
    ['燎原星火', '同时点燃三处，火池熄灭时再次爆破'],
    7,
    ['逐日流火', '火池追逐强敌，沿途不断留下余焰'],
    ['火借风势', '旋风卷入火种，灼烧范围扩大并增伤'],
  ),
  weapon(
    '旋风',
    58,
    '#88efcf',
    1.81,
    '抛出移动风眼，卷走沿途敌人',
    ['双燕逐风', '两股旋风分头扫荡，折返护航'],
    1,
    ['万象风眼', '在强敌脚下形成巨型漩涡，卷入附近敌人'],
    ['风起潮涌', '旋风消散时爆发一次大范围震荡'],
  ),
  weapon(
    '猎隼',
    62,
    '#ffc483',
    1.54,
    '召来猎隼，俯冲贯穿最强敌人',
    ['群隼列阵', '三隼并排俯冲，扫出一条通道'],
    3,
    ['雷霆扑击', '对强敌俯冲两次，在落点引爆雷击'],
    ['霹雳俯冲', '猎隼命中处迸发闪电，传向周围敌人'],
  ),
  weapon(
    '松果',
    27,
    '#ffcfa5',
    1.38,
    '投掷延时松果，爆炸击退敌人',
    ['漫山花火', '松果爆炸后分裂成三颗小炸弹'],
    4,
    ['跳跳松果', '连续追跳四次，每次落地都爆炸'],
    ['碎羽迸射', '松果炸开时向四周射出六片飞翎'],
  ),
  weapon(
    '棱光',
    16,
    '#fff18d',
    1.13,
    '射出贯穿敌群的光束',
    ['孔雀开屏', '五道光束同时扇形扫射'],
    9,
    ['破晓长虹', '聚光锁定最强敌人，连射三次，逐次增强'],
    ['光爆连锁', '松果炸开时向最强敌人折射一道光束'],
  ),
  weapon(
    '哨巢',
    14,
    '#9bf2af',
    2.35,
    '留下小鸟哨巢，自动射击周围敌人',
    ['百鸟林海', '每次筑起两巢，哨鸟发射追踪箭'],
    2,
    ['白鹭庇护', '白鹭守巢，筑巢时补盾，巢内射出三连箭'],
    ['归巢护航', '僚鸟护送哨兵，哨巢射速提高一倍'],
  ),
  weapon(
    '棘甲',
    64,
    '#f3b8a4',
    1.47,
    '向四周弹出尖刺，受击立即反击',
    ['万棘披风', '扇刺加倍，反击时额外震飞敌群'],
    21,
    ['金刚羽衣', '弹射护体金刺，每轮补盾，反击威力翻倍'],
    ['镜中反击', '每个幻身同步弹出一圈尖刺'],
  ),
  weapon(
    '萤灯',
    12,
    '#f3ff83',
    1.22,
    '放出萤火，自动追踪受伤的目标',
    ['流萤星海', '成群萤火追敌，击中后转向下一目标'],
    22,
    ['彗尾明灯', '凝成两枚大萤火，命中时范围爆炸'],
    ['萤火引星', '星陨落点向四周散出四只追踪萤火'],
  ),
  weapon(
    '燕尾',
    57,
    '#8feeef',
    1.05,
    '沿飞行路线留下光羽，碰到敌人就炸开',
    ['踏浪留痕', '留下三枚光羽，爆炸后再爆一次'],
    17,
    ['燕返逐月', '铺下回旋陷阱，触发时射出八道月刃'],
    ['尾羽成环', '月轮飞出时额外在脚下铺一枚光羽'],
  ),
  weapon(
    '藤网',
    32,
    '#b6e798',
    1.63,
    '铺下荆藤，困住并持续刺伤敌人',
    ['万木围城', '两处藤网同时生长，消散时收束绞击'],
    14,
    ['随行荆林', '荆藤跟随你移动，持续困住贴身敌人'],
    ['藤蔓缠足', '燕尾光羽爆炸时定身敌人'],
  ),
  weapon(
    '弹石',
    60,
    '#edcc9a',
    1.02,
    '石子弹向附近敌人，可折回同一目标',
    ['山谷回响', '重石来回弹射十二次，每跳伤害递增'],
    23,
    ['碎玉连珠', '三路弹射，每次命中迸出碎石'],
    ['飞石穿花', '剪羽交叉处飞出两颗弹石'],
  ),
  weapon(
    '月轮',
    61,
    '#c1d7ff',
    1.55,
    '旋转月刃，一边环绕一边向外扩散',
    ['皓月凌空', '六道月刃从身边旋出再收回'],
    16,
    ['银盘碎影', '月轮飞出更远，切中敌人迸射碎片'],
    ['月落石出', '弹石每次收尾时激起一道月光震荡'],
  ),
  weapon(
    '蜂鸟',
    46,
    '#ffafd0',
    1.23,
    '蜂鸟悬停在敌人身边，连续啄击',
    ['群蜂争鸣', '三只蜂鸟围攻强敌，目标倒下后自动转移'],
    13,
    ['暮色疾刺', '一只蜂鸟高速连啄，敌人体力越低越痛'],
    ['萤光引路', '萤火命中时，蜂鸟补上一啄'],
  ),
  weapon(
    '花雨',
    33,
    '#ffc2df',
    1.56,
    '从上空洒下花瓣，扫过敌群',
    ['漫天飞花', '扩大花阵，花瓣落地后再次绽放'],
    15,
    ['霜花满天', '向强敌洒下冰花，沿途冻结目标'],
    ['落英缤纷', '藤网生长时落下一阵花雨'],
  ),
  weapon(
    '鸟笛',
    8,
    '#ffe386',
    1.75,
    '唤伙伴突袭，开笼时额外吹奏一次',
    ['百鸟和鸣', '三鸟穿阵，每救一只再追加一击，最多四击'],
    18,
    ['破晓领唱', '伙伴集火强敌，吹奏时加快队长技能冷却'],
    ['群鸟赴约', '吹笛时还会招来一只蜂鸟'],
  ),
  weapon(
    '幻身',
    5,
    '#dfc1fc',
    2.85,
    '留下吸引小怪的幻身，消失时爆炸',
    ['镜湖双影', '一左一右双幻身，吸引范围扩大'],
    20,
    ['魅影归巢', '幻身消失时引爆冰环并恢复护盾'],
    ['接力合奏', '吹笛时每个幻身也会发射穿透箭'],
  ),
  weapon(
    '星陨',
    63,
    '#ffa580',
    1.58,
    '标出落点，短暂蓄力后重击敌群',
    ['群星坠野', '落下三颗陨星，分散轰击战场'],
    19,
    ['天火降临', '持续追踪强敌，落下巨星并留下火池'],
    ['星落花开', '每颗陨星落下时再掀起一轮花雨'],
  ),
  weapon(
    '剪羽',
    3,
    '#9edfff',
    1.17,
    '对准敌群斩出两道交叉羽光',
    ['纵横千里', '在近敌和强敌身上同时斩出十字'],
    12,
    ['八方剑羽', '以自身为中心向八方斩击，近身连中多次'],
    ['针锋相对', '棘甲触发反击时追加交叉斩'],
  ),
] as const;

export const COUNT = arsenal.length;
export const LIMIT = 4;
export function weaponSlots(duration: number, time: number) {
  return duration === 360 ? LIMIT + Number(time >= 180) + Number(time >= 270) : LIMIT;
}
export const PASSIVE = COUNT;
export const ALT = 2 * COUNT;
export const MASTERY = 3 * COUNT;
export const WILD_HEAL = 4 * COUNT;
export const PRIMARY_LEVEL = 5;
export const ALT_LEVEL = 6;
export const masterySteps = ['攻击间隔缩短 15%', '伤害提高 25%', '每次攻击后追加一次施放'] as const;
export const openings = [5, 0, 3, 4, 0, 5, 2, 1, 3, 4, 2, 1];
const traits = [
  '每 8 秒冻结全场',
  '每 8 秒高速连射',
  '每 8 秒复唱已学武器',
  '每 8 秒旋刃突袭',
  '羽箭与飞翎额外穿透',
  '寒露覆盖更广',
  '每 8 秒自动补盾',
  '声波额外击退并增伤',
  '经验获得 +22%',
  '每 8 秒散射羽箭',
  '额外召唤一只僚鸟',
  '精英与首领伤害 +55%',
] as const;
export function openingFor(id: number) {
  const art = birdArts[id];
  const signature = arsenal.findIndex((a) => a.bird === id);
  if (signature >= 0) return signature;
  const extra = {
    blast: 9,
    focus: 10,
    wave: 7,
    rain: 6,
    guard: 11,
    piercing: 8,
    frost: 15,
    haste: 18,
    relay: 20,
    spark: 13,
    pulse: 22,
    wings: 17,
  } as const;
  if (art.accent && art.accent in extra) return extra[art.accent as keyof typeof extra];
  return openings[art.base];
}
export function trait(id: number) {
  const art = birdArts[id];
  return traits[art.base] + (art.accent ? ' · 周期触发' + art.tag.split(' ＋ ')[1] : '');
}
export const strategy = (id: number) => arsenal[openingFor(id)].name + '起手 · ' + trait(id);
export const owned = (levels: number[]) => arsenal.map((_, w) => w).filter((w) => levels[w]);
export function weaponName(w: number, level: number) {
  const a = arsenal[w];
  return level === ALT_LEVEL ? a.alt[0] : level === PRIMARY_LEVEL ? a.main[0] : a.name;
}
export const bookFor = (recipe: number) => (recipe >= ALT ? arsenal[recipe - ALT].partner : recipe);
export const routeName = (recipe: number) =>
  recipe >= ALT ? arsenal[recipe - ALT].alt[0] : arsenal[recipe].main[0];
export function canTrack(levels: number[], recipe: number, limit = LIMIT) {
  if (!Number.isInteger(recipe) || !((recipe >= 0 && recipe < COUNT) || (recipe >= ALT && recipe < MASTERY)))
    return false;
  const w = recipe % COUNT;
  return levels[w] < PRIMARY_LEVEL && (levels[w] > 0 || owned(levels).length < limit);
}
// Each weapon has two recipe partners and one link to a different play style.
const crossLinks: [number, string, string][] = [
  [16, '弹跳箭矢', '羽箭命中后再弹射两次，鹰眼神射额外发射弹石'],
  [12, '反震护甲', '棘甲反击时立刻再放一次声波'],
  [20, '伴飞曲', '鸟笛响起，僚鸟向最近的敌人齐射'],
  [13, '雷萤', '闪电收束时飞出两只追踪萤火'],
  [17, '双月同辉', '飞翎出手时同步放出两道月轮'],
  [15, '霜藤', '藤网定身更久，生长时额外落冰'],
  [22, '陨火', '陨星落地必留火池，天火降临的火池更大'],
  [19, '飞花入风', '旋风每隔一秒卷起一阵花雨'],
  [23, '隼爪十字', '猎隼在落点追加一记交叉斩'],
  [14, '连环地雷', '光羽触发后留下一颗延时松果'],
  [18, '蜂鸟折光', '棱光发射时，蜂鸟一同瞄准强敌射出光束'],
  [21, '诱敌哨站', '哨巢也能引开小怪，筑巢时幻身发射穿透箭'],
];
export const combos = [
  ...arsenal.map((a, w) => ({ first: w, second: a.partner, name: a.link[0], effect: a.link[1] })),
  ...crossLinks.map(([second, name, effect], first) => ({ first, second, name, effect })),
];
const pairings = arsenal.map((_, w) => [
  w,
  arsenal.findIndex((b) => b.partner === w),
  COUNT + crossLinks.findIndex(([other], first) => other === w || first === w),
]);
export const linked = (levels: number[], id: number) =>
  !!(levels[combos[id].first] && levels[combos[id].second]);
export const crossed = (levels: number[], index: number) => linked(levels, COUNT + index);
export const linksOf = (w: number) => pairings[w];
export const mate = (w: number, id: number) =>
  combos[id].first === w ? combos[id].second : combos[id].first;
export type Selection = {
  id: number;
  kind: 'weapon' | 'passive' | 'evolve' | 'mastery' | 'heal';
  title: string;
  type: string;
  tip: string;
  accent: string;
};
export function healChoice(): Selection {
  return {
    id: WILD_HEAL,
    kind: 'heal',
    title: '林间补给',
    type: '补给',
    tip: '恢复 30 体力，额外获得 500 分',
    accent: '#ffae77',
  };
}

// IDs are stable across saves. Descriptions and progression are derived from the current loadout.
export function availableChoices(
  levels: number[],
  hp: number,
  mastery: number[] = [],
  limit = LIMIT,
): Selection[] {
  const room = owned(levels).length < limit;
  const items: Selection[] = [];
  arsenal.forEach((a, w) => {
    const lv = levels[w],
      book = levels[PASSIVE + w],
      rank = mastery[w] ?? 0;
    if (lv < 4 && (lv || room)) {
      items.push({
        id: w,
        kind: 'weapon',
        title: a.name,
        type: lv ? '升至 ' + (lv + 1) + ' 级' : '新武器',
        tip: a.action,
        accent: a.color,
      });
    } else if (lv === 4) {
      for (const id of [w, w + ALT]) {
        if (levels[PASSIVE + bookFor(id)] !== 2) continue;
        const [title, tip] = id === w ? a.main : a.alt;
        items.push({ id, kind: 'evolve', title, type: a.name + '进化', tip, accent: a.color });
      }
    } else if (lv >= PRIMARY_LEVEL && rank < masterySteps.length) {
      items.push({
        id: MASTERY + w,
        kind: 'mastery',
        title: weaponName(w, lv),
        type: '精通 ' + (rank + 1) + '/3',
        tip: masterySteps[rank],
        accent: a.color,
      });
    }
    if (book < 2) {
      const [title, tip] = passives[w];
      items.push({
        id: PASSIVE + w,
        kind: 'passive',
        title,
        type: '被动 ' + (book + 1) + '/2',
        tip,
        accent: a.color,
      });
    }
  });
  if (hp < 60 || items.length < 3) items.push(healChoice());
  return items;
}

export function nextTracked(levels: number[], focus: number, limit = LIMIT) {
  if (!canTrack(levels, focus, limit)) return -1;
  const w = focus % COUNT,
    passive = PASSIVE + bookFor(focus);
  if (levels[w] === 4 && levels[passive] === 2) return focus;
  return levels[w] < 4 && levels[w] <= 2 * levels[passive] + 1 ? w : passive;
}

export function draft(
  levels: number[],
  hp: number,
  random: () => number,
  skip: number[] = [],
  mastery: number[] = [],
  focus = -1,
  limit = LIMIT,
): Selection[] {
  const gear = owned(levels);
  const wanted = nextTracked(levels, focus, limit);
  const pool = availableChoices(levels, hp, mastery, limit)
    .map((item) => {
      const { id, kind } = item;
      const w = id % COUNT;
      let score = random() * 2;
      if (kind === 'evolve') score = 15;
      if (kind === 'weapon') {
        if (levels[w]) score += 0.78;
        else if (linksOf(w).some((i) => levels[mate(w, i)])) score += 0.36;
      }
      if (kind === 'passive') {
        const matches = gear.filter((i) => levels[i] < 5 && (w === i || w === arsenal[i].partner));
        score += matches.length ? 0.42 + 0.26 * levels[id] : -0.24;
        if (matches.some((i) => levels[i] === 4)) score += 1.7;
      }
      if (kind === 'mastery') score += gear.some((i) => levels[i] < 5) ? -0.12 : 0.35;
      if (kind === 'heal') score = hp < 35 ? 4.4 : 1.6;
      if (skip.includes(id) && kind !== 'evolve') score -= 6;
      if (id === wanted) score = 20;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);
  const picks = pool.slice(0, 3).map((t) => t.item);
  // Routes stay together when both can evolve. Otherwise leave room to build
  // sideways and one reliable way to improve an equipped weapon.
  const isUpgrade = (o: Selection) => o.kind === 'evolve' || (o.kind === 'weapon' && levels[o.id] > 0);
  if (!skip.length && !picks.some(isUpgrade)) {
    const upgrade = pool.find((t) => isUpgrade(t.item));
    if (upgrade) picks[picks.length - 1] = upgrade.item;
  }
  return picks;
}
