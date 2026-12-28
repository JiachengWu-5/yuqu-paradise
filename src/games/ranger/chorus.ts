import { speciesNames } from '../birds/species';
import { heroes, describe, empowered, type Effects, upgradeChanges } from './cards';
import type { Run } from './engine';

export const clearings = [
  {
    name: '月下的回信',
    text: '拆下的第一只空笼还在滴水。芦苇丛传来三声回应，你决定跟随哪只鸟？',
    actions: ['沿浅滩守夜', '在岸边接唱', '循回声辨路'],
  },
  {
    name: '林冠下的约定',
    text: '一只离巢幼鸟迟迟不敢越过林间空地。你要请哪位老朋友护送它？',
    actions: ['静守林缘', '呼唤亲鸟', '模仿联络声'],
  },
  {
    name: '雾中的引路人',
    text: '最后的湿地被浓雾笼罩。盗猎团的引鸟音箱藏在对岸，你请谁带路？',
    actions: ['巡查浅水', '召集鸟群', '辨认假声'],
  },
] as const;

export const chantNames = ['月潭反击', '枝头连唱', '林间复调', ...heroes.slice(3).map((h) => h.tag + '协奏')];
export function chorusBonus(id: number, level: number): Effects {
  const effects: Effects[] = [
    { guard: level * 6 },
    { mark: level * 2 },
    { power: level * 3 },
    { draw: level, guard: level * 2 },
    { focus: 1, power: level * 2 },
    { thorns: level * 7 },
    { heal: level * 3 },
    { weaken: level, mark: level },
    { vigor: level },
    { power: level * 2, draw: 1 },
    { guard: level * 4, thorns: level * 3 },
  ];
  return effects[(id - 3) % effects.length];
}
export const riposte = (block: number, level: number) =>
  level ? Math.floor(block * (0.5 + 0.5 * level)) : 0;
export function chantText(id: number, lv: number) {
  if (id >= 3)
    return '每回合首次打出' + speciesNames[id] + '或其技能牌，' + describe(chorusBonus(id, lv)) + '。';
  return [
    '打出夜鹭后，若本回合受到攻击，按护盾的 ' + riposte(100, lv) + '% 反击。',
    '每回合首唱红耳鹎，抽 1 张、行动 +1。开唱后每逢第 3 张牌，再抽 1 张，本回合每击 +' + lv + '。',
    '每回合八哥首次模仿时，连续施放 ' + (1 + lv) + ' 次被模仿的牌。',
  ][id];
}
export function attuneOffer(r: Run, id: number) {
  const level = r.chorus[id] + 1;
  const upgrade = r.pack.findIndex((c) => c.bird === id && !c.plus);
  const missing = !r.pack.some((c) => c.bird === id);
  const up = missing ? empowered({ bird: id, plus: true }, r.gear) : null;
  const bonus = missing && up
    ? up.name + ' 入队（' + up.cost + '费 · ' + up.desc + '）'
    : upgrade >= 0
      ? speciesNames[id] + '+　' + upgradeChanges(id, r.gear).join(' · ')
      : '恢复 6 点体力';
  return { level, upgrade, missing, bonus, desc: chantText(id, level), name: chantNames[id] };
}
export function attune(r: Run, id: number) {
  const a = attuneOffer(r, id);
  if (a.missing) r.pack.push({ bird: id, plus: true });
  else if (a.upgrade >= 0) r.pack[a.upgrade] = { bird: id, plus: true };
  else r.hp = Math.min(r.max, r.hp + 6);
  r.chorus[id] = a.level;
  r.note = speciesNames[id] + ' · ' + a.name + ' ' + a.level + ' 级　' + a.bonus;
}
