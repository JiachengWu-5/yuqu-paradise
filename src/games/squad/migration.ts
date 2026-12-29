import { findHabitat } from '../birds/species';
import { birdArts } from '../birds/skills';
import { habitatLink, habitatSkills } from './tactics';
import { convoyPools } from './birds';
import { gateCount, guardians, zones } from './gear';

export const chapters = [
  { name: '归巢初行', places: zones, bosses: guardians },
  {
    name: '穿越险滩',
    places: ['雾汀木道', '赤松渡口', '鹭影码头'],
    bosses: ['追踪无人机车', '双网巡猎车', '铁甲运笼车'],
  },
  {
    name: '逆风营救',
    places: ['青苇湿地', '深秋岭脊', '风暴水库'],
    bosses: ['伏击快车', '围网工程车', '干扰中枢车'],
  },
  {
    name: '万羽归林',
    places: ['白沙河口', '流萤林场', '月影保护区'],
    bosses: ['封路指挥车', '掠翼重装车', '盗猎首脑旗舰'],
  },
] as const;
export const flightLength = gateCount * chapters.length;
export const tracks = [
  { name: '芦苇小径', risk: '轻装快袭', bonus: '射程 +2 米', color: '#85f6c2' },
  { name: '密林高架', risk: '装甲纵队', bonus: '攻击 +25%', color: '#ffce75' },
  { name: '临水险道', risk: '两侧包抄', bonus: '队员 +2', color: '#85dfff' },
] as const;
export const rankCap = 4;
export const birdRanks = [
  '延长定身，冻结时附带冰晶打击',
  '射速继续提高，欢鸣持续更久',
  '模仿后追加共鸣伤害',
  '扩大俯冲宽度，提高对车伤害',
  '增加穿透目标数和持续时间',
  '延长夜视，减速更强',
  '额外恢复护盾，满盾时转充能',
  '击退更远，风压附带伤害',
  '额外充能并缩短全队等待',
  '延长双燕齐射，增加侧翼弹束',
  '呼唤更多队员，满员转护盾',
  '扩大落点冲击，提高对车伤害',
] as const;
export function rankText(id: number, rank: number) {
  const lv = rank - 1;
  return [
    '定身 ' + (1.6 + lv * 0.35).toFixed(2).replace(/0$/, '') + ' 秒',
    '射速 +' + (50 + 10 * lv) + '%',
    '复制鸟技' + (lv ? ' · 声波 ' + 12 * lv + '%' : ''),
    '俯冲宽度 ' + (2.62 + 0.72 * lv).toFixed(1) + ' 米',
    '穿透 +' + (2 + lv),
    '减速 ' + (55 + lv * 7) + '%',
    '护盾 +' + (3 + lv),
    '击退 ' + (8 + lv * 2) + ' 米',
    '群飞能量 +' + (60 + lv * 12),
    '侧翼 +' + (2 + lv) + ' 束',
    '队员 +' + (2 + lv),
    '首领耐久 −' + (15 + lv * 3) + '%',
  ][birdArts[id].base];
}
export const chorusPerks = [
  'wingbeat',
  'feathers',
  'falcon',
  'keeper',
  'spring',
  'flock',
  'winter',
  'hymn',
  'mimic',
] as const;
export const rankId = (id: number) => 'rank-' + id;
export function teamLinks(team: readonly number[], guide?:number) {
  const bases = team.map(id=>birdArts[id].base);
  const active = (a: number, b: number) => bases.includes(a) && bases.includes(b);
  const items: { name: string; pair: number[]; effect: string }[] = [];
  if (active(0, 1)) items.push({ name: '霜火合鸣', pair: [0, 1], effect: '定身时欢鸣，留下冰爆' });
  if (active(1, 2)) items.push({ name: '双声部', pair: [1, 2], effect: '模仿欢鸣时多 1 束弹幕' });
  if (active(0, 2)) items.push({ name: '寒潮回声', pair: [0, 2], effect: '模仿定身时再发全场声波' });
  if (active(3, 9)) items.push({ name: '掠水双飞', pair: [3, 9], effect: '双燕齐射时额外穿透 2 人' });
  if (active(4, 7)) items.push({ name: '破阵长风', pair: [4, 7], effect: '强风击退附加 30% 伤害' });
  if (active(5, 11)) items.push({ name: '黑夜猎手', pair: [5, 11], effect: '猎首俯冲伤害额外提高 50%' });
  if (active(6, 10)) items.push({ name: '众鸟筑巢', pair: [6, 10], effect: '增援队员时也获得 3 层护盾' });
  if (bases.includes(8) && team.length === 3)
    items.push({ name: '喜鹊报春', pair: [8], effect: '充能时额外补充 2 层护盾' });
  for (const chord of items) chord.pair = chord.pair.map(base=>team[bases.indexOf(base)]);
  const flock = guide==null ? team.slice() : [...team,guide];
  const h = habitatLink(flock);
  if(h>=0) items.push({name:habitatSkills[h][0],pair:flock.filter(n=>findHabitat(n)===h),effect:'每 8 秒'+habitatSkills[h][1]});
  return items;
}
// All 60 wild species can be freed during one campaign, including the last truck.
export function truckLoad(district: number, season: number) {
  const n = convoyPools[district].length;
  return Math.floor((n * (season + 1)) / chapters.length) - Math.floor((n * season) / chapters.length);
}
export function passengers(
  district: number,
  old: readonly number[],
  released: readonly number[],
  random: () => number,
  long: boolean,
) {
  const unseen = convoyPools[district].filter((id) => !released.includes(id));
  const cleared = convoyPools[district].length - unseen.length;
  const n = convoyPools[district].length;
  const season = chapters.findIndex((_, index) => Math.floor((n * index) / chapters.length) === cleared);
  const count = long && season >= 0 ? truckLoad(district, season) : 3;
  return unseen
    .map((id) => ({ id, score: (old[id] ?? 0) + random() }))
    .sort((a, b) => a.score - b.score)
    .slice(0, count)
    .map((x) => x.id);
}
export const stars = (n: number) => '★'.repeat(n);
