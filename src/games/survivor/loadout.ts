import { birdArts } from '../birds/skills';
export const arsenal = [
  [
    '羽箭',
    '锋喙',
    '流星箭雨',
    '锁定近敌，逐级增加箭数',
    '每级所有伤害 +18%',
    '双重齐射，穿透后追击',
    '#ffdc80',
  ],
  [
    '声波',
    '扩音',
    '潮汐回声',
    '近身震荡，推开包围',
    '每级作用半径 +18%',
    '连续双环，远近同时震荡',
    '#72ebff',
  ],
  [
    '僚鸟',
    '坚羽',
    '百鸟朝凤',
    '环绕飞行，持续拦截',
    '每级减伤 14%，立刻回 15 体力',
    '双层鸟阵，召唤伙伴穿刺',
    '#b2f574',
  ],
  [
    '电弧',
    '迅羽',
    '风暴之眼',
    '雷击强敌，跳跃伤害',
    '每级攻击间隔缩短 11%',
    '落下连环闪电，麻痹敌群',
    '#e9c2ff',
  ],
  [
    '飞翎',
    '轻翼',
    '回旋烈羽',
    '抛出环形羽刃，中程折返',
    '每级移速 +13%，每 5 秒恢复 3 体力',
    '回旋刃留下一圈爆破',
    '#ff9570',
  ],
  [
    '寒露',
    '磁石',
    '极夜冰原',
    '向密集敌群投下冰雾',
    '每级拾取距离 +45%',
    '四处同时落冰，冰冻并碎裂',
    '#86bbff',
  ],
] as const;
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
export function strategy(id: number) {
  const art = birdArts[id];
  return (
    arsenal[openings[art.base]][0] +
    '起手 · ' +
    traits[art.base] +
    (art.accent ? ' · 周期触发' + art.tag.split(' ＋ ')[1] : '')
  );
}
export type Selection = { id: number; title: string; type: string; tip: string; accent: string };
export const WILD_HEAL = 12;
export const recipe = (w: number) => arsenal[w][0] + ' Ⅳ ＋ ' + arsenal[w][1] + ' Ⅱ';
function poolFor(levels: number[], hp: number, random: () => number){
  const weapons = levels.slice(0, 6).filter(Boolean).length;
  const items: (Selection & { value: number })[] = [];
  let first = -1;
  for (let i = 0; i < 6; i++) {
    const [name, passive, evolve, action, bonus, ultimate, accent] = arsenal[i],
      lv = levels[i],
      book = levels[i + 6];
    if (lv === 4 && book === 2)
      items.push({ id: i, title: evolve, type: '超武合成', tip: ultimate, value: 15, accent });
    if (lv < 4 && (lv || weapons < 4)) {
      const value = random() * 2 + (lv ? 0.47 : 0);
      if (lv && first < 0) first = i;
      items.push({
        id: i,
        title: name,
        type: lv ? '强化至 ' + (lv + 1) + ' 级' : '新武器',
        tip: action + ' · 配 ' + passive,
        value,
        accent,
      });
    }
    if (book < 2) {
      items.push({
        id: i + 6,
        title: passive,
        type: '被动 ' + (book + 1) + ' 级',
        tip: bonus + ' · 配 ' + name,
        value: random() * 2 + (lv ? 0.38 : -0.38) + (lv === 4 ? 2 : 0),
        accent,
      });
    }
  }
  if (hp < 60 || !items.length)
    items.push({
      id: WILD_HEAL,
      title: '林间补给',
      type: '补给',
      tip: '恢复 30 体力，额外获得 500 分',
      value: hp < 35 ? 3 : 1,
      accent: '#ffae77',
    });
  return {items,first};
}
// Saves contain ids only. Labels and weapon descriptions always come from this build.
export function availableChoices(levels: number[], hp: number):Selection[] {
  return poolFor(levels,hp,()=>0).items;
}
export function draft(levels: number[], hp: number, random: () => number, skip: number[] = []): Selection[] {
  const {items,first}=poolFor(levels,hp,random);
  const best = items.sort((a, b) => b.value - a.value);
  const pool = best.filter((k) => !skip.includes(k.id) || k.value > 8);
  let picks = pool.concat(best.filter((k) => !pool.includes(k))).slice(0, 3);
  if (!skip.length && first >= 0 && !picks.some((k) => k.id < 6 && levels[k.id]))
    picks = [...picks.slice(0, 2), items.find((k) => k.id === first)!];
  return picks;
}
