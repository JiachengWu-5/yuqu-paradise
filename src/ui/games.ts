import { Bird, Gamepad2, Dices, Joystick, Layers, Puzzle, Shield } from 'lucide-react';
import type { GameId } from '../platform/types';
import { actions } from '../games/arcade/catalog';
import type { RuleId } from './gameGuide';

export const categories = [
  ['all', '全部', Gamepad2],
  ['cards', '牌桌', Layers],
  ['board', '棋盘', Dices],
  ['strategy', '策略', Shield],
  ['puzzle', '益智', Puzzle],
  ['action', '街机', Joystick],
  ['party', '休闲', Bird],
] as const;
export type Category = (typeof categories)[number][0];
type Game = { id: GameId; name: string; group: Category; hint: string; rules?: RuleId };
const entry = (id: GameId, name: string, group: Category, hint: string, rules?: RuleId): Game => ({
  id,
  name,
  group,
  hint,
  rules,
});
const arcade = (id: keyof typeof actions, group: Category) =>
  entry(id, actions[id].title, group, actions[id].hint);
export const games = [
  entry('doudizhu', '智斗鸟贼', 'cards', '斗地主玩法 · 分头救援', 'doudizhu'),
  entry('redfive', '四人红五', 'cards', '对家组队 · 捡分升级'),
  entry('mahjong', '经典麻将', 'cards', '四人麻将 · 五关教学', 'mahjong'),
  entry('uno', '经典 UNO', 'cards', '反转方向 · 叠加罚牌', 'uno'),
  entry('xiangqi', '中国象棋', 'board', '楚河汉界 · 六档棋力', 'xiangqi'),
  entry('chess', '国际象棋', 'board', '人机对弈 · 同屏双人'),
  entry('ludo', '候鸟飞行棋', 'board', '掷骰起飞 · 结伴迁徙'),
  entry('monopoly', '湿地大亨', 'board', '湿地修复 · 护湖保卫战'),
  entry('arkbirds', '羽翼防线', 'strategy', '战术暂停 · 高台防守'),
  entry('meadow', '鸟战盗猎', 'strategy', '草坪布阵 · 破笼救鸟'),
  entry('rookery', '百鸟布阵', 'strategy', '自走棋 · 阵营盟约'),
  entry('ranger', '羽林远征', 'strategy', '飞羽队长 · 肉鸽卡牌'),
  entry('trio', '鸟了个鸟', 'puzzle', '七格三消 · 保证有解'),
  entry('lianliankan', '百鸟连连看', 'puzzle', '飞鸟配对 · 三种重力'),
  entry('match3', '翠鸟寻宝', 'puzzle', '滑动三消 · 集宝放飞'),
  entry('spider', '蜘蛛纸牌', 'puzzle', '同花降序 · 收齐八组'),
  arcade('squad', 'action'),
  entry('survivor', '护林幸存者', 'action', '单手走位 · 合成超武'),
  arcade('blaster', 'action'),
  arcade('flap', 'action'),
  entry('watch', '林间快门', 'party', '取景抓拍 · 寻访百鸟'),
  entry('plump', '合成大肥鸟', 'party', '团子合成 · 企鹅成王'),
  arcade('slice', 'party'),
  arcade('tower', 'party'),
];
export const titleOf = (id: GameId) => games.find((g) => g.id === id)!.name;
