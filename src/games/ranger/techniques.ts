import type { Effects, Kind } from './cards';

type Technique = [string, number, number, Kind, (level: number) => [Effects, string]];
// Permanent skills start at 150. The last entries are encounter-only cards.
export const techniques: Technique[] = [
  ['翠鸟·绝俯', 3, 1, 'attack', (u) => [{ hit: 10 + 4 * u }, '打击' + (10 + 4 * u) + '，俯冲']],
  ['鸢影·高盘', 11, 1, 'block', (u) => [{ guard: 8 + 3 * u }, '护盾' + (8 + 3 * u) + '，盘旋']],
  [
    '隼翼·回旋',
    62,
    0,
    'tactic',
    (u) => [{ draw: 1 }, '退出抽1，俯冲盾' + (6 + 3 * u) + '，盘旋攻' + (9 + 4 * u)],
  ],
  ['巢木·护垒', 14, 0, 'block', (u) => [{ guard: 12 + 4 * u }, '护盾' + (12 + 4 * u) + '，归巢']],
  [
    '灰雀·理羽',
    22,
    1,
    'tactic',
    (u) => [{ guard: 6 + 3 * u, focus: 2 }, '选牌归巢，行动+2，盾' + (6 + 3 * u)],
  ],
  [
    '鹭群·归林曲',
    6,
    2,
    'tactic',
    (u) => [{ pierce: true }, '每张归巢攻' + (5 + 2 * u) + '，上限' + (50 + 20 * u) + '，破盾'],
  ],
  ['戴胜·解结', 7, 1, 'attack', (u) => [{ hit: 7 }, '攻7，清状态每张破盾攻' + (9 + 4 * u) + '标2']],
  ['啄木·探网', 4, 0, 'tactic', (u) => [{}, '本战抽到状态，盾' + (4 + 2 * u) + '再抽1']],
  ['夜鹭·净滩', 0, 1, 'block', (u) => [{ guard: 8 + 3 * u }, '盾' + (8 + 3 * u) + '，清过状态行动+1虚弱1']],
  ['燕群·领飞', 9, 1, 'attack', (u) => [{ hit: 8 + 4 * u }, '攻' + (8 + 4 * u) + '，首张破盾标3抽1']],
  [
    '红隼·压轴',
    62,
    1,
    'attack',
    (u) => [{ hit: 8 + 3 * u }, '攻' + (8 + 3 * u) + '，耗尽行动或手牌攻' + (24 + 7 * u) + '盾8'],
  ],
  ['锦鸡·换羽', 18, 0, 'tactic', (u) => [{ draw: 2 }, '弃1抽2，弃攻击牌每击+' + (2 + u)]],
  [
    '金雕·蓄翼',
    63,
    2,
    'attack',
    (u) => [{ hit: 12 + 4 * u }, '攻' + (12 + 4 * u) + '，留枝+' + (10 + 2 * u) + '，最多3次'],
  ],
  [
    '黑水鸡·静待',
    31,
    1,
    'block',
    (u) => [{ guard: 7 + 3 * u }, '盾' + (7 + 3 * u) + '，留枝反击+' + (8 + 2 * u)],
  ],
  [
    '池鹭·破绽',
    28,
    1,
    'attack',
    (u) => [{ hit: 9 + 4 * u }, '攻' + (9 + 4 * u) + '，敌蓄力集结藏匿翻倍破盾'],
  ],
  [
    '鹤鸣·护雏',
    66,
    1,
    'attack',
    (u) => [{ hit: 22 + 6 * u, pierce: true, mark: 3 }, '失4血，破盾攻' + (22 + 6 * u) + '标3'],
  ],
  [
    '迁风·透支',
    57,
    0,
    'tactic',
    (u) => [{ focus: 2, draw: 2, guard: 5 * u }, '行动+2抽2，下回合行动−1' + (u ? '盾' + 5 * u : '')],
  ],
  ['苇巢·静默', 30, 1, 'block', (u) => [{ guard: 22 + 6 * u }, '盾' + (22 + 6 * u) + '，本回合禁攻击牌']],
  ['捕鸟网', 14, 1, 'tactic', () => [{}, '拆网归巢，留手少抽1']],
  ['毒饵', 10, 0, 'tactic', () => [{}, '无法打出，回合末失3血']],
  ['噪音声波', 24, 0, 'tactic', () => [{}, '首张加1费，回合末归巢']],
  ['弹弓雀', 22, 0, 'attack', () => [{ hit: 22, pierce: true }, '破盾攻22，归巢']],
  ['巡护王炸', 8, 0, 'attack', () => [{ hit: 28, pierce: true }, '破盾攻28，眩晕，归巢']],
  ['反转哨', 9, 1, 'block', () => [{}, '本轮减伤一半并反弹，归巢']],
  ['星港八哥', 2, 1, 'attack', () => [{ hit: 8, times: 3 }, '激光8×3，归巢']],
];
export const isStatus = (id: number) => id >= 168 && id <= 170;
export const needsTarget = (id: number) => id === 154 || id === 161;
export const retained = (id: number) => id === 162 || id === 163;
export const exhausts = (id: number) => id === 153 || id >= 168;
